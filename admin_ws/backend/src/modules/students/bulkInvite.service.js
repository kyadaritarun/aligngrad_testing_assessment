const crypto = require('crypto');
const bcrypt = require('bcryptjs');
const { isMailerConfigured, sendMail } = require('../../config/mailer');
const { buildStudentInvitationEmail, getCandidateLoginUrl } = require('./studentInvitationEmail');

// Ambiguous characters (0/O, 1/l/I) omitted so students copy/type passwords cleanly.
const PASSWORD_CHARS = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghjkmnpqrstuvwxyz23456789@#';
const BCRYPT_ROUNDS = 10;
const EMAIL_CONCURRENCY = 4;

/** Generates a 10-character temporary password free of whitespace. */
function generateTempPassword(length = 10) {
  let out = '';
  for (let i = 0; i < length; i += 1) {
    out += PASSWORD_CHARS[crypto.randomInt(0, PASSWORD_CHARS.length)];
  }
  return out;
}

/** Computes the next sequential numeric suffix for CANxxx registration numbers. */
function nextStudentRegNo(existingMaxSuffix, offset) {
  const num = Math.max(0, Number(existingMaxSuffix) || 0) + offset;
  return `CAN${String(num).padStart(3, '0')}`;
}

/** Deduplicate incoming rows case-insensitively by email while preserving order. */
function deduplicateRows(rows) {
  const seen = new Set();
  const unique = [];
  const duplicates = [];

  for (const row of rows) {
    const email = String(row.email || '').trim().toLowerCase();
    if (!email) continue;
    if (seen.has(email)) {
      duplicates.push({ ...row, email, status: 'DUPLICATE_IN_BATCH', reason: 'Duplicate email in uploaded sheet' });
      continue;
    }
    seen.add(email);
    unique.push({
      name: String(row.name || '').trim(),
      college: String(row.college || '').trim(),
      email,
      branch: String(row.branch || '').trim(),
      phone: String(row.phone || '').trim()
    });
  }

  return { unique, duplicates };
}

/** Build the Profile.education JSONB entry aligned with main_website's Education schema. */
function buildCampusEducation({ college, branch }) {
  return [
    {
      eduType: 'Bachelors',
      institute: college,
      degree: '',
      fieldOfStudy: branch,
      startDate: '',
      endDate: '',
      gradeType: '',
      gradeValue: ''
    }
  ];
}

/**
 * Dispatches invitation emails in bounded batches after database creation has committed.
 * Plaintext passwords exist only in memory here and are never persisted or logged.
 */
async function dispatchInvitationEmails(createdAccounts, { welcomeMessage, mailSender = sendMail }) {
  const results = new Array(createdAccounts.length);
  let cursor = 0;

  async function worker() {
    while (cursor < createdAccounts.length) {
      const idx = cursor;
      cursor += 1;
      const item = createdAccounts[idx];
      const msg = buildStudentInvitationEmail({
        name: item.name,
        email: item.email,
        password: item.plainPassword,
        college: item.college,
        branch: item.branch,
        welcomeMessage
      });

      try {
        await mailSender({
          to: item.email,
          subject: msg.subject,
          html: msg.html,
          text: msg.text
        });
        results[idx] = {
          userId: item.userId,
          regNo: item.regNo,
          name: item.name,
          email: item.email,
          college: item.college,
          branch: item.branch,
          phone: item.phone,
          status: 'INVITED',
          emailSent: true
        };
      } catch (err) {
        console.error(`[AdminBulkInvite] Email failed for ${item.email}:`, err.message);
        results[idx] = {
          userId: item.userId,
          regNo: item.regNo,
          name: item.name,
          email: item.email,
          college: item.college,
          branch: item.branch,
          phone: item.phone,
          status: 'CREATED_EMAIL_FAILED',
          emailSent: false,
          emailError: err.message || 'SMTP dispatch failed'
        };
      }
    }
  }

  const workers = Array.from({ length: Math.min(EMAIL_CONCURRENCY, createdAccounts.length) }, () => worker());
  await Promise.all(workers);
  return results;
}

/** Looks up existing AlignGrad accounts case-insensitively by email (shared by pre-check & invite insert). */
async function findExistingUsersByEmails(queryable, emails = []) {
  const cleanEmails = [...new Set(emails.map((e) => String(e || '').trim().toLowerCase()).filter(Boolean))];
  if (cleanEmails.length === 0) return {};

  const { rows: existingUsers } = await queryable.query(
    'SELECT lower("email") AS "email", "role", "regNo" FROM "User" WHERE lower("email") = ANY($1::text[])',
    [cleanEmails]
  );

  const map = {};
  for (const row of existingUsers || []) {
    map[row.email] = { role: row.role || 'USER', regNo: row.regNo || null };
  }
  return map;
}

