const env = require('../../config/env');
const { prisma } = require('../../infrastructure/database');

const REFERRAL_CODE_REGEX = /^[a-z0-9._-]{2,60}$/;

/** Normalize an incoming ?ref= value or return null if invalid. */
function normalizeReferralCode(rawCode) {
  if (!rawCode || typeof rawCode !== 'string') return null;
  const cleaned = rawCode.trim().replace(/^@+/, '').toLowerCase();
  return REFERRAL_CODE_REGEX.test(cleaned) ? cleaned : null;
}

/** Resolve an eligible STUDENT referrer for a referral code (case-insensitive username). */
async function findEligibleReferrer(db, rawCode) {
  const code = normalizeReferralCode(rawCode);
  if (!code) return null;

  const profile = await db.profile.findFirst({
    where: { username: { equals: code, mode: 'insensitive' } }
  });
  if (!profile) return null;

  const user = await db.user.findUnique({ where: { id: profile.userId } });
  if (!user || user.role !== 'STUDENT' || user.emailVerified === false) {
    return null;
  }

  return { referrerUser: user, referrerProfile: profile, normalizedCode: code };
}

/**
 * Atomically award referrer & referee wallet bonuses inside the caller's Prisma transaction
 * when a new STUDENT completes account verification (OTP verifyPin or first-time Google OAuth).
 */
async function creditReferralIfEligible(tx, { newUserId, newUserEmail, newUserRole, referralCode }) {
  if (newUserRole !== 'STUDENT') {
    return { credited: false, reason: 'not_student' };
  }

  const normalizedCode = normalizeReferralCode(referralCode);
  if (!normalizedCode) {
    return { credited: false, reason: 'no_code' };
  }

  const existingReferral = await tx.referral.findUnique({
    where: { referredUserId: newUserId }
  });
  if (existingReferral) {
    return { credited: false, reason: 'already_referred' };
  }

  const resolved = await findEligibleReferrer(tx, normalizedCode);
  if (!resolved) {
    return { credited: false, reason: 'referrer_not_found' };
  }

  const { referrerUser, referrerProfile } = resolved;
  const cleanNewEmail = String(newUserEmail || '').toLowerCase().trim();
  if (referrerUser.id === newUserId || (cleanNewEmail && referrerUser.email === cleanNewEmail)) {
    return { credited: false, reason: 'self_referral' };
  }

  const referrerRewardPaise = env.REFERRAL_REFERRER_REWARD_PAISE;
  const refereeRewardPaise = env.REFERRAL_REFEREE_REWARD_PAISE;
  const now = new Date();

  const [referredProfile, referral] = await Promise.all([
    tx.profile.findUnique({ where: { userId: newUserId } }),
    tx.referral.create({
      data: {
        referrerUserId: referrerUser.id,
        referredUserId: newUserId,
        referralCode: (referrerProfile.username || normalizedCode).toLowerCase(),
        referrerRewardPaise,
        refereeRewardPaise,
        status: 'CREDITED',
        creditedAt: now
      }
    })
  ]);

  const referredDisplay = referredProfile?.name || cleanNewEmail || 'a friend';
  const referrerDisplay = referrerProfile.username
    ? `@${referrerProfile.username}`
    : (referrerProfile.name || 'a friend');

  if (referrerRewardPaise > 0) {
    const updatedReferrer = await tx.user.update({
      where: { id: referrerUser.id },
      data: { walletBalance: { increment: referrerRewardPaise } }
    });
    await tx.walletTransaction.create({
      data: {
        userId: referrerUser.id,
        direction: 'CREDIT',
        type: 'REFERRAL_BONUS',
        amountPaise: referrerRewardPaise,
        balanceAfterPaise: updatedReferrer.walletBalance ?? referrerRewardPaise,
        referenceType: 'REFERRAL',
        referenceId: referral.id,
        description: `Referral bonus for inviting ${referredDisplay}`
      }
    });
  }

  if (refereeRewardPaise > 0) {
    const updatedReferred = await tx.user.update({
      where: { id: newUserId },
      data: { walletBalance: { increment: refereeRewardPaise } }
    });
    await tx.walletTransaction.create({
      data: {
        userId: newUserId,
        direction: 'CREDIT',
        type: 'WELCOME_BONUS',
        amountPaise: refereeRewardPaise,
        balanceAfterPaise: updatedReferred.walletBalance ?? refereeRewardPaise,
        referenceType: 'REFERRAL',
        referenceId: referral.id,
        description: `Welcome referral bonus from ${referrerDisplay}`
      }
    });
  }

  return {
    credited: true,
    referralId: referral.id,
    referrerUserId: referrerUser.id,
    referrerRewardPaise,
    refereeRewardPaise
  };
}

/**
 * Atomically debit a user's wallet inside an active Prisma transaction and append
 * a WALLET ledger entry. Conditional `gte` guard prevents negative balances under concurrency.
 */
async function recordWalletPlanDebit(tx, { userId, amountPaise, orderId, planLabel }) {
  const debit = Number(amountPaise) || 0;
  if (debit <= 0) return { debited: false, walletBalance: null };

  const claimed = await tx.user.updateMany({
    where: { id: userId, walletBalance: { gte: debit } },
    data: { walletBalance: { decrement: debit } }
  });
  if (claimed.count !== 1) {
    const err = new Error('Your wallet balance changed and can no longer cover this discount. Please retry checkout.');
    err.statusCode = 409;
    err.code = 'WALLET_INSUFFICIENT';
    throw err;
  }

  const updatedUser = await tx.user.findUnique({ where: { id: userId } });
  const balanceAfterPaise = Math.max(0, updatedUser?.walletBalance ?? 0);

  await tx.walletTransaction.create({
    data: {
      userId,
      direction: 'DEBIT',
      type: 'PLAN_PURCHASE',
      amountPaise: debit,
      balanceAfterPaise,
      referenceType: 'PAYMENT',
      referenceId: orderId,
      description: `Applied wallet balance to ${planLabel || 'Student Pro'}`
    }
  });

  return { debited: true, walletBalance: balanceAfterPaise };
}

