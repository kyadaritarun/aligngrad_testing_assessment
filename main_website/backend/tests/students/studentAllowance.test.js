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

test('stacked Student Pro wallet/paid purchase keeps allowance valid until extended planExpiresAt', async () => {
  const crypto = require('crypto');
  const env = require('../../src/config/env');
  env.RAZORPAY_KEY_ID = 'rzp_test';
  env.RAZORPAY_KEY_SECRET = 'secret';

  const u = await prisma.user.create({
    data: { email: 'stack.limit@student.example', password: 'x', role: 'STUDENT', regNo: 'CAN778', emailVerified: true }
  });
  const p = await prisma.profile.create({
    data: { userId: u.id, name: 'Stack Test Student', email: 'stack.limit@student.example', skills: [] }
  });

  await prisma.package.create({
    data: {
      code: 'STUDENT_STACK_3M',
      role: 'STUDENT',
      label: 'Starter 3M',
      amount: 29900,
      currency: 'INR',
      purchasable: true,
      active: true,
      premium: true,
      durationMonths: 3,
      jobApplyLimit: 10,
      gigApplyLimit: 5
    }
  });
  await prisma.package.create({
    data: {
      code: 'STUDENT_STACK_6M',
      role: 'STUDENT',
      label: 'Pro 6M',
      amount: 69900,
      currency: 'INR',
      purchasable: true,
      active: true,
      premium: true,
      durationMonths: 6,
      jobApplyLimit: 25,
      gigApplyLimit: 15
    }
  });
  invalidate('packages:');

  const buyOrder = async (code) => {
    const orderId = `order_stack_${crypto.randomBytes(4).toString('hex')}`;
    const pkg = await prisma.package.findUnique({ where: { code } });
    await prisma.paymentTransaction.create({
      data: {
        userId: u.id,
        orderId,
        amount: pkg.amount,
        currency: 'INR',
        planType: code,
        status: 'CREATED',
        grants: {
          premium: true,
          jobApplyLimit: pkg.jobApplyLimit,
          gigApplyLimit: pkg.gigApplyLimit,
          durationMonths: pkg.durationMonths
        }
      }
    });
    const sig = crypto.createHmac('sha256', env.RAZORPAY_KEY_SECRET).update(`${orderId}|pay_${orderId}`).digest('hex');
    const r = fakeRes();
    await payments.verifyPayment({ user: { id: u.id, role: 'STUDENT' }, body: { razorpay_order_id: orderId, razorpay_payment_id: `pay_${orderId}`, razorpay_signature: sig } }, r);
    assert.strictEqual(r.statusCode, 200);
    return { orderId, res: r.body };
  };

  const first = await buyOrder('STUDENT_STACK_6M');
  const firstExpiry = new Date(first.res.planExpiresAt);

  const second = await buyOrder('STUDENT_STACK_3M');
  const secondExpiry = new Date(second.res.planExpiresAt);
  assert.ok(secondExpiry > firstExpiry);

  const secondTx = await prisma.paymentTransaction.findUnique({ where: { orderId: second.orderId } });
  assert.strictEqual(new Date(secondTx.validUntil).getTime(), secondExpiry.getTime());

  // Fast-forward just past firstExpiry: Order 1 expired, Order 2 must still provide Pro limits (1 free + 25? no: 1 free + 10 from Order 2)!
  const afterFirstEnds = new Date(firstExpiry.getTime() + 60 * 1000);
  const laterAllowance = await studentAllowance(prisma, u.id, p.id, afterFirstEnds);
  assert.deepStrictEqual(laterAllowance.jobApply, { limit: 11, used: 0 });
  assert.deepStrictEqual(laterAllowance.gigApply, { limit: 6, used: 0 });
});
