const crypto = require('crypto');
const bcrypt = require('bcryptjs');
const env = require('../../config/env');
const { prisma } = require('../../infrastructure/database');
const { uploadBuffer } = require('../../infrastructure/storage/s3');
const { sendPasswordResetEmail } = require('../../infrastructure/email');
const { normalizeAffiliateCode } = require('./affiliate.validator');
const { buildPrivateKycKey, isSafeKycBuffer } = require('./affiliate.upload');
const { signAffiliateToken, verifyAffiliateEmailToken } = require('./affiliate.middleware');

const maskAccount = (acc) => {
  const s = String(acc || '');
  return s.length <= 4 ? s : `${'•'.repeat(s.length - 4)}${s.slice(-4)}`;
};

const maskEmail = (email) => {
  const [local = '', domain = ''] = String(email || '').split('@');
  if (!domain) return '***';
  const head = local.slice(0, 2);
  return `${head}${'*'.repeat(Math.max(2, local.length - head.length))}@${domain}`;
};

function shareLinkFor(code) {
  if (!code) return null;
  const base = env.LANDING_PORTAL_URL || env.CLIENT_URL || '';
  return base ? `${base}/join?aff=${encodeURIComponent(code)}` : `/join?aff=${encodeURIComponent(code)}`;
}

/**
 * Submit (or resubmit after rejection) an Affiliate KYC & Bank application.
 * Validates binary magic bytes on PAN, Aadhaar, and optional supporting files before uploading privately.
 */
async function submitAffiliateApplication(fields, files, { storeFile = uploadBuffer, skipEmailCheck = false } = {}) {
  if (!skipEmailCheck && !verifyAffiliateEmailToken(fields.emailVerificationToken, fields.email)) {
    const err = new Error('Please verify your email address with the 6-digit OTP before submitting.');
    err.statusCode = 400;
    err.field = 'email';
    throw err;
  }
  const panFile = files?.panDoc?.[0];
  const aadhaarFile = files?.aadhaarDoc?.[0];
  const extraFiles = Array.isArray(files?.otherDocs) ? files.otherDocs : [];

  if (!panFile || !isSafeKycBuffer(panFile.buffer, panFile.mimetype)) {
    const err = new Error('Upload a valid PAN card document (PDF, JPG, PNG, or WebP).');
    err.statusCode = 400;
    throw err;
  }
  if (!aadhaarFile || !isSafeKycBuffer(aadhaarFile.buffer, aadhaarFile.mimetype)) {
    const err = new Error('Upload a valid Aadhaar card document (PDF, JPG, PNG, or WebP).');
    err.statusCode = 400;
    throw err;
  }
  for (const extra of extraFiles) {
    if (!isSafeKycBuffer(extra.buffer, extra.mimetype)) {
      const err = new Error(`Unsupported or invalid file "${extra.originalname}". Only PDF, JPG, PNG, or WebP files are allowed.`);
      err.statusCode = 400;
      throw err;
    }
  }

  const existing = await prisma.affiliate.findUnique({ where: { email: fields.email } });
  if (existing && existing.status !== 'REJECTED') {
    const err = new Error(
      existing.status === 'APPROVED'
        ? 'An approved affiliate account already exists for this email. Please sign in instead.'
        : existing.status === 'SUSPENDED'
          ? 'This affiliate account has been suspended. Please contact support.'
          : 'Your affiliate application for this email is already under review. Sign in to check status.'
    );
    err.statusCode = 409;
    throw err;
  }

  const folderId = existing?.id || crypto.randomBytes(12).toString('hex');
  const panDocKey = buildPrivateKycKey(folderId, 'pan', panFile);
  const aadhaarDocKey = buildPrivateKycKey(folderId, 'aadhaar', aadhaarFile);

  const otherDocs = extraFiles.map((file, idx) => ({
    fileName: String(file.originalname || `document_${idx + 1}`).slice(0, 120),
    fileKey: buildPrivateKycKey(folderId, `other_${idx + 1}`, file),
    contentType: file.mimetype || 'application/octet-stream',
    size: file.size || file.buffer.length
  }));

  await storeFile(panDocKey, panFile.buffer, panFile.mimetype);
  await storeFile(aadhaarDocKey, aadhaarFile.buffer, aadhaarFile.mimetype);
  for (let i = 0; i < extraFiles.length; i += 1) {
    await storeFile(otherDocs[i].fileKey, extraFiles[i].buffer, extraFiles[i].mimetype);
  }

  const passwordHash = await bcrypt.hash(fields.password, 10);
  const payload = {
    name: fields.name,
    email: fields.email,
    passwordHash,
    phone: fields.phone,
    address: fields.address,
    status: 'PENDING',
    rejectionReason: null,
    reviewedAt: null,
    reviewedByAdmin: null,
    bankAccountHolder: fields.bankAccountHolder,
    bankAccountNumber: fields.bankAccountNumber,
    bankIfsc: fields.bankIfsc,
    bankName: fields.bankName,
    upiId: fields.upiId || null,
    panNumber: fields.panNumber,
    panDocKey,
    aadhaarLast4: fields.aadhaarLast4 || null,
    aadhaarDocKey,
    otherDocs
  };

  const saved = existing
    ? await prisma.affiliate.update({ where: { id: existing.id }, data: payload })
    : await prisma.affiliate.create({
        data: {
          id: folderId,
          availableBalancePaise: 0,
          pendingWithdrawalPaise: 0,
          totalEarnedPaise: 0,
          totalWithdrawnPaise: 0,
          ...payload
        }
      });

  return {
    id: saved.id,
    name: saved.name,
    email: saved.email,
    status: saved.status,
    token: signAffiliateToken(saved)
  };
}

