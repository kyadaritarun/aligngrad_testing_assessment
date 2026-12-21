// Student referral bonus & wallet ledger end-to-end tests.
// Runs against the in-memory mock database (NODE_ENV=test).
process.env.NODE_ENV = 'test';
process.env.DATABASE_URL = '';
process.env.JWT_SECRET = process.env.JWT_SECRET || 'test_referral_secret';

const test = require('node:test');
const assert = require('node:assert');
const crypto = require('crypto');
const env = require('../../src/config/env');
const { prisma, isMock } = require('../../src/infrastructure/database');
const { invalidate } = require('../../src/shared/cache/ttlCache');
const referralService = require('../../src/modules/referrals/referral.service');
const referralController = require('../../src/modules/referrals/referral.controller');
const payments = require('../../src/modules/payments/payment.controller');

function fakeRes() {
  return {
    statusCode: 200,
    body: undefined,
    status(code) { this.statusCode = code; return this; },
    json(payload) { this.body = payload; return this; }
  };
}

let tarunUser;
let sohailUser;
let recruiterUser;

test('runs against mock database with configurable referral rewards', async () => {
  assert.strictEqual(isMock(), true);
  // Ensure predictable test amounts regardless of developer local .env
  env.REFERRAL_REFERRER_REWARD_INR = 200;
  env.REFERRAL_REFEREE_REWARD_INR = 50;
  env.REFERRAL_REFERRER_REWARD_PAISE = 20000;
  env.REFERRAL_REFEREE_REWARD_PAISE = 5000;
  env.RAZORPAY_KEY_ID = env.RAZORPAY_KEY_ID || 'rzp_test_mock_key';
  env.RAZORPAY_KEY_SECRET = env.RAZORPAY_KEY_SECRET || 'rzp_test_mock_secret';
});

test('setup: referrer student tarun, friend sohail, and recruiter', async () => {
  tarunUser = await prisma.user.create({
    data: { email: 'tarun@ref.example', password: 'x', role: 'STUDENT', regNo: 'CAN001', emailVerified: true }
  });
  await prisma.profile.create({
    data: { userId: tarunUser.id, name: 'Tarun Kyadari', username: 'tarun', email: 'tarun@ref.example', skills: [] }
  });

  recruiterUser = await prisma.user.create({
    data: { email: 'hr@ref.example', password: 'x', role: 'RECRUITER', regNo: 'REC001', emailVerified: true }
  });
  await prisma.profile.create({
    data: { userId: recruiterUser.id, name: 'Recruiter Profile', username: 'recruiter_u', email: 'hr@ref.example', skills: [] }
  });

  sohailUser = await prisma.user.create({
    data: {
      email: 'sohail@ref.example',
      password: 'x',
      role: 'STUDENT',
      regNo: 'CAN002',
      emailVerified: true,
      pendingReferralCode: 'tarun'
    }
  });
  await prisma.profile.create({
    data: { userId: sohailUser.id, name: 'Sohail Khan', username: 'sohail', email: 'sohail@ref.example', skills: [] }
  });
});

test('preview endpoint validates verified student username case-insensitively and rejects invalid/recruiter codes', async () => {
  const validRes = fakeRes();
  await referralController.previewReferralCode({ params: { code: '@TARUN' } }, validRes);
  assert.strictEqual(validRes.statusCode, 200);
  assert.strictEqual(validRes.body.valid, true);
  assert.strictEqual(validRes.body.referrerUsername, 'tarun');
  assert.strictEqual(validRes.body.refereeRewardInr, 50);

  const missingRes = fakeRes();
  await referralController.previewReferralCode({ params: { code: 'nobody_here' } }, missingRes);
  assert.strictEqual(missingRes.body.valid, false);

  const recRes = fakeRes();
  await referralController.previewReferralCode({ params: { code: 'recruiter_u' } }, recRes);
  assert.strictEqual(recRes.body.valid, false);
});

