// Packages students and recruiters can buy (sheet case 18). They live in the Package table and
// admins edit them in admin_ws; this module is the main backend's only reader. Cached for 5 s,
// so an admin's change shows almost immediately. Amounts are in paise; null allowances mean
// unlimited. RECRUITER_FREE is not for sale: it is what every recruiter gets without paying.
// Admins add as many plans per role as they like; durationMonths says how long one lasts
// (null = for life / no end).
const { prisma } = require('../../infrastructure/database');
const { cached } = require('../../shared/cache/ttlCache');

const PACKAGES_TTL_MS = 5 * 1000;
const FREE_RECRUITER = 'RECRUITER_FREE';
const FREE_STUDENT = 'STUDENT_FREE';

const listPackages = () => cached('packages:all', PACKAGES_TTL_MS, () => prisma.package.findMany({ orderBy: { createdAt: 'asc' } }));

/** One package by code (any state), or null. */
async function getPackage(code) {
  return (await listPackages()).find((pkg) => pkg.code === code) || null;
}

/** What buying `pkg` grants, copied onto the order so later edits don't change it. */
const grantsOf = (pkg) => ({
  premium: Boolean(pkg?.premium),
  jobCredits: pkg?.jobCredits ?? null,
  profileViews: pkg?.profileViews ?? null,
  profileDownloads: pkg?.profileDownloads ?? null,
  jobApplyLimit: pkg?.jobApplyLimit ?? null,
  gigApplyLimit: pkg?.gigApplyLimit ?? null,
  durationMonths: pkg?.durationMonths ?? null
});

/** A package as the client sees it. */
const toOffer = (pkg) => ({
  planType: pkg.code,
  amount: pkg.amount,
  currency: pkg.currency,
  label: pkg.label,
  jobCredits: pkg.jobCredits ?? null,
  profileViews: pkg.profileViews ?? null,
  profileDownloads: pkg.profileDownloads ?? null,
  jobApplyLimit: pkg.jobApplyLimit ?? null,
  gigApplyLimit: pkg.gigApplyLimit ?? null,
  walletLimitPaise: pkg.walletLimitPaise ?? null,
  durationMonths: pkg.durationMonths ?? null
});

/** The packages a user with `role` can buy now, cheapest first. */
async function offersForRole(role) {
  return (await listPackages())
    .filter((pkg) => pkg.role === role && pkg.purchasable && pkg.active)
    .sort((a, b) => a.amount - b.amount)
    .map(toOffer);
}

/**
 * The package a quick checkout offers (e.g. "out of job credits" on Post a job): for recruiters
 * the cheapest one with job credits, for students the cheapest one. Null when none is for sale.
 */
async function offerForRole(role) {
  const offers = await offersForRole(role);
  return (role === 'RECRUITER' ? offers.find((offer) => offer.jobCredits > 0) : offers[0]) || null;
}

/** `date` plus `months` calendar months (31 Jan + 1 month = 3 Mar, as Date does). */
function addMonths(date, months) {
  const next = new Date(date);
  next.setMonth(next.getMonth() + months);
  return next;
}

/**
 * Whether a user's Student Pro is on now: plan PREMIUM and no end date (for life) or an end date
 * still ahead. { premium, expiresAt } — expiresAt null means for life (or not premium).
 */
function premiumState(user, now = new Date()) {
  if (user?.plan !== 'PREMIUM') return { premium: false, expiresAt: null };
  if (!user.planExpiresAt) return { premium: true, expiresAt: null };
  const expiresAt = new Date(user.planExpiresAt);
  return expiresAt > now ? { premium: true, expiresAt } : { premium: false, expiresAt: null };
}

/**
 * The user's plan fields after buying a premium plan lasting `durationMonths` (null = for life):
 * time is added to any time left; a lifetime plan stays for life.
 */
function premiumAfterPurchase(user, durationMonths, now = new Date()) {
  const current = premiumState(user, now);
  if (current.premium && !current.expiresAt) return { plan: 'PREMIUM', planExpiresAt: null }; // already for life
  if (!durationMonths) return { plan: 'PREMIUM', planExpiresAt: null };
  return { plan: 'PREMIUM', planExpiresAt: addMonths(current.premium ? current.expiresAt : now, durationMonths) };
}

/** A user's paid plans that still count now: [{ planType, label, paidAt, validUntil }], newest first. */
async function activePlansForUser(db, userId, now = new Date()) {
  const [orders, packages] = await Promise.all([
    db.paymentTransaction.findMany({ where: { userId, status: 'PAID' }, orderBy: { createdAt: 'desc' } }),
    listPackages()
  ]);
  return orders
    .filter((order) => !order.validUntil || new Date(order.validUntil) > now)
    .map((order) => ({
      planType: order.planType,
      label: packages.find((pkg) => pkg.code === order.planType)?.label || order.planType,
      paidAt: order.paidAt || order.updatedAt,
      validUntil: order.validUntil || null
    }));
}

/** Human-readable active paid plan label (e.g. "STUDENT_PREMIUM"), falling back cleanly when legacy-granted. */
async function activePlanLabelForUser(db, userId, now = new Date(), fallback = 'Student Pro') {
  const plans = await activePlansForUser(db, userId, now);
  const uniqueLabels = [...new Set(plans.map((p) => p.label).filter(Boolean))];
  return uniqueLabels.length > 0 ? uniqueLabels.join(' + ') : fallback;
}

/** "₹2,500" for an amount in paise. */
function formatInr(paise) {
  return `₹${(paise / 100).toLocaleString('en-IN', { maximumFractionDigits: 2 })}`;
}

module.exports = {
  FREE_RECRUITER, FREE_STUDENT, listPackages, getPackage, grantsOf, toOffer, offersForRole, offerForRole, formatInr,
  addMonths, premiumState, premiumAfterPurchase, activePlansForUser, activePlanLabelForUser
};
