const { test } = require('node:test');
const assert = require('node:assert/strict');
const bcrypt = require('bcryptjs');
const env = require('../../config/env');
const { bulkInviteBodySchema, checkExistingEmailsSchema } = require('./bulkInvite.validator');
const { buildStudentInvitationEmail } = require('./studentInvitationEmail');
const {
  generateTempPassword,
  nextStudentRegNo,
  deduplicateRows,
  buildCampusEducation,
  checkExistingInviteEmails,
  bulkCreateAndInviteStudents
} = require('./bulkInvite.service');

test('generateTempPassword creates unambiguous passwords without spaces', () => {
  const pw = generateTempPassword(12);
  assert.equal(pw.length, 12);
  assert.doesNotMatch(pw, /\s|[0O1lI]/);
});

test('nextStudentRegNo pads sequential CAN identifiers cleanly', () => {
  assert.equal(nextStudentRegNo(0, 1), 'CAN001');
  assert.equal(nextStudentRegNo(9, 1), 'CAN010');
  assert.equal(nextStudentRegNo(105, 2), 'CAN107');
});

test('deduplicateRows flags repeat emails case-insensitively and preserves order', () => {
  const { unique, duplicates } = deduplicateRows([
    { name: 'Aarav', college: 'CVR', email: 'Aarav@Edu.in', branch: 'CSE', phone: '9876543210' },
    { name: 'Aarav Dup', college: 'CVR', email: 'aarav@edu.in', branch: 'CSE', phone: '9876543210' },
    { name: 'Diya', college: 'VNR', email: 'diya@edu.in', branch: 'ECE', phone: '9123456789' }
  ]);
  assert.equal(unique.length, 2);
  assert.equal(duplicates.length, 1);
  assert.equal(duplicates[0].status, 'DUPLICATE_IN_BATCH');
});

test('bulkInviteBodySchema validates required fields and trims/lowercases email', () => {
  const ok = bulkInviteBodySchema.safeParse({
    rows: [{ name: ' Aarav ', college: ' CVR ', email: 'Aarav@College.edu', branch: 'CSE', phone: '9876543210' }]
  });
  assert.equal(ok.success, true);
  assert.equal(ok.data.rows[0].email, 'aarav@college.edu');

  const bad = bulkInviteBodySchema.safeParse({ rows: [{ name: '', college: 'CVR', email: 'not-email', branch: 'CSE', phone: '12' }] });
  assert.equal(bad.success, false);
});

test('buildCampusEducation creates main_website-compatible Bachelors JSONB item', () => {
  assert.deepEqual(buildCampusEducation({ college: 'CVR', branch: 'CSE' }), [
    {
      eduType: 'Bachelors',
      institute: 'CVR',
      degree: '',
      fieldOfStudy: 'CSE',
      startDate: '',
      endDate: '',
      gradeType: '',
      gradeValue: ''
    }
  ]);
});

test('buildStudentInvitationEmail escapes untrusted HTML and includes login link, email, and password', () => {
  const prevPortal = env.CANDIDATE_PORTAL_URL;
  env.CANDIDATE_PORTAL_URL = 'https://candidate.aligngrad.com/';
  try {
    const email = buildStudentInvitationEmail({
      name: '<script>Aarav</script>',
      email: 'aarav@edu.in',
      password: 'Abc#23Xy',
      college: 'CVR & Co',
      branch: 'CSE',
      welcomeMessage: 'Hello <b>campus</b>'
    });
    assert.match(email.subject, /AlignGrad Invitation/);
    assert.equal(email.loginUrl, 'https://candidate.aligngrad.com/candidate/login');
    assert.doesNotMatch(email.html, /<script>Aarav<\/script>/);
    assert.match(email.html, /&lt;script&gt;Aarav&lt;\/script&gt;/);
    assert.match(email.html, /Abc#23Xy/);
    assert.match(email.html, /https:\/\/candidate\.aligngrad\.com\/candidate\/login/);
  } finally {
    env.CANDIDATE_PORTAL_URL = prevPortal;
  }
});

test('bulkCreateAndInviteStudents commits new verified students, skips existing ones, and isolates SMTP failures', async () => {
  const prevPortal = env.CANDIDATE_PORTAL_URL;
  env.CANDIDATE_PORTAL_URL = 'https://candidate.aligngrad.com';

  const queries = [];
  const insertedUsers = [];
  const sentEmails = [];

  const mockClient = {
    async query(sql, params) {
      queries.push({ sql: sql.trim(), params });
      if (sql.includes('FROM "User" WHERE lower("email")')) {
        return { rows: [{ email: 'existing@edu.in', role: 'STUDENT', regNo: 'CAN004' }] };
      }
      if (sql.includes('max((substring("regNo"')) {
        return { rows: [{ maxNum: 4 }] };
      }
      if (sql.startsWith('INSERT INTO "User"')) {
        const row = { id: `u_${insertedUsers.length + 1}`, email: params[0], password: params[1], regNo: params[2] };
        insertedUsers.push(row);
        return { rows: [{ id: row.id, regNo: row.regNo }] };
      }
      return { rows: [] };
    },
    release() {}
  };
  const mockDb = { connect: async () => mockClient };

  try {
    const report = await bulkCreateAndInviteStudents(
      mockDb,
      {
        rows: [
          { name: 'Existing User', college: 'CVR', email: 'existing@edu.in', branch: 'CSE', phone: '9876543210' },
          { name: 'New One', college: 'CVR', email: 'new1@edu.in', branch: 'CSE', phone: '9876543211' },
          { name: 'New FailMail', college: 'VNR', email: 'failmail@edu.in', branch: 'IT', phone: '9876543212' }
        ]
      },
      {
        mailerConfigured: () => true,
        passwordGenerator: () => 'TestPass#99',
        mailSender: async (mail) => {
          if (mail.to === 'failmail@edu.in') throw new Error('SMTP rejected recipient');
          sentEmails.push(mail);
        }
      }
    );

    assert.equal(report.summary.invited, 1);
    assert.equal(report.summary.emailFailed, 1);
    assert.equal(report.summary.skippedExisting, 1);

    assert.equal(insertedUsers.length, 2);
    assert.equal(insertedUsers[0].regNo, 'CAN005');
    assert.equal(insertedUsers[1].regNo, 'CAN006');
    assert.equal(await bcrypt.compare('TestPass#99', insertedUsers[0].password), true);

    assert.equal(sentEmails.length, 1);
    assert.equal(sentEmails[0].to, 'new1@edu.in');
    assert.match(sentEmails[0].text, /TestPass#99/);

    assert.ok(queries.some((q) => q.sql === 'BEGIN'));
    assert.ok(queries.some((q) => q.sql === 'COMMIT'));
  } finally {
    env.CANDIDATE_PORTAL_URL = prevPortal;
  }
});

test('checkExistingInviteEmails returns matched lowercase emails with role and regNo', async () => {
  const validPayload = checkExistingEmailsSchema.safeParse({ emails: [' Tarun@Edu.in ', 'new@edu.in'] });
  assert.equal(validPayload.success, true);

  const mockPool = {
    query: async (sql, params) => {
      assert.match(sql, /FROM "User" WHERE lower\("email"\)/);
      assert.deepEqual(params[0], ['tarun@edu.in', 'new@edu.in']);
      return { rows: [{ email: 'tarun@edu.in', role: 'STUDENT', regNo: 'CAN001' }] };
    }
  };
  const result = await checkExistingInviteEmails(mockPool, validPayload.data.emails);
  assert.deepEqual(result.existing, {
    'tarun@edu.in': { role: 'STUDENT', regNo: 'CAN001' }
  });
});
