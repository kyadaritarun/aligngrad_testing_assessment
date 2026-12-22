const crypto = require('crypto');
const { prisma } = require('../../infrastructure/database');
const redisStore = require('../../infrastructure/redis');
const { sendVerificationPinEmail } = require('../../infrastructure/email');
const { signAffiliateEmailToken } = require('./affiliate.middleware');

const OTP_TTL_MS = 10 * 60 * 1000; // 10 minutes
const RESEND_COOLDOWN_MS = 60 * 1000; // 60 seconds between sends
const MAX_ATTEMPTS = 5;

// In-memory store when Redis is absent (single-process dev / unit tests)
const memoryOtps = new Map();

function otpKey(email) {
  return `aff-otp:${String(email).toLowerCase().trim()}`;
}

function hashOtp(email, pin) {
  return crypto.createHash('sha256').update(`${email}:${pin}`).digest('hex');
}

async function readChallenge(email) {
  const key = otpKey(email);
  const redis = redisStore.getRedis();
  if (redis) {
    try {
      const raw = await redis.get(key);
      if (raw) return JSON.parse(raw);
    } catch (err) {
      redisStore.reportFallback('affiliate email otp read', err);
    }
  }
  const rec = memoryOtps.get(key);
  if (!rec) return null;
  if (Date.now() > rec.expiresAt) {
    memoryOtps.delete(key);
    return null;
  }
  return rec;
}

async function writeChallenge(email, record) {
  const key = otpKey(email);
  const redis = redisStore.getRedis();
  if (redis) {
    try {
      await redis.set(key, JSON.stringify(record), 'PX', OTP_TTL_MS);
      return;
    } catch (err) {
      redisStore.reportFallback('affiliate email otp write', err);
    }
  }
  memoryOtps.set(key, record);
}

async function deleteChallenge(email) {
  const key = otpKey(email);
  memoryOtps.delete(key);
  const redis = redisStore.getRedis();
  if (redis) {
    try {
      await redis.del(key);
    } catch (err) {
      redisStore.reportFallback('affiliate email otp delete', err);
    }
  }
}

async function sendAffiliateEmailOtp({ email, name }, { sendPinEmail = sendVerificationPinEmail } = {}) {
  const cleanEmail = String(email || '').toLowerCase().trim();

  const existing = await prisma.affiliate.findUnique({ where: { email: cleanEmail } });
  if (existing && existing.status !== 'REJECTED') {
    const err = new Error(
      existing.status === 'APPROVED'
        ? 'An approved affiliate account already exists for this email. Please sign in instead.'
        : existing.status === 'SUSPENDED'
          ? 'This affiliate account has been suspended. Please contact support.'
          : 'An affiliate application for this email is already under review. Sign in to check status.'
    );
    err.statusCode = 409;
    throw err;
  }

  const prev = await readChallenge(cleanEmail);
  const now = Date.now();
  if (prev && prev.lastSentAt && now - prev.lastSentAt < RESEND_COOLDOWN_MS) {
    const waitSec = Math.max(1, Math.ceil((RESEND_COOLDOWN_MS - (now - prev.lastSentAt)) / 1000));
    const err = new Error(`Please wait ${waitSec}s before requesting another OTP.`);
    err.statusCode = 429;
    err.retryAfter = waitSec;
    throw err;
  }

  const pin = String(crypto.randomInt(100000, 1000000));
  const record = {
    otpHash: hashOtp(cleanEmail, pin),
    attempts: 0,
    lastSentAt: now,
    expiresAt: now + OTP_TTL_MS
  };

  await writeChallenge(cleanEmail, record);

  try {
    await sendPinEmail({
      to: cleanEmail,
      name: String(name || '').trim() || 'Partner',
      pin,
      role: 'AFFILIATE',
      expireMinutes: 10
    });
  } catch (mailErr) {
    await deleteChallenge(cleanEmail);
    const err = new Error('Could not send OTP to this email right now. Please try again shortly.');
    err.statusCode = 500;
    err.expose = true;
    throw err;
  }

  return {
    success: true,
    message: `6-digit verification code sent to ${cleanEmail}.`,
    expiresInMinutes: 10,
    cooldownSeconds: 60
  };
}

async function verifyAffiliateEmailOtp({ email, otp }) {
  const cleanEmail = String(email || '').toLowerCase().trim();
  const cleanOtp = String(otp || '').trim();
  const record = await readChallenge(cleanEmail);

  if (!record || Date.now() > record.expiresAt) {
    const err = new Error('Verification code expired or not requested. Click Send OTP to get a new code.');
    err.statusCode = 400;
    throw err;
  }

  const expectedBuf = Buffer.from(record.otpHash, 'hex');
  const incomingBuf = Buffer.from(hashOtp(cleanEmail, cleanOtp), 'hex');
  const matches = expectedBuf.length === incomingBuf.length && crypto.timingSafeEqual(expectedBuf, incomingBuf);

  if (!matches) {
    const nextAttempts = (record.attempts || 0) + 1;
    if (nextAttempts >= MAX_ATTEMPTS) {
      await deleteChallenge(cleanEmail);
      const err = new Error('Too many wrong OTP attempts. Please request a new verification code.');
      err.statusCode = 429;
      throw err;
    }
    await writeChallenge(cleanEmail, { ...record, attempts: nextAttempts });
    const left = MAX_ATTEMPTS - nextAttempts;
    const err = new Error(`Incorrect OTP code. ${left} attempt${left === 1 ? '' : 's'} remaining.`);
    err.statusCode = 400;
    throw err;
  }

  await deleteChallenge(cleanEmail);
  return {
    success: true,
    message: 'Email address verified.',
    emailVerificationToken: signAffiliateEmailToken(cleanEmail)
  };
}

module.exports = {
  sendAffiliateEmailOtp,
  verifyAffiliateEmailOtp
};