/** Pre-flight preview check: returns existing DB users for uploaded spreadsheet emails. */
async function checkExistingInviteEmails(db, emails = []) {
  const existing = await findExistingUsersByEmails(db, emails);
  return { existing };
}

/**
 * Inserts verified STUDENT users & profiles transactionally for non-existing emails,
 * then emails AlignGrad invitations containing generated credentials.
 */
async function bulkCreateAndInviteStudents(
  db,
  { rows, welcomeMessage = '' },
  {
    mailSender = sendMail,
    mailerConfigured = isMailerConfigured,
    passwordGenerator = generateTempPassword
  } = {}
) {
  if (!mailerConfigured()) {
    const err = new Error('SMTP is not configured in admin_ws/backend/.env. Configure SMTP before sending student invitations.');
    err.statusCode = 503;
    throw err;
  }

  if (!getCandidateLoginUrl()) {
    const err = new Error('CANDIDATE_PORTAL_URL is not configured in admin_ws/backend/.env. Set it so invitation emails include a working portal link.');
    err.statusCode = 503;
    throw err;
  }

  const { unique, duplicates } = deduplicateRows(rows);
  if (unique.length === 0) {
    return {
      summary: { totalSubmitted: rows.length, invited: 0, emailFailed: 0, skippedExisting: 0, duplicates: duplicates.length },
      results: duplicates
    };
  }

  // Hash passwords ahead of holding the DB transaction so CPU work doesn't hold row locks.
  const prepared = await Promise.all(
    unique.map(async (row) => {
      const plainPassword = passwordGenerator();
      const passwordHash = await bcrypt.hash(plainPassword, BCRYPT_ROUNDS);
      return { ...row, plainPassword, passwordHash };
    })
  );

  const client = await db.connect();
  const createdAccounts = [];
  const skippedExisting = [];

  try {
    await client.query('BEGIN');

    const emails = prepared.map((r) => r.email);
    const existingByEmail = await findExistingUsersByEmails(client, emails);

    const { rows: maxRows } = await client.query(
      `SELECT coalesce(max((substring("regNo" FROM '^CAN([0-9]+)$'))::int), 0) AS "maxNum" FROM "User" WHERE "role" = 'STUDENT'`
    );
    let maxCanNum = Number(maxRows?.[0]?.maxNum) || 0;

    for (const student of prepared) {
      const existing = existingByEmail[student.email];
      if (existing) {
        skippedExisting.push({
          name: student.name,
          email: student.email,
          college: student.college,
          branch: student.branch,
          phone: student.phone,
          regNo: existing.regNo || null,
          status: 'SKIPPED_EXISTING',
          reason: `Already registered as ${existing.role || 'existing user'}`
        });
        continue;
      }

      maxCanNum += 1;
      const regNo = nextStudentRegNo(maxCanNum, 0);

      const { rows: insertedUsers } = await client.query(
        `INSERT INTO "User" ("email", "password", "role", "regNo", "emailVerified")
         VALUES ($1, $2, 'STUDENT', $3, true)
         RETURNING "id", "regNo"`,
        [student.email, student.passwordHash, regNo]
      );
      const createdUser = insertedUsers[0];

      await client.query(
        `INSERT INTO "Profile" ("userId", "name", "email", "phone", "skills", "education")
         VALUES ($1, $2, $3, $4, '[]'::jsonb, $5::jsonb)`,
        [
          createdUser.id,
          student.name,
          student.email,
          student.phone,
          JSON.stringify(buildCampusEducation({ college: student.college, branch: student.branch }))
        ]
      );

      createdAccounts.push({
        userId: createdUser.id,
        regNo: createdUser.regNo,
        name: student.name,
        email: student.email,
        college: student.college,
        branch: student.branch,
        phone: student.phone,
        plainPassword: student.plainPassword
      });
    }

    await client.query('COMMIT');
  } catch (err) {
    await client.query('ROLLBACK').catch(() => {});
    throw err;
  } finally {
    client.release();
  }

  const emailResults = createdAccounts.length > 0
    ? await dispatchInvitationEmails(createdAccounts, { welcomeMessage, mailSender })
    : [];

  const invited = emailResults.filter((r) => r.status === 'INVITED').length;
  const emailFailed = emailResults.filter((r) => r.status === 'CREATED_EMAIL_FAILED').length;

  return {
    summary: {
      totalSubmitted: rows.length,
      invited,
      emailFailed,
      skippedExisting: skippedExisting.length,
      duplicates: duplicates.length
    },
    results: [...emailResults, ...skippedExisting, ...duplicates]
  };
}

module.exports = {
  generateTempPassword,
  nextStudentRegNo,
  deduplicateRows,
  buildCampusEducation,
  findExistingUsersByEmails,
  checkExistingInviteEmails,
  bulkCreateAndInviteStudents
};
