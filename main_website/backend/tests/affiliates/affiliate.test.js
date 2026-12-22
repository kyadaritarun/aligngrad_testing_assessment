process.env.NODE_ENV = 'test';
process.env.DATABASE_URL = '';
process.env.REDIS_URL = '';
process.env.JWT_SECRET = 'test-secret-key';
process.env.RAZORPAY_KEY_ID = 'rzp_test_id';
process.env.RAZORPAY_KEY_SECRET = 'rzp_test_secret';
process.env.AFFILIATE_COMMISSION_PERCENT = '10';
process.env.AFFILIATE_MIN_WITHDRAWAL_INR = '500';
process.env.AFFILIATE_FIRST_PURCHASE_ONLY = 'false';
process.env.LANDING_PORTAL_URL = 'http://localhost:5173';

const { test, before } = require('node:test');
const assert = require('node:assert/strict');
const crypto = require('crypto');

const env = require('../../src/config/env');
const { prisma, isMock } = require('../../src/infrastructure/database');
const affiliateService = require('../../src/modules/affiliates/affiliate.service');
const affiliateOtp = require('../../src/modules/affiliates/affiliate.otp');
const visitorAttribution = require('../../src/modules/attribution/visitorAttribution.service');
const { signAffiliateEmailToken } = require('../../src/modules/affiliates/affiliate.middleware');
const { applyBodySchema } = require('../../src/modules/affiliates/affiliate.validator');
const { isSafeKycBuffer } = require('../../src/modules/affiliates/affiliate.upload');
const paymentController = require('../../src/modules/payments/payment.controller');
const { invalidate } = require('../../src/shared/cache/ttlCache');

const PDF_BYTES = Buffer.from('%PDF-1.4\n1 0 obj\n<<>>\nendobj\ntrailer\n<<>>\n%%EOF');
const PNG_BYTES = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00, 0x00, 0x00, 0x0d]);

const fakeFile = (name, buffer, mimetype) => ({
  originalname: name,
  buffer,
  mimetype,
  size: buffer.length
});

const fakeRes = () => ({
  statusCode: 200,
  body: undefined,
  status(code) { this.statusCode = code; return this; },
  json(payload) { this.body = payload; return this; }
});

before(() => {
  assert.strictEqual(isMock(), true);
});

test('KYC upload magic-byte checker blocks spoofed executables and accepts PDF/PNG/JPEG/WebP', () => {
  assert.strictEqual(isSafeKycBuffer(PDF_BYTES, 'application/pdf'), true);
  assert.strictEqual(isSafeKycBuffer(PNG_BYTES, 'image/png'), true);
  assert.strictEqual(isSafeKycBuffer(Buffer.from('MZ\x90\x00exe-payload-here'), 'application/pdf'), false);
  assert.strictEqual(isSafeKycBuffer(Buffer.from('<script>alert(1)</script>'), 'image/png'), false);
});

test('applyBodySchema validates PAN, IFSC, bank account number, and optional Aadhaar last 4', () => {
  const valid = applyBodySchema.safeParse({
    name: 'Tarun Affiliate',
    email: 'tarun.aff@example.com',
    password: 'Password123',
    phone: '+91 9876543210',
    address: '12 MG Road, Bengaluru, Karnataka 560001',
    bankAccountHolder: 'Tarun Kyadari',
    bankAccountNumber: '123456789012',
    bankIfsc: 'hdfc0001234',
    bankName: 'HDFC Bank',
    upiId: 'tarun@okhdfcbank',
    panNumber: 'abcde1234f',
    aadhaarLast4: '4321',
    emailVerificationToken: 'signed-email-token'
  });
  assert.strictEqual(valid.success, true);
  assert.strictEqual(valid.data.bankIfsc, 'HDFC0001234');
  assert.strictEqual(valid.data.panNumber, 'ABCDE1234F');

  const badPan = applyBodySchema.safeParse({ ...valid.data, panNumber: 'BADPAN' });
  assert.strictEqual(badPan.success, false);
});