async function authenticateAffiliate({ email, password }) {
  const normalizedEmail = String(email || '').toLowerCase().trim();
  const affiliate = await prisma.affiliate.findUnique({ where: { email: normalizedEmail } });
  if (!affiliate) {
    const err = new Error('Invalid affiliate email or password.');
    err.statusCode = 400;
    throw err;
  }
  const ok = await bcrypt.compare(password, affiliate.passwordHash);
  if (!ok) {
    const err = new Error('Invalid affiliate email or password.');
    err.statusCode = 400;
    throw err;
  }
  return {
    token: signAffiliateToken(affiliate),
    affiliate: {
      id: affiliate.id,
      name: affiliate.name,
      email: affiliate.email,
      status: affiliate.status,
      affiliateCode: affiliate.status === 'APPROVED' ? affiliate.affiliateCode : null
    }
  };
}

async function getPublicAffiliatePreview(rawCode) {
  const code = normalizeAffiliateCode(rawCode);
  if (!code) return { valid: false };
  const affiliate = await prisma.affiliate.findFirst({
    where: { affiliateCode: { equals: code, mode: 'insensitive' } }
  });
  if (!affiliate || affiliate.status !== 'APPROVED') return { valid: false };
  return {
    valid: true,
    affiliateCode: affiliate.affiliateCode,
    partnerName: affiliate.name
  };
}

/**
 * Attribute a newly verified STUDENT or RECRUITER account to an APPROVED affiliate.
 * Runs inside the registration transaction; earns ₹0 until they buy a paid plan.
 */
async function recordAffiliateAttribution(tx, { newUserId, newUserEmail, newUserRole, affiliateCode }) {
  const code = normalizeAffiliateCode(affiliateCode);
  if (!code) return { attributed: false, reason: 'no_code' };
  if (!['STUDENT', 'RECRUITER'].includes(newUserRole)) return { attributed: false, reason: 'invalid_role' };

  const existing = await tx.affiliateAttribution.findUnique({ where: { referredUserId: newUserId } });
  if (existing) return { attributed: false, reason: 'already_attributed' };

  const affiliate = await tx.affiliate.findFirst({
    where: { affiliateCode: { equals: code, mode: 'insensitive' } }
  });
  if (!affiliate || affiliate.status !== 'APPROVED') return { attributed: false, reason: 'affiliate_not_found' };

  const cleanEmail = String(newUserEmail || '').toLowerCase().trim();
  if (cleanEmail && affiliate.email.toLowerCase().trim() === cleanEmail) {
    return { attributed: false, reason: 'self_attribution' };
  }

  const attribution = await tx.affiliateAttribution.create({
    data: {
      affiliateId: affiliate.id,
      referredUserId: newUserId,
      referredRole: newUserRole
    }
  });
  return { attributed: true, attributionId: attribution.id, affiliateId: affiliate.id };
}

/**
 * Credit affiliate commission atomically when an attributed user finishes paying for a plan.
 * Computed from actual cash paid (paidAmountPaise > 0) so coupon/wallet discounts aren't commissioned.
 */
