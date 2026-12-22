const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const { prisma } = require('../../infrastructure/database');
const { recordFailedAttempt, resetFailedAttempts, lockSignupCode } = require('../../middleware/rateLimiter');
const env = require('../../config/env');
const { passwordResetService, emailVerificationService } = require('./services');
const { normalizeReferralCode, creditReferralIfEligible } = require('../referrals/referral.service');
const { normalizeAffiliateCode } = require('../affiliates/affiliate.validator');
const { recordAffiliateAttribution } = require('../affiliates/affiliate.service');
const { readVisitorAttribution, clearVisitorAttribution } = require('../attribution/visitorAttribution.service');
const { buildMentorProfileData, initialVerificationStatus } = require('../mentors/mentor.service');
const { sendError } = require('../../shared/http/sendError');
const { googleTokenProblem } = require('./googleToken');

const ROLE_LABELS = { STUDENT: 'Candidate', RECRUITER: 'Recruiter', MENTOR: 'Mentor' };
const ROLE_REG_DEFAULTS = { STUDENT: 'CAN001', RECRUITER: 'REC001', MENTOR: 'MEN001' };

exports.signup = async (req, res) => {
  const { email, password, role, name, referralCode, affiliateCode, mentorProfile } = req.body;
  if (!email || !password || !role || !name) {
    return res.status(400).json({ error: 'Please provide all required fields: name, email, password, and role' });
  }

  try {
    const cookieAttr = (!referralCode || !affiliateCode) ? await readVisitorAttribution(req) : {};
    const result = await emailVerificationService.initiateVerification({
      email,
      password,
      role,
      name,
      referralCode: referralCode || cookieAttr.referralCode,
      affiliateCode: affiliateCode || cookieAttr.affiliateCode,
      mentorProfile
    });

    res.status(200).json({
      success: true,
      message: result.message,
      email: result.email,
      role: result.role,
      needsVerification: true
    });
  } catch (err) {
    console.error('[AuthController] signup error:', err.message);
    sendError(res, err, err.statusCode || 500, 'Server error during registration');
  }
};

exports.verifyPin = async (req, res) => {
  const { email, pin, role } = req.body;
  try {
    const result = await emailVerificationService.verifyPin({ email, pin, role });
    await clearVisitorAttribution(req, res);
    res.status(200).json(result);
  } catch (err) {
    if (err.lockSignup) lockSignupCode(email);
    if (err.statusCode === 429 && err.retryAfter) {
      res.setHeader('Retry-After', err.retryAfter);
    }
    console.error('[AuthController] verifyPin error:', err.message);
    sendError(res, err, err.statusCode || 500, 'Server error during verification');
  }
};

exports.resendPin = async (req, res) => {
  const { email, role } = req.body;
  try {
    const result = await emailVerificationService.resendPin({ email, role });
    res.status(200).json(result);
  } catch (err) {
    if (err.statusCode === 429 && err.retryAfter) {
      res.setHeader('Retry-After', err.retryAfter);
    }
    console.error('[AuthController] resendPin error:', err.message);
    sendError(res, err, err.statusCode || 500, 'Server error requesting verification code');
  }
};

