const crypto = require('crypto');
const env = require('../../config/env');
const { prisma } = require('../../infrastructure/database');
const { normalizeAffiliateCode } = require('../affiliates/affiliate.validator');
const { normalizeReferralCode } = require('../referrals/referral.service');

const VISITOR_COOKIE_NAME = 'ag_vid';
const VISITOR_TTL_MS = 30 * 24 * 60 * 60 * 1000; // 30 days
const VISITOR_TTL_SECONDS = 30 * 24 * 60 * 60;

function cookieSecret() {
  return env.COOKIE_SECRET || env.JWT_SECRET || 'aligngrad-dev-cookie-secret';
}

function hashVisitorToken(rawToken) {
  return crypto.createHmac('sha256', cookieSecret()).update(String(rawToken)).digest('hex');
}

function parseCookies(req) {
  const header = req?.headers?.cookie;
  if (!header || typeof header !== 'string') return {};
  const result = {};
  for (const part of header.split(';')) {
    const idx = part.indexOf('=');
    if (idx <= 0) continue;
    const name = part.slice(0, idx).trim();
    const val = part.slice(idx + 1).trim();
    try {
      result[name] = decodeURIComponent(val);
    } catch {
      result[name] = val;
    }
  }
  return result;
}

function extractRawVisitorToken(req) {
  const cookies = parseCookies(req);
  const raw = cookies[VISITOR_COOKIE_NAME];
  if (!raw || !/^[a-f0-9]{32,128}$/i.test(raw)) return null;
  return raw;
}

function resolveCookieOptions(req, { forClear = false } = {}) {
  const forwardedProto = String(req?.headers?.['x-forwarded-proto'] || '').split(',')[0].trim().toLowerCase();
  const isHttps = Boolean(req?.secure || forwardedProto === 'https');
  const base = {
    httpOnly: true,
    path: '/',
    ...(env.COOKIE_DOMAIN ? { domain: env.COOKIE_DOMAIN } : {}),
    ...(env.COOKIE_DOMAIN
      ? { sameSite: 'lax', secure: isHttps }
      : isHttps
        ? { sameSite: 'none', secure: true }
        : { sameSite: 'lax', secure: false })
  };
  return forClear ? base : { ...base, maxAge: VISITOR_TTL_SECONDS * 1000 };
}

/**
 * Reads persisted pre-signup attribution from PostgreSQL using the signed HttpOnly visitor cookie.
 */
async function readVisitorAttribution(req) {
  const rawToken = extractRawVisitorToken(req);
  if (!rawToken) return { affiliateCode: null, referralCode: null, visitorIdHash: null };

  const visitorIdHash = hashVisitorToken(rawToken);
  const row = await prisma.visitorAttribution.findUnique({ where: { visitorIdHash } });
  if (!row) return { affiliateCode: null, referralCode: null, visitorIdHash: null };

  if (row.expiresAt && new Date() > new Date(row.expiresAt)) {
    await prisma.visitorAttribution.deleteMany({ where: { visitorIdHash } }).catch(() => {});
    return { affiliateCode: null, referralCode: null, visitorIdHash: null };
  }

  return {
    affiliateCode: row.affiliateCode || null,
    referralCode: row.referralCode || null,
    visitorIdHash
  };
}

/**
 * Saves/updates ?aff= and/or ?ref= attribution in PostgreSQL and sets the HttpOnly visitor cookie.
 */
async function trackVisitorAttribution(req, res, { affiliateCode, referralCode } = {}) {
  const cleanAff = normalizeAffiliateCode(affiliateCode);
  const cleanRef = normalizeReferralCode(referralCode);

  const existingToken = extractRawVisitorToken(req);
  const rawToken = existingToken || crypto.randomBytes(32).toString('hex');
  const visitorIdHash = hashVisitorToken(rawToken);
  const expiresAt = new Date(Date.now() + VISITOR_TTL_MS);

  const existingRow = existingToken
    ? await prisma.visitorAttribution.findUnique({ where: { visitorIdHash } })
    : null;

  if (!cleanAff && !cleanRef) {
    if (existingRow && existingRow.expiresAt && new Date() <= new Date(existingRow.expiresAt)) {
      return {
        affiliateCode: existingRow.affiliateCode || null,
        referralCode: existingRow.referralCode || null
      };
    }
    return { affiliateCode: null, referralCode: null };
  }

  const nextAff = cleanAff || existingRow?.affiliateCode || null;
  const nextRef = cleanRef || existingRow?.referralCode || null;

  const saved = await prisma.visitorAttribution.upsert({
    where: { visitorIdHash },
    create: {
      visitorIdHash,
      affiliateCode: nextAff,
      referralCode: nextRef,
      expiresAt
    },
    update: {
      affiliateCode: nextAff,
      referralCode: nextRef,
      expiresAt
    }
  });

  if (typeof res?.cookie === 'function') {
    res.cookie(VISITOR_COOKIE_NAME, rawToken, resolveCookieOptions(req));
  }

  return {
    affiliateCode: saved.affiliateCode || null,
    referralCode: saved.referralCode || null
  };
}

/**
 * Deletes the VisitorAttribution record from PostgreSQL and clears the HttpOnly cookie.
 */
async function clearVisitorAttribution(req, res) {
  const rawToken = extractRawVisitorToken(req);
  if (rawToken) {
    const visitorIdHash = hashVisitorToken(rawToken);
    await prisma.visitorAttribution.deleteMany({ where: { visitorIdHash } }).catch(() => {});
  }
  if (typeof res?.clearCookie === 'function') {
    res.clearCookie(VISITOR_COOKIE_NAME, resolveCookieOptions(req, { forClear: true }));
  }
  return { cleared: true };
}

module.exports = {
  VISITOR_COOKIE_NAME,
  parseCookies,
  resolveCookieOptions,
  readVisitorAttribution,
  trackVisitorAttribution,
  clearVisitorAttribution
};