async function creditAffiliateCommissionIfEligible(tx, { userId, paymentTransactionId, planType, paidAmountPaise }) {
  const paid = Math.max(0, Number(paidAmountPaise) || 0);
  const percent = env.AFFILIATE_COMMISSION_PERCENT;
  if (paid <= 0 || percent <= 0) return { credited: false, reason: 'zero_amount_or_rate' };

  const attribution = await tx.affiliateAttribution.findUnique({ where: { referredUserId: userId } });
  if (!attribution) return { credited: false, reason: 'no_attribution' };

  const affiliate = await tx.affiliate.findUnique({ where: { id: attribution.affiliateId } });
  if (!affiliate || affiliate.status !== 'APPROVED') return { credited: false, reason: 'affiliate_inactive' };

  const duplicate = await tx.affiliateCommission.findUnique({ where: { paymentTransactionId } });
  if (duplicate) return { credited: false, reason: 'already_credited' };

  if (env.AFFILIATE_FIRST_PURCHASE_ONLY) {
    const priorCount = await tx.affiliateCommission.count({ where: { attributionId: attribution.id } });
    if (priorCount > 0) return { credited: false, reason: 'first_purchase_only' };
  }

  const commissionPaise = Math.floor((paid * percent) / 100);
  if (commissionPaise <= 0) return { credited: false, reason: 'commission_zero' };

  const commission = await tx.affiliateCommission.create({
    data: {
      affiliateId: affiliate.id,
      attributionId: attribution.id,
      referredUserId: userId,
      paymentTransactionId,
      planType,
      planAmountPaise: paid,
      commissionPercent: percent,
      commissionPaise
    }
  });

  await tx.affiliate.update({
    where: { id: affiliate.id },
    data: {
      availableBalancePaise: { increment: commissionPaise },
      totalEarnedPaise: { increment: commissionPaise }
    }
  });

  return { credited: true, commissionId: commission.id, commissionPaise, affiliateId: affiliate.id };
}

/** Atomically lock requested payout amount into pendingWithdrawalPaise and record AffiliateWithdrawal. */
async function requestWithdrawal(affiliateId, amountInr) {
  const amountPaise = Math.round(Number(amountInr) * 100);
  if (!Number.isFinite(amountPaise) || amountPaise <= 0) {
    const err = new Error('Enter a valid withdrawal amount.');
    err.statusCode = 400;
    throw err;
  }
  if (amountPaise < env.AFFILIATE_MIN_WITHDRAWAL_PAISE) {
    const err = new Error(`Minimum withdrawal amount is ₹${env.AFFILIATE_MIN_WITHDRAWAL_INR}.`);
    err.statusCode = 400;
    throw err;
  }

  return prisma.$transaction(async (tx) => {
    const affiliate = await tx.affiliate.findUnique({ where: { id: affiliateId } });
    if (!affiliate) {
      const err = new Error('Affiliate account not found.');
      err.statusCode = 404;
      throw err;
    }
    if (affiliate.status !== 'APPROVED') {
      const err = new Error('Only approved affiliates can request withdrawals.');
      err.statusCode = 403;
      throw err;
    }

    const locked = await tx.affiliate.updateMany({
      where: {
        id: affiliateId,
        status: 'APPROVED',
        availableBalancePaise: { gte: amountPaise }
      },
      data: {
        availableBalancePaise: { decrement: amountPaise },
        pendingWithdrawalPaise: { increment: amountPaise }
      }
    });

    if (locked.count !== 1) {
      const err = new Error('Insufficient available balance for this withdrawal.');
      err.statusCode = 409;
      throw err;
    }

    const withdrawal = await tx.affiliateWithdrawal.create({
      data: {
        affiliateId,
        amountPaise,
        status: 'PENDING',
        bankSnapshot: {
          bankAccountHolder: affiliate.bankAccountHolder,
          bankAccountNumber: affiliate.bankAccountNumber,
          bankIfsc: affiliate.bankIfsc,
          bankName: affiliate.bankName,
          upiId: affiliate.upiId || null
        }
      }
    });

    const refreshed = await tx.affiliate.findUnique({ where: { id: affiliateId } });
    return {
      withdrawal,
      availableBalancePaise: refreshed.availableBalancePaise,
      pendingWithdrawalPaise: refreshed.pendingWithdrawalPaise
    };
  });
}