test('referral crediting awards ₹200 to referrer and ₹50 to friend exactly once, blocking self-referral', async () => {
  // Self-referral must never credit
  const selfAttempt = await prisma.$transaction((tx) =>
    referralService.creditReferralIfEligible(tx, {
      newUserId: tarunUser.id,
      newUserEmail: tarunUser.email,
      newUserRole: 'STUDENT',
      referralCode: 'tarun'
    })
  );
  assert.deepStrictEqual(selfAttempt, { credited: false, reason: 'self_referral' });

  // Sohail completes verification via Tarun's invite link
  const firstCredit = await prisma.$transaction((tx) =>
    referralService.creditReferralIfEligible(tx, {
      newUserId: sohailUser.id,
      newUserEmail: sohailUser.email,
      newUserRole: 'STUDENT',
      referralCode: 'tarun'
    })
  );
  assert.strictEqual(firstCredit.credited, true);
  assert.strictEqual(firstCredit.referrerRewardPaise, 20000);
  assert.strictEqual(firstCredit.refereeRewardPaise, 5000);

  // Duplicate credit attempt for the same referred user must be refused idempotently
  const secondCredit = await prisma.$transaction((tx) =>
    referralService.creditReferralIfEligible(tx, {
      newUserId: sohailUser.id,
      newUserEmail: sohailUser.email,
      newUserRole: 'STUDENT',
      referralCode: 'tarun'
    })
  );
  assert.deepStrictEqual(secondCredit, { credited: false, reason: 'already_referred' });

  const tarunAfter = await prisma.user.findUnique({ where: { id: tarunUser.id } });
  const sohailAfter = await prisma.user.findUnique({ where: { id: sohailUser.id } });
  assert.strictEqual(tarunAfter.walletBalance, 20000);
  assert.strictEqual(sohailAfter.walletBalance, 5000);
});

test('student referral dashboards reflect live wallet balances, .env rewards, referred friends, and ledger', async () => {
  const tarunDash = fakeRes();
  await referralController.getStudentReferrals({ user: { id: tarunUser.id, role: 'STUDENT' } }, tarunDash);
  assert.strictEqual(tarunDash.statusCode, 200);
  assert.strictEqual(tarunDash.body.walletBalancePaise, 20000);
  assert.strictEqual(tarunDash.body.walletBalanceInr, 200);
  assert.strictEqual(tarunDash.body.referrals.length, 1);
  assert.strictEqual(tarunDash.body.referrals[0].name, 'Sohail Khan');
  assert.strictEqual(tarunDash.body.referrals[0].rewardInr, 200);
  assert.strictEqual(tarunDash.body.transactions[0].type, 'REFERRAL_BONUS');

  const sohailDash = fakeRes();
  await referralController.getStudentReferrals({ user: { id: sohailUser.id, role: 'STUDENT' } }, sohailDash);
  assert.strictEqual(sohailDash.statusCode, 200);
  assert.strictEqual(sohailDash.body.walletBalancePaise, 5000);
  assert.strictEqual(sohailDash.body.referredBy.username, 'tarun');
  assert.strictEqual(sohailDash.body.referredBy.rewardInr, 50);
  assert.strictEqual(sohailDash.body.transactions[0].type, 'WELCOME_BONUS');
});

test('computeWalletUsage respects ₹1 Razorpay minimum when partial payment remains', () => {
  assert.deepStrictEqual(payments.computeWalletUsage(20000, 20000), { walletUsed: 20000, finalPayable: 0 });
  assert.deepStrictEqual(payments.computeWalletUsage(20000, 25000), { walletUsed: 20000, finalPayable: 0 });
  // ₹1.50 plan with ₹1.00 wallet leaves ₹0.50 -> clamp wallet to ₹0.50 so Razorpay gets ₹1.00 minimum
  assert.deepStrictEqual(payments.computeWalletUsage(150, 100), { walletUsed: 50, finalPayable: 100 });
});

test('100% wallet coverage unlocks Student Pro immediately at ₹0 without calling Razorpay', async () => {
  await prisma.package.create({
    data: {
      code: 'STUDENT_WALLET_PACK',
      role: 'STUDENT',
      label: 'Pro Mini (₹200)',
      amount: 20000,
      currency: 'INR',
      purchasable: true,
      active: true,
      premium: true,
      durationMonths: 3
    }
  });
  invalidate('packages:');

  const res = fakeRes();
  await payments.createOrder(
    { user: { id: tarunUser.id, role: 'STUDENT' }, body: { planType: 'STUDENT_WALLET_PACK', useWallet: true } },
    res
  );
  assert.strictEqual(res.statusCode, 201, JSON.stringify(res.body));
  assert.strictEqual(res.body.paidWithWallet, true);
  assert.strictEqual(res.body.amount, 0);
  assert.strictEqual(res.body.walletUsed, 20000);
  assert.strictEqual(res.body.walletBalance, 0);
  assert.strictEqual(res.body.plan, 'PREMIUM');

  const updatedTarun = await prisma.user.findUnique({ where: { id: tarunUser.id } });
  assert.strictEqual(updatedTarun.walletBalance, 0);
  assert.strictEqual(updatedTarun.plan, 'PREMIUM');

  const txns = await prisma.walletTransaction.findMany({ where: { userId: tarunUser.id }, orderBy: { createdAt: 'desc' } });
  assert.strictEqual(txns[0].type, 'PLAN_PURCHASE');
  assert.strictEqual(txns[0].direction, 'DEBIT');
  assert.strictEqual(txns[0].amountPaise, 20000);
});