test('affiliate lifecycle: pending gate, approval link, multi-role attribution, recurring 10% commission, and atomic withdrawal', async () => {
  const storedObjects = [];
  const storeFile = async (key, buf, contentType) => {
    storedObjects.push({ key, size: buf.length, contentType });
  };

  const fields = applyBodySchema.parse({
    name: 'Ananya Partner',
    email: 'ananya.partner@example.com',
    password: 'Password123',
    phone: '9876501234',
    address: '45 Residency Road, Bengaluru',
    bankAccountHolder: 'Ananya Partner',
    bankAccountNumber: '987654321098',
    bankIfsc: 'ICIC0000456',
    bankName: 'ICICI Bank',
    upiId: '',
    panNumber: 'BNZAA2318J',
    aadhaarLast4: '8901',
    emailVerificationToken: signAffiliateEmailToken('ananya.partner@example.com')
  });

  const applied = await affiliateService.submitAffiliateApplication(
    fields,
    {
      panDoc: [fakeFile('pan.pdf', PDF_BYTES, 'application/pdf')],
      aadhaarDoc: [fakeFile('aadhaar.png', PNG_BYTES, 'image/png')],
      otherDocs: [fakeFile('cheque.pdf', PDF_BYTES, 'application/pdf'), fakeFile('id.png', PNG_BYTES, 'image/png')]
    },
    { storeFile }
  );
  assert.strictEqual(applied.status, 'PENDING');
  assert.strictEqual(storedObjects.length, 4);
  assert.ok(storedObjects.every((item) => item.key.startsWith(`kyc-affiliates/${applied.id}/`)));

  // Pending affiliate cannot see a referral link yet
  const pendingDash = await affiliateService.getAffiliateDashboard(applied.id);
  assert.strictEqual(pendingDash.profile.status, 'PENDING');
  assert.strictEqual(pendingDash.profile.shareUrl, null);
  assert.strictEqual(pendingDash.stats, null);
  await assert.rejects(() => affiliateService.requestWithdrawal(applied.id, 500), /Only approved affiliates/);

  // Simulate admin approval updating status & affiliateCode
  await prisma.affiliate.update({
    where: { id: applied.id },
    data: { status: 'APPROVED', affiliateCode: 'ananya-7k3m', reviewedAt: new Date() }
  });

  const preview = await affiliateService.getPublicAffiliatePreview('ananya-7k3m');
  assert.deepStrictEqual(preview, { valid: true, affiliateCode: 'ananya-7k3m', partnerName: 'Ananya Partner' });

  // Register both a Student and a Recruiter under this affiliate (no commission yet!)
  const student = await prisma.user.create({
    data: { email: 'stud.aff@example.com', password: 'x', role: 'STUDENT', emailVerified: true }
  });
  const recruiter = await prisma.user.create({
    data: { email: 'rec.aff@example.com', password: 'x', role: 'RECRUITER', emailVerified: true }
  });
  await prisma.$transaction(async (tx) => {
    await affiliateService.recordAffiliateAttribution(tx, {
      newUserId: student.id,
      newUserEmail: student.email,
      newUserRole: 'STUDENT',
      affiliateCode: 'ananya-7k3m'
    });
    await affiliateService.recordAffiliateAttribution(tx, {
      newUserId: recruiter.id,
      newUserEmail: recruiter.email,
      newUserRole: 'RECRUITER',
      affiliateCode: 'ananya-7k3m'
    });
  });

  // Self-attribution blocked
  const selfUser = await prisma.user.create({
    data: { email: 'ananya.partner@example.com', password: 'x', role: 'STUDENT', emailVerified: true }
  });
  const selfRes = await affiliateService.recordAffiliateAttribution(prisma, {
    newUserId: selfUser.id,
    newUserEmail: selfUser.email,
    newUserRole: 'STUDENT',
    affiliateCode: 'ananya-7k3m'
  });
  assert.strictEqual(selfRes.attributed, false);
  assert.strictEqual(selfRes.reason, 'self_attribution');

  // Verify dashboard before any paid plan -> ₹0 commission
  let dash = await affiliateService.getAffiliateDashboard(applied.id);
  assert.strictEqual(dash.stats.totalSignups, 2);
  assert.strictEqual(dash.stats.paidConversions, 0);
  assert.strictEqual(dash.stats.availableBalancePaise, 0);
  assert.strictEqual(dash.profile.shareUrl, 'http://localhost:5173/join?aff=ananya-7k3m');

  // Student buys ₹2,990 (or ₹299) plan & Recruiter buys ₹5,000 plan via Razorpay verifyPayment -> 10% credited on BOTH
  await prisma.package.create({
    data: { code: 'AFF_STUDENT_PLAN', role: 'STUDENT', label: 'Starter', amount: 29900, currency: 'INR', purchasable: true, active: true, premium: true, durationMonths: 3 }
  });
  await prisma.package.create({
    data: { code: 'AFF_RECRUITER_PLAN', role: 'RECRUITER', label: 'Business', amount: 799900, currency: 'INR', purchasable: true, active: true, premium: false, jobCredits: 20 }
  });
  invalidate('packages:');
  await prisma.company.create({ data: { userId: recruiter.id, name: 'Hire Co', verified: true } });

  const order1 = 'order_aff_student_1';
  const pay1 = 'pay_aff_student_1';
  await prisma.paymentTransaction.create({
    data: { userId: student.id, orderId: order1, amount: 29900, currency: 'INR', planType: 'AFF_STUDENT_PLAN', status: 'CREATED', grants: { premium: true, durationMonths: 3 } }
  });
  const sig1 = crypto.createHmac('sha256', env.RAZORPAY_KEY_SECRET).update(`${order1}|${pay1}`).digest('hex');
  const verifyRes1 = fakeRes();
  await paymentController.verifyPayment(
    { user: { id: student.id, role: 'STUDENT' }, body: { razorpay_order_id: order1, razorpay_payment_id: pay1, razorpay_signature: sig1 } },
    verifyRes1
  );
  assert.strictEqual(verifyRes1.statusCode, 200);

  // Replaying same signature must NOT credit affiliate twice
  const replayRes1 = fakeRes();
  await paymentController.verifyPayment(
    { user: { id: student.id, role: 'STUDENT' }, body: { razorpay_order_id: order1, razorpay_payment_id: pay1, razorpay_signature: sig1 } },
    replayRes1
  );
  assert.strictEqual(replayRes1.statusCode, 200);

  // Recruiter pays ₹7,999 -> 10% = ₹799.90 (79990 paise)
  const order2 = 'order_aff_recruiter_1';
  const pay2 = 'pay_aff_recruiter_1';
  await prisma.paymentTransaction.create({
    data: { userId: recruiter.id, orderId: order2, amount: 799900, currency: 'INR', planType: 'AFF_RECRUITER_PLAN', status: 'CREATED', grants: { jobCredits: 20 } }
  });
  const sig2 = crypto.createHmac('sha256', env.RAZORPAY_KEY_SECRET).update(`${order2}|${pay2}`).digest('hex');
  const verifyRes2 = fakeRes();
  await paymentController.verifyPayment(
    { user: { id: recruiter.id, role: 'RECRUITER' }, body: { razorpay_order_id: order2, razorpay_payment_id: pay2, razorpay_signature: sig2 } },
    verifyRes2
  );
  assert.strictEqual(verifyRes2.statusCode, 200);

  dash = await affiliateService.getAffiliateDashboard(applied.id);
  // 2990 + 79990 = 82980 paise (₹829.80)
  assert.strictEqual(dash.stats.paidConversions, 2);
  assert.strictEqual(dash.stats.availableBalancePaise, 82980);
  assert.strictEqual(dash.stats.totalEarnedPaise, 82980);
  assert.strictEqual(dash.commissions.length, 2);

  // Minimum ₹500 rule
  await assert.rejects(() => affiliateService.requestWithdrawal(applied.id, 499), /Minimum withdrawal amount is ₹500/);

  // Request ₹600 -> leaves ₹229.80 available, ₹600 pending
  const wRes = await affiliateService.requestWithdrawal(applied.id, 600);
  assert.strictEqual(wRes.availableBalancePaise, 22980);
  assert.strictEqual(wRes.pendingWithdrawalPaise, 60000);
  assert.strictEqual(wRes.withdrawal.status, 'PENDING');
  assert.strictEqual(wRes.withdrawal.bankSnapshot.bankIfsc, 'ICIC0000456');

  // Cannot withdraw more than remaining balance
  await assert.rejects(() => affiliateService.requestWithdrawal(applied.id, 500), /Insufficient available balance/);
});