async function getAffiliateDashboard(affiliateId) {
  const affiliate = await prisma.affiliate.findUnique({ where: { id: affiliateId } });
  if (!affiliate) {
    const err = new Error('Affiliate account not found.');
    err.statusCode = 404;
    throw err;
  }

  const baseProfile = {
    id: affiliate.id,
    name: affiliate.name,
    email: affiliate.email,
    phone: affiliate.phone,
    address: affiliate.address,
    status: affiliate.status,
    rejectionReason: affiliate.rejectionReason || null,
    affiliateCode: affiliate.status === 'APPROVED' ? affiliate.affiliateCode : null,
    shareUrl: affiliate.status === 'APPROVED' ? shareLinkFor(affiliate.affiliateCode) : null,
    bank: {
      bankAccountHolder: affiliate.bankAccountHolder,
      bankAccountMasked: maskAccount(affiliate.bankAccountNumber),
      bankIfsc: affiliate.bankIfsc,
      bankName: affiliate.bankName,
      upiId: affiliate.upiId || null
    },
    kyc: {
      panNumber: affiliate.panNumber,
      aadhaarLast4: affiliate.aadhaarLast4 || null,
      otherDocsCount: Array.isArray(affiliate.otherDocs) ? affiliate.otherDocs.length : 0
    },
    config: {
      commissionPercent: env.AFFILIATE_COMMISSION_PERCENT,
      minWithdrawalInr: env.AFFILIATE_MIN_WITHDRAWAL_INR,
      minWithdrawalPaise: env.AFFILIATE_MIN_WITHDRAWAL_PAISE,
      firstPurchaseOnly: env.AFFILIATE_FIRST_PURCHASE_ONLY
    }
  };

  if (affiliate.status !== 'APPROVED') {
    return {
      profile: baseProfile,
      stats: null,
      referrals: [],
      commissions: [],
      withdrawals: []
    };
  }

  const [attributions, commissions, withdrawals] = await Promise.all([
    prisma.affiliateAttribution.findMany({ where: { affiliateId }, orderBy: { createdAt: 'desc' } }),
    prisma.affiliateCommission.findMany({ where: { affiliateId }, orderBy: { createdAt: 'desc' } }),
    prisma.affiliateWithdrawal.findMany({ where: { affiliateId }, orderBy: { requestedAt: 'desc' } })
  ]);

  const userIds = attributions.map((a) => a.referredUserId);
  const users = userIds.length
    ? await prisma.user.findMany({ where: { id: { in: userIds } } })
    : [];
  const userById = new Map(users.map((u) => [u.id, u]));

  const commissionByUser = new Map();
  for (const c of commissions) {
    const prev = commissionByUser.get(c.referredUserId) || { count: 0, totalPaise: 0 };
    commissionByUser.set(c.referredUserId, { count: prev.count + 1, totalPaise: prev.totalPaise + c.commissionPaise });
  }

  const paidUserSet = new Set(commissions.map((c) => c.referredUserId));

  return {
    profile: baseProfile,
    stats: {
      totalSignups: attributions.length,
      paidConversions: paidUserSet.size,
      availableBalancePaise: affiliate.availableBalancePaise,
      pendingWithdrawalPaise: affiliate.pendingWithdrawalPaise,
      totalEarnedPaise: affiliate.totalEarnedPaise,
      totalWithdrawnPaise: affiliate.totalWithdrawnPaise
    },
    referrals: attributions.map((a) => {
      const u = userById.get(a.referredUserId);
      const earned = commissionByUser.get(a.referredUserId) || { count: 0, totalPaise: 0 };
      return {
        id: a.id,
        role: a.referredRole,
        emailMasked: u ? maskEmail(u.email) : 'user@***',
        joinedAt: a.createdAt,
        purchasesCount: earned.count,
        commissionPaise: earned.totalPaise,
        status: earned.count > 0 ? 'PAID' : 'FREE'
      };
    }),
    commissions: commissions.map((c) => ({
      id: c.id,
      planType: c.planType,
      planAmountPaise: c.planAmountPaise,
      commissionPercent: c.commissionPercent,
      commissionPaise: c.commissionPaise,
      createdAt: c.createdAt
    })),
    withdrawals: withdrawals.map((w) => ({
      id: w.id,
      amountPaise: w.amountPaise,
      status: w.status,
      bankMasked: maskAccount(w.bankSnapshot?.bankAccountNumber),
      bankIfsc: w.bankSnapshot?.bankIfsc || '',
      utrReference: w.utrReference || null,
      adminNote: w.adminNote || null,
      requestedAt: w.requestedAt,
      processedAt: w.processedAt
    }))
  };
}

