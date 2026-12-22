const test = require('node:test');
const assert = require('node:assert/strict');
const { createMentorController } = require('./mentor.controller');
const { reviewMentorSchema } = require('./mentor.validator');
const { buildMentorApprovalEmail, buildMentorRejectionEmail } = require('./mentor.email');

function fakeRes() {
  return {
    statusCode: 200,
    body: null,
    status(code) { this.statusCode = code; return this; },
    json(data) { this.body = data; return this; }
  };
}

test('admin mentor validator requires reason on rejection', () => {
  assert.throws(() =>
    reviewMentorSchema.body.parse({ decision: 'REJECT', reason: '' })
  );
  assert.doesNotThrow(() =>
    reviewMentorSchema.body.parse({ decision: 'APPROVE' })
  );
});

test('reviewMentorVerification updates verificationStatus, writes Notification, and emails mentor', async () => {
  const queries = [];
  const emails = [];
  const fakeDb = {
    async query(sql, params) {
      queries.push({ sql, params });
      if (sql.includes('FROM "MentorProfile" mp')) {
        return {
          rowCount: 1,
          rows: [{ id: 'mp_1', userId: 'u_m1', name: 'Dr. Roy', email: 'roy@example.com', verificationStatus: 'PENDING' }]
        };
      }
      if (sql.includes('UPDATE "MentorProfile"')) {
        return {
          rowCount: 1,
          rows: [{ id: 'mp_1', userId: 'u_m1', name: 'Dr. Roy', profession: 'Staff Eng', organization: 'Cloud', verificationStatus: params[0] }]
        };
      }
      return { rowCount: 1, rows: [] };
    }
  };

  const controller = createMentorController({
    getDb: () => fakeDb,
    sendEmail: async (m) => emails.push(m),
    config: { CANDIDATE_PORTAL_URL: 'https://aligngrad.test/candidate/login' }
  });

  const res = fakeRes();
  await controller.reviewMentorVerification(
    { params: { mentorId: 'mp_1' }, body: { decision: 'APPROVE' }, user: { email: 'admin@aligngrad.com' } },
    res,
    (e) => { throw e; }
  );

  assert.equal(res.statusCode, 200);
  assert.equal(res.body.mentor.verificationStatus, 'APPROVED');
  assert.ok(queries.some((q) => q.sql.includes('INSERT INTO "Notification"')));
  assert.equal(emails.length, 1);
  assert.match(emails[0].subject, /Verified/);
});

test('admin mentor email templates escape HTML', () => {
  const a = buildMentorApprovalEmail({ name: '<b>X</b>', profession: '<img src=x>' });
  assert.match(a.html, /&lt;b&gt;X&lt;\/b&gt;/);
  const r = buildMentorRejectionEmail({ name: 'Y', reason: '<script>alert(1)</script>' });
  assert.match(r.html, /&lt;script&gt;alert\(1\)&lt;\/script&gt;/);
});
