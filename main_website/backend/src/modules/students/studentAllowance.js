// How many job applications and gig pitches a student may send, configured on Package rows
// in admin_ws (STUDENT_FREE + active paid Student Pro packages). Mirrors profileAllowance.js:
// active paid grants add on top of the free tier, and any unlimited (null) part makes the
// allowance unlimited. Counts since the last paid plan expired (or from the start if none did).
const { FREE_STUDENT, getPackage, grantsOf } = require('../payments/plans');

const total = (parts) => (parts.some((part) => part === null || part === undefined) ? null : parts.reduce((sum, part) => sum + part, 0));

function countingSince(paid, now) {
  const ends = paid
    .filter((order) => order.validUntil && new Date(order.validUntil) <= now)
    .map((order) => new Date(order.validUntil).getTime());
  return ends.length > 0 ? new Date(Math.max(...ends)) : null;
}

/**
 * { jobApply: { limit, used }, gigApply: { limit, used } }; limit null = unlimited.
 */
async function studentAllowance(prisma, userId, profileId, now = new Date()) {
  const candidateIds = [...new Set([userId, profileId].filter(Boolean))];
  const [free, paid] = await Promise.all([
    getPackage(FREE_STUDENT),
    prisma.paymentTransaction.findMany({ where: { userId, status: 'PAID' } })
  ]);

  const running = paid.filter((order) => !order.validUntil || new Date(order.validUntil) > now);
  const since = countingSince(paid, now);
  const dateFilter = since ? { createdAt: { gte: since } } : {};

  const [jobsUsed, gigsUsed] = await Promise.all([
    profileId
      ? prisma.application.count({ where: { studentId: profileId, ...dateFilter } })
      : 0,
    candidateIds.length > 0
      ? prisma.gigApplicant.count({ where: { candidateId: { in: candidateIds }, ...dateFilter } })
      : 0
  ]);

  const grants = await Promise.all(
    running.map(async (order) => order.grants || grantsOf(await getPackage(order.planType)))
  );

  return {
    jobApply: {
      limit: total([free?.jobApplyLimit ?? null, ...grants.map((g) => g.jobApplyLimit)]),
      used: jobsUsed
    },
    gigApply: {
      limit: total([free?.gigApplyLimit ?? null, ...grants.map((g) => g.gigApplyLimit)]),
      used: gigsUsed
    }
  };
}

async function checkJobApplyAllowance(prisma, userId, profileId) {
  const { jobApply } = await studentAllowance(prisma, userId, profileId);
  if (jobApply.limit !== null && jobApply.used >= jobApply.limit) {
    return { ok: false, code: 'JOB_APPLY_LIMIT', ...jobApply };
  }
  return { ok: true, ...jobApply };
}

async function checkGigPitchAllowance(prisma, userId, profileId) {
  const { gigApply } = await studentAllowance(prisma, userId, profileId);
  if (gigApply.limit !== null && gigApply.used >= gigApply.limit) {
    return { ok: false, code: 'GIG_APPLY_LIMIT', ...gigApply };
  }
  return { ok: true, ...gigApply };
}

module.exports = { studentAllowance, checkJobApplyAllowance, checkGigPitchAllowance };
