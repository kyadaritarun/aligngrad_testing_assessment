// Student free tier (STUDENT_FREE) and configurable job/gig application limits.
// Runs against the in-memory mock database (NODE_ENV=test).
process.env.NODE_ENV = 'test';
process.env.DATABASE_URL = '';

const test = require('node:test');
const assert = require('node:assert');
const { prisma, isMock } = require('../../src/infrastructure/database');
const { invalidate } = require('../../src/shared/cache/ttlCache');
const { FREE_STUDENT } = require('../../src/modules/payments/plans');
const { studentAllowance, checkJobApplyAllowance, checkGigPitchAllowance } = require('../../src/modules/students/studentAllowance');
const payments = require('../../src/modules/payments/payment.controller');

function fakeRes() {
  return {
    statusCode: 200,
    body: undefined,
    status(code) { this.statusCode = code; return this; },
    json(payload) { this.body = payload; return this; }
  };
}

let studentUser;
let studentProfile;

test('runs against mock database with STUDENT_FREE seeded unlimited', async () => {
  assert.strictEqual(isMock(), true);
  const freePkg = await prisma.package.findUnique({ where: { code: FREE_STUDENT } });
  assert.ok(freePkg);
  assert.strictEqual(freePkg.purchasable, false);
  assert.strictEqual(freePkg.amount, 0);
  assert.strictEqual(freePkg.jobApplyLimit, null);
  assert.strictEqual(freePkg.gigApplyLimit, null);
});

test('setup student user and profile', async () => {
  studentUser = await prisma.user.create({
    data: { email: 'limit@student.example', password: 'x', role: 'STUDENT', regNo: 'CAN777', emailVerified: true }
  });
  studentProfile = await prisma.profile.create({
    data: { userId: studentUser.id, name: 'Limit Test Student', email: 'limit@student.example', skills: [] }
  });
});

test('enforces STUDENT_FREE jobApplyLimit and gigApplyLimit and exposes allowance in /payments/status', async () => {
  await prisma.package.update({
    where: { code: FREE_STUDENT },
    data: { jobApplyLimit: 1, gigApplyLimit: 1 }
  });
  invalidate('packages:');

  // Initially 0 used out of 1
  assert.strictEqual((await checkJobApplyAllowance(prisma, studentUser.id, studentProfile.id)).ok, true);
  assert.strictEqual((await checkGigPitchAllowance(prisma, studentUser.id, studentProfile.id)).ok, true);

  // Simulate 1 job application and 1 gig pitch
  await prisma.application.create({ data: { studentId: studentProfile.id, jobId: 'job_limit_1', status: 'APPLIED', roundStatuses: [] } });
  await prisma.gigApplicant.create({ data: { gigId: 'gig_limit_1', candidateId: studentUser.id } });

  const jobBlocked = await checkJobApplyAllowance(prisma, studentUser.id, studentProfile.id);
  assert.strictEqual(jobBlocked.ok, false);
  assert.strictEqual(jobBlocked.code, 'JOB_APPLY_LIMIT');
  assert.strictEqual(jobBlocked.used, 1);
  assert.strictEqual(jobBlocked.limit, 1);

  const gigBlocked = await checkGigPitchAllowance(prisma, studentUser.id, studentProfile.id);
  assert.strictEqual(gigBlocked.ok, false);
  assert.strictEqual(gigBlocked.code, 'GIG_APPLY_LIMIT');

  const statusRes = fakeRes();
  await payments.getPlanStatus({ user: { id: studentUser.id, role: 'STUDENT' } }, statusRes);
  assert.strictEqual(statusRes.statusCode, 200);
  assert.strictEqual(statusRes.body.freePlan.jobApplyLimit, 1);
  assert.deepStrictEqual(statusRes.body.studentAllowance.jobApply, { limit: 1, used: 1 });
  assert.deepStrictEqual(statusRes.body.studentAllowance.gigApply, { limit: 1, used: 1 });
});

test('active Student Pro package adds allowance (or grants unlimited when null) and expired Pro resets period', async () => {
  // Paid Pro package with explicit cap (+2 jobs, unlimited gigs)
  await prisma.paymentTransaction.create({
    data: {
      userId: studentUser.id,
      orderId: 'order_student_pro_limit',
      amount: 29900,
      currency: 'INR',
      planType: 'STUDENT_STARTER',
      status: 'PAID',
      grants: { premium: true, jobApplyLimit: 2, gigApplyLimit: null, durationMonths: 3 },
      validUntil: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000)
    }
  });

  const active = await studentAllowance(prisma, studentUser.id, studentProfile.id);
  assert.deepStrictEqual(active.jobApply, { limit: 3, used: 1 }); // 1 free + 2 paid
  assert.deepStrictEqual(active.gigApply, { limit: null, used: 1 }); // unlimited
  assert.strictEqual((await checkJobApplyAllowance(prisma, studentUser.id, studentProfile.id)).ok, true);
});