test('affiliate Express router mounts cleanly with valid middlewares and handlers', () => {
  const affiliateRoutes = require('../../src/modules/affiliates/affiliate.routes');
  const routePaths = affiliateRoutes.stack
    .filter((layer) => layer.route)
    .map((layer) => layer.route.path);
  assert.ok(routePaths.includes('/config'));
  assert.ok(routePaths.includes('/public/:code'));
  assert.ok(routePaths.includes('/email/send-otp'));
  assert.ok(routePaths.includes('/email/verify-otp'));
  assert.ok(routePaths.includes('/apply'));
  assert.ok(routePaths.includes('/login'));
  assert.ok(routePaths.includes('/forgot-password'));
  assert.ok(routePaths.includes('/reset-password'));
  assert.ok(routePaths.includes('/me'));
  assert.ok(routePaths.includes('/withdrawals'));
});

test('affiliate forgot-password and reset-password flow enforces 3-attempt limit and invalidates token after use', async () => {
  const aff = await prisma.affiliate.create({
    data: {
      name: 'Reset Partner',
      email: 'reset-aff@example.com',
      passwordHash: '$2a$10$placeholderhashvalueplaceholderhashvalueplaceho',
      phone: '9876543210',
      address: 'Bengaluru, Karnataka',
      bankAccountHolder: 'Reset Partner',
      bankAccountNumber: '1234567890',
      bankIfsc: 'HDFC0001234',
      bankName: 'HDFC Bank',
      panNumber: 'ABCDE1234F',
      panDocKey: 'kyc/pan.pdf',
      aadhaarDocKey: 'kyc/aadhaar.pdf',
      status: 'APPROVED',
      affiliateCode: 'RESET01'
    }
  });

  // Unknown email -> generic anti-enumeration success
  const unknownRes = await affiliateService.requestAffiliatePasswordReset(
    { email: 'nobody@example.com' },
    { sendResetMail: async () => { throw new Error('Should not mail unknown user'); } }
  );
  assert.strictEqual(unknownRes.success, true);

  let capturedResetUrl = '';
  const sendResetMail = async ({ resetUrl }) => {
    capturedResetUrl = resetUrl;
  };

  await affiliateService.requestAffiliatePasswordReset({ email: aff.email }, { sendResetMail });
  assert.match(capturedResetUrl, /\/reset-password\?token=[a-f0-9]+&role=AFFILIATE/);
  const token = new URL(capturedResetUrl, 'http://localhost:5173').searchParams.get('token');

  // Reset password
  const resetRes = await affiliateService.resetAffiliatePassword({ token, newPassword: 'NewPassword99' });
  assert.strictEqual(resetRes.success, true);

  // Can log in with new password
  const loginRes = await affiliateService.authenticateAffiliate({ email: aff.email, password: 'NewPassword99' });
  assert.strictEqual(loginRes.affiliate.id, aff.id);

  // Replay token fails
  await assert.rejects(
    () => affiliateService.resetAffiliatePassword({ token, newPassword: 'AnotherPassword1' }),
    /invalid or has expired/
  );

  // 3-attempt rate limit
  await affiliateService.requestAffiliatePasswordReset({ email: aff.email }, { sendResetMail });
  await affiliateService.requestAffiliatePasswordReset({ email: aff.email }, { sendResetMail });
  await affiliateService.requestAffiliatePasswordReset({ email: aff.email }, { sendResetMail });
  await assert.rejects(
    () => affiliateService.requestAffiliatePasswordReset({ email: aff.email }, { sendResetMail }),
    /maximum of 3 reset attempts/
  );
});