exports.login = async (req, res) => {
  const { email, password, role } = req.body;
  if (!email || !password) {
    return res.status(400).json({ error: 'Please provide email and password' });
  }

  const normalizedEmail = String(email).toLowerCase().trim();
  const ip = req.ip || req.headers['x-forwarded-for'] || req.socket.remoteAddress;

  try {
    const user = await prisma.user.findUnique({ where: { email: normalizedEmail } });
    if (!user) {
      recordFailedAttempt(normalizedEmail, ip);
      return res.status(400).json({ error: 'Invalid credentials. Please check your email and password.' });
    }

    // Role check if user attempts to log into wrong portal
    if (role && user.role !== role.toUpperCase()) {
      recordFailedAttempt(normalizedEmail, ip);
      const registeredAs = ROLE_LABELS[user.role] || 'User';
      return res.status(403).json({ 
        error: `Access denied. This account is registered as a ${registeredAs}. Please sign in through the ${registeredAs} portal.`,
        expectedPortal: registeredAs
      });
    }

    if (user.emailVerified === false) {
      recordFailedAttempt(normalizedEmail, ip);
      return res.status(403).json({
        error: 'Your email address is not verified yet. Please enter the verification code sent to your email or request a new code.',
        needsVerification: true,
        email: user.email,
        role: user.role
      });
    }

    const isMatch = await bcrypt.compare(password, user.password);
    if (!isMatch) {
      recordFailedAttempt(normalizedEmail, ip);
      return res.status(400).json({ error: 'Invalid credentials. Please check your email and password.' });
    }

    let name = '';
    if (user.role === 'STUDENT') {
      const profile = await prisma.profile.findUnique({ where: { userId: user.id } });
      name = profile ? profile.name : 'Student';
    } else if (user.role === 'MENTOR') {
      const mentor = await prisma.mentorProfile.findUnique({ where: { userId: user.id } });
      name = mentor ? mentor.name : 'Mentor';
    } else {
      const company = await prisma.company.findUnique({ where: { userId: user.id } });
      name = company ? company.name : 'Recruiter';
    }

    // Success - reset locks
    resetFailedAttempts(normalizedEmail, ip);

    const token = jwt.sign(
      { id: user.id, email: user.email, role: user.role },
      env.JWT_SECRET,
      { expiresIn: '24h' }
    );

    await clearVisitorAttribution(req, res);

    res.json({
      token,
      user: {
        id: user.id,
        email: user.email,
        role: user.role,
        name,
        regNo: user.regNo || ROLE_REG_DEFAULTS[user.role] || 'CAN001'
      }
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Server error during login' });
  }
};

exports.googleAuth = async (req, res) => {
  const { credential, role } = req.body;
  if (!credential) {
    return res.status(400).json({ error: 'Google OAuth credential is required' });
  }

  const requestedRole = (role || 'STUDENT').toUpperCase();
  if (!['STUDENT', 'RECRUITER', 'MENTOR'].includes(requestedRole)) {
    return res.status(400).json({ error: 'Choose a valid account type.' });
  }
  if (!env.GOOGLE_CLIENT_ID) {
    return res.status(503).json({ error: 'Google sign-in is not configured on the server. Please use email sign-up.' });
  }

  try {
    // Verify Google ID token via Google's tokeninfo API, then check it was issued for this app (ISSUES A1).
    let googleUser;
    try {
      const gRes = await fetch(`https://oauth2.googleapis.com/tokeninfo?id_token=${encodeURIComponent(credential)}`);
      if (!gRes.ok) {
        throw new Error('Failed to verify Google token');
      }
      googleUser = await gRes.json();
    } catch (gErr) {
      console.error('Google token verification error:', gErr);
      return res.status(400).json({ error: 'Google Sign-In verification failed. Please try again or use email registration.' });
    }
    const problem = googleTokenProblem(googleUser, env.GOOGLE_CLIENT_ID);
    if (problem) {
      return res.status(401).json({ error: problem });
    }

    const { email, name, picture, sub } = googleUser;
    if (!email) {
      return res.status(400).json({ error: 'Your Google account did not provide an email address' });
    }

    const normalizedEmail = String(email).toLowerCase().trim();
    const incomingRef = requestedRole === 'STUDENT' ? normalizeReferralCode(req.body.referralCode) : null;
    const incomingAff = normalizeAffiliateCode(req.body.affiliateCode);
    const cookieAttr = (!incomingRef || !incomingAff) ? await readVisitorAttribution(req) : {};
    const cleanIncomingRef = incomingRef || (requestedRole === 'STUDENT' ? normalizeReferralCode(cookieAttr.referralCode) : null);
    const cleanIncomingAff = incomingAff || normalizeAffiliateCode(cookieAttr.affiliateCode);
    let user = await prisma.user.findUnique({ where: { email: normalizedEmail } });
    let isNewUser = false;

    if (!user) {
      // Create new user + profile/company + any eligible referral bonus atomically
      isNewUser = true;
      const count = await prisma.user.count({
        where: { role: requestedRole }
      });
      const prefix = requestedRole === 'STUDENT' ? 'CAN' : requestedRole === 'MENTOR' ? 'MEN' : 'REC';
      const regNo = `${prefix}${String(count + 1).padStart(3, '0')}`;

      // Hashed dummy password for OAuth user
      const hashedPassword = await bcrypt.hash(`oauth_google_${sub}_${Date.now()}`, 10);

      user = await prisma.$transaction(async (tx) => {
        const created = await tx.user.create({
          data: {
            email: normalizedEmail,
            password: hashedPassword,
            role: requestedRole,
            regNo,
            emailVerified: true
          }
        });

        if (created.role === 'STUDENT') {
          await tx.profile.create({
            data: {
              userId: created.id,
              name: name || 'Candidate',
              email: normalizedEmail,
              profilePic: picture || '',
              skills: []
            }
          });
          if (cleanIncomingRef) {
            await creditReferralIfEligible(tx, {
              newUserId: created.id,
              newUserEmail: normalizedEmail,
              newUserRole: created.role,
              referralCode: cleanIncomingRef
            });
          }
        } else if (created.role === 'MENTOR') {
          await tx.mentorProfile.create({
            data: {
              userId: created.id,
              ...buildMentorProfileData({ avatarUrl: picture || '' }, name || 'Mentor'),
              verificationStatus: initialVerificationStatus()
            }
          });
        } else {
          await tx.company.create({
            data: {
              userId: created.id,
              name: name || 'Recruiter Company',
              verified: false
            }
          });
        }
        if (cleanIncomingAff) {
          await recordAffiliateAttribution(tx, {
            newUserId: created.id,
            newUserEmail: normalizedEmail,
            newUserRole: created.role,
            affiliateCode: cleanIncomingAff
          });
        }
        return created;
      });
    }

    // Role check if existing user attempts to log into the wrong portal
    if (!isNewUser && role && user.role !== role.toUpperCase()) {
      const registeredAs = ROLE_LABELS[user.role] || 'User';
      return res.status(403).json({ 
        error: `Your Google account (${normalizedEmail}) is registered as a ${registeredAs}. Please sign in through the ${registeredAs} portal.`,
        expectedPortal: registeredAs
      });
    }

    if (!isNewUser && user.emailVerified === false) {
      const effectiveRef = user.role === 'STUDENT'
        ? (user.pendingReferralCode || cleanIncomingRef)
        : null;
      const effectiveAff = user.pendingAffiliateCode || cleanIncomingAff;
      const displayName = user.pendingName || name || (user.role === 'STUDENT' ? 'Candidate' : 'Recruiter Company');

      user = await prisma.$transaction(async (tx) => {
        const verified = await tx.user.update({
          where: { id: user.id },
          data: {
            emailVerified: true,
            verificationPinHash: null,
            verificationPinExpiry: null,
            verificationAttempts: 0,
            verificationResends: 0,
            pendingName: null,
            pendingReferralCode: null,
            pendingAffiliateCode: null
          }
        });

        if (verified.role === 'STUDENT') {
          const existingProfile = await tx.profile.findUnique({ where: { userId: verified.id } });
          if (!existingProfile) {
            await tx.profile.create({
              data: {
                userId: verified.id,
                name: displayName,
                email: normalizedEmail,
                profilePic: picture || '',
                skills: []
              }
            });
          }
          if (effectiveRef) {
            await creditReferralIfEligible(tx, {
              newUserId: verified.id,
              newUserEmail: normalizedEmail,
              newUserRole: verified.role,
              referralCode: effectiveRef
            });
          }
        }
        if (effectiveAff) {
          await recordAffiliateAttribution(tx, {
            newUserId: verified.id,
            newUserEmail: normalizedEmail,
            newUserRole: verified.role,
            affiliateCode: effectiveAff
          });
        }
        return verified;
      });
    }

    let displayName = name || '';
    if (user.role === 'STUDENT') {
      const profile = await prisma.profile.findUnique({ where: { userId: user.id } });
      displayName = profile ? profile.name : (name || 'Student');
    } else if (user.role === 'MENTOR') {
      const mentor = await prisma.mentorProfile.findUnique({ where: { userId: user.id } });
      displayName = mentor ? mentor.name : (name || 'Mentor');
    } else {
      const company = await prisma.company.findUnique({ where: { userId: user.id } });
      displayName = company ? company.name : (name || 'Recruiter');
    }

    const token = jwt.sign(
      { id: user.id, email: user.email, role: user.role },
      env.JWT_SECRET,
      { expiresIn: '24h' }
    );

    await clearVisitorAttribution(req, res);

    res.json({
      token,
      user: {
        id: user.id,
        email: user.email,
        role: user.role,
        name: displayName,
        regNo: user.regNo || ROLE_REG_DEFAULTS[user.role] || 'CAN001'
      }
    });
  } catch (err) {
    console.error('Google Auth Controller Error:', err);
    res.status(500).json({ error: 'Server error during Google authentication' });
  }
};

exports.forgotPassword = async (req, res) => {
  try {
    const { email, role } = req.body;
    const result = await passwordResetService.requestPasswordReset({ email, role });
    res.json(result);
  } catch (err) {
    if (err.statusCode === 429) {
      if (err.retryAfter) {
        res.setHeader('Retry-After', err.retryAfter);
      }
      return res.status(429).json({ error: err.message });
    }
    console.error('[AuthController] forgotPassword error:', err);
    sendError(res, err, err.statusCode || 500, 'Server error processing password reset request');
  }
};

exports.resetPassword = async (req, res) => {
  try {
    const { token, password } = req.body;
    const { email, ...result } = await passwordResetService.resetPassword({ token, newPassword: password });
    // A new password ends any sign-in lock on the account, so the person can sign in right away.
    resetFailedAttempts(email);
    res.json(result);
  } catch (err) {
    console.error('[AuthController] resetPassword error:', err);
    sendError(res, err, err.statusCode || 500, 'Server error resetting password');
  }
};