/** Public preview for /candidate/signup?ref=<code> so the signup card can greet the invitee. */
async function getReferralPreview(rawCode) {
  const resolved = await findEligibleReferrer(prisma, rawCode);
  if (!resolved) {
    return { valid: false };
  }
  const { referrerProfile, normalizedCode } = resolved;
  return {
    valid: true,
    referralCode: referrerProfile.username || normalizedCode,
    referrerName: referrerProfile.name || referrerProfile.username || 'An AlignGrad member',
    referrerUsername: referrerProfile.username || normalizedCode,
    refereeRewardInr: env.REFERRAL_REFEREE_REWARD_INR,
    referrerRewardInr: env.REFERRAL_REFERRER_REWARD_INR
  };
}

/** Full wallet balance, .env reward config, referred friends, and ledger for the signed-in student. */
async function getStudentReferralDashboard(userId) {
  const [user, profile, referrals, receivedReferral, transactions] = await Promise.all([
    prisma.user.findUnique({ where: { id: userId } }),
    prisma.profile.findUnique({ where: { userId } }),
    prisma.referral.findMany({
      where: { referrerUserId: userId },
      orderBy: { createdAt: 'desc' }
    }),
    prisma.referral.findUnique({ where: { referredUserId: userId } }),
    prisma.walletTransaction.findMany({
      where: { userId },
      orderBy: { createdAt: 'desc' },
      take: 50
    })
  ]);

  const friendIds = referrals.map((row) => row.referredUserId);
  const referrerLookupIds = receivedReferral ? [receivedReferral.referrerUserId] : [];
  const allLookupIds = [...new Set([...friendIds, ...referrerLookupIds])];

  const [lookupUsers, lookupProfiles] = allLookupIds.length
    ? await Promise.all([
        prisma.user.findMany({ where: { id: { in: allLookupIds } } }),
        prisma.profile.findMany({ where: { userId: { in: allLookupIds } } })
      ])
    : [[], []];

  const userById = new Map(lookupUsers.map((u) => [u.id, u]));
  const profileByUserId = new Map(lookupProfiles.map((p) => [p.userId, p]));

  const walletBalancePaise = Math.max(0, user?.walletBalance ?? 0);
  const totalEarnedPaise = transactions
    .filter((tx) => tx.direction === 'CREDIT')
    .reduce((sum, tx) => sum + (tx.amountPaise || 0), 0);
  const totalSpentPaise = transactions
    .filter((tx) => tx.direction === 'DEBIT')
    .reduce((sum, tx) => sum + (tx.amountPaise || 0), 0);

  const inviterProfile = receivedReferral ? profileByUserId.get(receivedReferral.referrerUserId) : null;

  return {
    walletBalancePaise,
    walletBalanceInr: Math.round(walletBalancePaise / 100),
    totalEarnedPaise,
    totalEarnedInr: Math.round(totalEarnedPaise / 100),
    totalSpentPaise,
    totalSpentInr: Math.round(totalSpentPaise / 100),
    username: profile?.username || null,
    rewardConfig: {
      referrerRewardInr: env.REFERRAL_REFERRER_REWARD_INR,
      refereeRewardInr: env.REFERRAL_REFEREE_REWARD_INR,
      referrerRewardPaise: env.REFERRAL_REFERRER_REWARD_PAISE,
      refereeRewardPaise: env.REFERRAL_REFEREE_REWARD_PAISE
    },
    referredBy: receivedReferral
      ? {
          code: receivedReferral.referralCode,
          name: inviterProfile?.name || `@${receivedReferral.referralCode}`,
          username: inviterProfile?.username || receivedReferral.referralCode,
          rewardPaise: receivedReferral.refereeRewardPaise,
          rewardInr: Math.round((receivedReferral.refereeRewardPaise || 0) / 100),
          creditedAt: receivedReferral.creditedAt || receivedReferral.createdAt
        }
      : null,
    referrals: referrals.map((row) => {
      const friendUser = userById.get(row.referredUserId);
      const friendProfile = profileByUserId.get(row.referredUserId);
      return {
        id: row.id,
        name: friendProfile?.name || 'AlignGrad Student',
        username: friendProfile?.username || null,
        regNo: friendUser?.regNo || null,
        status: row.status,
        rewardPaise: row.referrerRewardPaise,
        rewardInr: Math.round((row.referrerRewardPaise || 0) / 100),
        joinedAt: row.createdAt,
        creditedAt: row.creditedAt
      };
    }),
    transactions: transactions.map((tx) => ({
      id: tx.id,
      direction: tx.direction,
      type: tx.type,
      amountPaise: tx.amountPaise,
      amountInr: Math.round((tx.amountPaise || 0) / 100),
      balanceAfterPaise: tx.balanceAfterPaise,
      balanceAfterInr: Math.round((tx.balanceAfterPaise || 0) / 100),
      description: tx.description,
      createdAt: tx.createdAt
    }))
  };
}

module.exports = {
  normalizeReferralCode,
  findEligibleReferrer,
  creditReferralIfEligible,
  recordWalletPlanDebit,
  getReferralPreview,
  getStudentReferralDashboard
};