const RESET_WINDOW_MS = 15 * 60 * 1000; // 15 minutes
const MAX_RESET_ATTEMPTS = 3;
const TOKEN_EXPIRY_MS = 10 * 60 * 1000; // 10 minutes

async function requestAffiliatePasswordReset({ email }, { sendResetMail = sendPasswordResetEmail } = {}) {
  const normalizedEmail = String(email || '').toLowerCase().trim();
  const affiliate = await prisma.affiliate.findUnique({ where: { email: normalizedEmail } });

  if (!affiliate) {
    return {
      success: true,
      message: 'If an affiliate account exists with this email, a password reset link has been sent.'
    };
  }

  const now = new Date();
  let newAttempts = 1;
  let newWindow = now;

  if (affiliate.resetPasswordWindow && affiliate.resetPasswordAttempts) {
    const windowStart = new Date(affiliate.resetPasswordWindow).getTime();
    const elapsed = now.getTime() - windowStart;

    if (elapsed < RESET_WINDOW_MS) {
      if (affiliate.resetPasswordAttempts >= MAX_RESET_ATTEMPTS) {
        const remainingMs = RESET_WINDOW_MS - elapsed;
        const remainingMinutes = Math.max(1, Math.ceil(remainingMs / (60 * 1000)));
        const error = new Error(`You have reached the maximum of 3 reset attempts. Please wait ${remainingMinutes} minute${remainingMinutes === 1 ? '' : 's'} before trying again.`);
        error.statusCode = 429;
        error.retryAfter = Math.ceil(remainingMs / 1000);
        throw error;
      }
      newAttempts = affiliate.resetPasswordAttempts + 1;
      newWindow = affiliate.resetPasswordWindow;
    }
  }

  const rawToken = crypto.randomBytes(32).toString('hex');
  const hashedToken = crypto.createHash('sha256').update(rawToken).digest('hex');
  const tokenExpires = new Date(now.getTime() + TOKEN_EXPIRY_MS);

  await prisma.affiliate.update({
    where: { id: affiliate.id },
    data: {
      resetPasswordToken: hashedToken,
      resetPasswordExpires: tokenExpires,
      resetPasswordAttempts: newAttempts,
      resetPasswordWindow: newWindow
    }
  });

  const baseUrl = (env.LANDING_PORTAL_URL || env.CLIENT_URL || '').replace(/\/+$/, '');
  const resetUrl = `${baseUrl}/reset-password?token=${rawToken}&role=AFFILIATE`;

  try {
    await sendResetMail({
      to: affiliate.email,
      name: affiliate.name || 'Partner',
      resetUrl,
      role: 'AFFILIATE'
    });
  } catch (mailError) {
    console.error('[Affiliate] Failed to send password reset email:', mailError);
    const error = new Error('Unable to send password reset email at this moment. Please try again later.');
    error.statusCode = 500;
    error.expose = true;
    throw error;
  }

  return {
    success: true,
    message: 'If an affiliate account exists with this email, a password reset link has been sent.'
  };
}

async function resetAffiliatePassword({ token, newPassword }) {
  if (!token || typeof token !== 'string') {
    const error = new Error('A valid reset token is required.');
    error.statusCode = 400;
    throw error;
  }

  const hashedToken = crypto.createHash('sha256').update(token.trim()).digest('hex');
  const now = new Date();

  const affiliate = await prisma.affiliate.findFirst({
    where: {
      resetPasswordToken: hashedToken,
      resetPasswordExpires: { gt: now }
    }
  });

  if (!affiliate) {
    const error = new Error('Password reset link is invalid or has expired. Please request a new link.');
    error.statusCode = 400;
    throw error;
  }

  const passwordHash = await bcrypt.hash(newPassword, 10);
  await prisma.affiliate.update({
    where: { id: affiliate.id },
    data: {
      passwordHash,
      resetPasswordToken: null,
      resetPasswordExpires: null,
      resetPasswordAttempts: 0,
      resetPasswordWindow: null
    }
  });

  return {
    success: true,
    message: 'Your partner password has been reset successfully. You can now sign in.'
  };
}

module.exports = {
  submitAffiliateApplication,
  authenticateAffiliate,
  requestAffiliatePasswordReset,
  resetAffiliatePassword,
  getPublicAffiliatePreview,
  recordAffiliateAttribution,
  creditAffiliateCommissionIfEligible,
  requestWithdrawal,
  getAffiliateDashboard
};