test('affiliate email OTP flow verifies 6-digit code, blocks unverified email token, and locks after 5 wrong guesses', async () => {
  const email = 'otp-partner@example.com';
  let capturedPin = '';
  const sendPinEmail = async ({ pin, role }) => {
    assert.strictEqual(role, 'AFFILIATE');
    capturedPin = pin;
  };

  const sent = await affiliateOtp.sendAffiliateEmailOtp({ email, name: 'OTP Partner' }, { sendPinEmail });
  assert.strictEqual(sent.success, true);
  assert.match(capturedPin, /^\d{6}$/);

  // Wrong OTP attempt
  await assert.rejects(
    () => affiliateOtp.verifyAffiliateEmailOtp({ email, otp: '000000' === capturedPin ? '111111' : '000000' }),
    /Incorrect OTP code\. 4 attempts remaining/
  );

  // Correct OTP returns emailVerificationToken
  const verified = await affiliateOtp.verifyAffiliateEmailOtp({ email, otp: capturedPin });
  assert.strictEqual(verified.success, true);
  assert.ok(verified.emailVerificationToken);

  // Submitting application for a DIFFERENT email using this token must fail
  await assert.rejects(
    () => affiliateService.submitAffiliateApplication(
      applyBodySchema.parse({
        name: 'Other Person',
        email: 'other-email@example.com',
        password: 'Password123',
        phone: '+91 9876543210',
        address: '12 MG Road Bengaluru',
        bankAccountHolder: 'Other Person',
        bankAccountNumber: '1234567890',
        bankIfsc: 'HDFC0001234',
        bankName: 'HDFC Bank',
        panNumber: 'ABCDE1234F',
        aadhaarLast4: '4321',
        emailVerificationToken: verified.emailVerificationToken
      }),
      { panDoc: [fakeFile('p.pdf', PDF_BYTES, 'application/pdf')], aadhaarDoc: [fakeFile('a.png', PNG_BYTES, 'image/png')] }
    ),
    /verify your email address/
  );
});