test('partial wallet order debits wallet atomically during verifyPayment and blocks double-spend race', async () => {
  // Simulate a CREATED hybrid order for Sohail (has ₹50 = 5000 paise) on ₹200 package -> ₹150 Razorpay + ₹50 wallet
  const orderId = 'order_hybrid_test_1';
  const paymentId = 'pay_hybrid_test_1';
  await prisma.paymentTransaction.create({
    data: {
      userId: sohailUser.id,
      orderId,
      amount: 15000,
      walletUsed: 5000,
      currency: 'INR',
      planType: 'STUDENT_WALLET_PACK',
      status: 'CREATED',
      grants: { premium: true, durationMonths: 3 }
    }
  });

  // Wallet must remain intact before Razorpay succeeds
  assert.strictEqual((await prisma.user.findUnique({ where: { id: sohailUser.id } })).walletBalance, 5000);

  const sig = crypto.createHmac('sha256', env.RAZORPAY_KEY_SECRET).update(`${orderId}|${paymentId}`).digest('hex');
  const res = fakeRes();
  await payments.verifyPayment(
    {
      user: { id: sohailUser.id, role: 'STUDENT' },
      body: { razorpay_order_id: orderId, razorpay_payment_id: paymentId, razorpay_signature: sig }
    },
    res
  );
  assert.strictEqual(res.statusCode, 200, JSON.stringify(res.body));
  assert.strictEqual(res.body.plan, 'PREMIUM');
  assert.strictEqual(res.body.walletBalance, 0);

  // Second hybrid order when wallet is now 0 must fail cleanly with 409
  const orderId2 = 'order_hybrid_test_2';
  const paymentId2 = 'pay_hybrid_test_2';
  await prisma.paymentTransaction.create({
    data: {
      userId: sohailUser.id,
      orderId: orderId2,
      amount: 15000,
      walletUsed: 5000,
      currency: 'INR',
      planType: 'STUDENT_WALLET_PACK',
      status: 'CREATED',
      grants: { premium: true, durationMonths: 3 }
    }
  });
  const sig2 = crypto.createHmac('sha256', env.RAZORPAY_KEY_SECRET).update(`${orderId2}|${paymentId2}`).digest('hex');
  const res2 = fakeRes();
  await payments.verifyPayment(
    {
      user: { id: sohailUser.id, role: 'STUDENT' },
      body: { razorpay_order_id: orderId2, razorpay_payment_id: paymentId2, razorpay_signature: sig2 }
    },
    res2
  );
  assert.strictEqual(res2.statusCode, 409);
});

test('computeWalletUsage enforces per-package walletLimitPaise cap cleanly', () => {
  // User has ₹3,000 wallet buying ₹299 plan with ₹20 package limit -> only ₹20 deducted, ₹279 due
  assert.deepStrictEqual(payments.computeWalletUsage(29900, 300000, 2000), { walletUsed: 2000, finalPayable: 27900 });
  // ₹30 package limit -> ₹30 deducted, ₹269 due
  assert.deepStrictEqual(payments.computeWalletUsage(29900, 300000, 3000), { walletUsed: 3000, finalPayable: 26900 });
  // Cap of 0 disables wallet completely even with ₹3,000 wallet
  assert.deepStrictEqual(payments.computeWalletUsage(29900, 300000, 0), { walletUsed: 0, finalPayable: 29900 });
  // Null cap allows up to full balance
  assert.deepStrictEqual(payments.computeWalletUsage(29900, 300000, null), { walletUsed: 29900, finalPayable: 0 });
  // Razorpay ₹1 minimum still respected if cap would leave < ₹1 remainder
  assert.deepStrictEqual(payments.computeWalletUsage(2050, 300000, 2000), { walletUsed: 1950, finalPayable: 100 });
});