test('visitorAttribution persists ?aff= and ?ref= in PostgreSQL via HttpOnly cookie and clears on signup completion', async () => {
  const cookiesSet = [];
  const cookiesCleared = [];
  const mockRes = {
    cookie: (name, value, opts) => cookiesSet.push({ name, value, opts }),
    clearCookie: (name, opts) => cookiesCleared.push({ name, opts })
  };

  // Step 1: Visitor lands on ?aff=ANANYA -> sets HttpOnly cookie & saves DB row
  const trackedAff = await visitorAttribution.trackVisitorAttribution(
    { headers: {}, secure: false },
    mockRes,
    { affiliateCode: 'ananya' }
  );
  assert.strictEqual(trackedAff.affiliateCode, 'ananya');
  assert.strictEqual(trackedAff.referralCode, null);
  assert.strictEqual(cookiesSet.length, 1);
  assert.strictEqual(cookiesSet[0].name, visitorAttribution.VISITOR_COOKIE_NAME);
  assert.strictEqual(cookiesSet[0].opts.httpOnly, true);

  const cookieHeader = `${cookiesSet[0].name}=${cookiesSet[0].value}`;

  // Step 2: Later visitor also clicks ?ref=tarun -> preserves affiliateCode AND saves referralCode
  const trackedBoth = await visitorAttribution.trackVisitorAttribution(
    { headers: { cookie: cookieHeader }, secure: false },
    mockRes,
    { referralCode: '@tarun' }
  );
  assert.strictEqual(trackedBoth.affiliateCode, 'ananya');
  assert.strictEqual(trackedBoth.referralCode, 'tarun');

  // Step 3: Read back solely from DB via cookie header
  const loaded = await visitorAttribution.readVisitorAttribution({ headers: { cookie: cookieHeader } });
  assert.strictEqual(loaded.affiliateCode, 'ananya');
  assert.strictEqual(loaded.referralCode, 'tarun');

  // Step 4: Clear removes DB row and clears cookie
  await visitorAttribution.clearVisitorAttribution({ headers: { cookie: cookieHeader } }, mockRes);
  assert.strictEqual(cookiesCleared.length, 1);
  const afterClear = await visitorAttribution.readVisitorAttribution({ headers: { cookie: cookieHeader } });
  assert.strictEqual(afterClear.affiliateCode, null);
  assert.strictEqual(afterClear.referralCode, null);
});

test('affiliate apply controller returns per-field errors for invalid form inputs', async () => {
  const controller = require('../../src/modules/affiliates/affiliate.controller');
  const res = fakeRes();
  await controller.apply(
    {
      body: {
        name: 'Test Partner',
        email: 'partner@example.com',
        password: 'Password123',
        phone: '+91 9876543210',
        address: '123 Tech Park Bengaluru',
        bankAccountHolder: 'Test Partner',
        bankAccountNumber: '1234',
        bankIfsc: 'HDFC0001234',
        bankName: 'HDFC Bank',
        panNumber: 'ABCDE1234F',
        aadhaarLast4: '4321'
      }
    },
    res
  );
  assert.strictEqual(res.statusCode, 400);
  assert.strictEqual(res.body.field, 'bankAccountNumber');
  assert.match(res.body.fieldErrors.bankAccountNumber, /6–22 digits/);
});
