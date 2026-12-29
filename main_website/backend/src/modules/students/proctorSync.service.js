const crypto = require('crypto');
const { prisma } = require('../../infrastructure/database');
const env = require('../../config/env');
const assessmentRepo = require('../../services/questionBank/repositories/assessmentRepository');
const { getTestTries, retakeAfter, skillKey, getLearnUrl } = require('./testTries');
const { classifySkill } = require('../skills/skillClassification');
const { isObviousJunkSkill } = require('./skillValidation.service');

const DEFAULT_PASS_PERCENT = 70;
const DEFAULT_MIN_TRUST = 70;

function isProctorConfigured(cfg = env) {
  return Boolean(cfg.PROCTOR_APP_URL && cfg.PROCTOR_API_BASE_URL && cfg.INTERNAL_PROCTOR_API_KEY);
}

function clampPercent(value) {
  const num = Number(value);
  if (!Number.isFinite(num)) return 0;
  return Math.max(0, Math.min(100, Math.round(num)));
}

function ratingFromPercent(percent) {
  const pct = clampPercent(percent);
  return Math.max(1, Math.min(10, Math.round(pct / 10)));
}

function safeOriginFrom(rawOrigin, cfg = env) {
  const candidates = [];
  if (rawOrigin && typeof rawOrigin === 'string') candidates.push(rawOrigin.trim());
  const allowed = [
    cfg.CANDIDATE_PORTAL_URL,
    cfg.CLIENT_URL,
    ...(Array.isArray(cfg.CORS_ORIGINS) ? cfg.CORS_ORIGINS : [])
  ].filter(Boolean);

  for (const candidate of candidates) {
    try {
      const u = new URL(candidate);
      if (!/^https?:$/i.test(u.protocol)) continue;
      const origin = `${u.protocol}//${u.host}`;
      const isLocal = u.hostname === 'localhost' || u.hostname === '127.0.0.1';
      if (isLocal || allowed.some((base) => base.toLowerCase().startsWith(origin.toLowerCase()))) {
        return origin;
      }
    } catch {
      // Ignore malformed Origin headers
    }
  }
  const fallback = cfg.CANDIDATE_PORTAL_URL || cfg.CLIENT_URL || 'http://localhost:5174';
  return fallback.replace(/\/+$/, '');
}

async function defaultHttpJson(url, { method = 'GET', headers = {}, body } = {}) {
  let res;
  try {
    res = await fetch(url, {
      method,
      headers: { 'Content-Type': 'application/json', ...headers },
      body: body !== undefined ? JSON.stringify(body) : undefined
    });
  } catch (cause) {
    const err = new Error('Proctor Assessment server could not be reached. Ensure the assessment backend is running.');
    err.statusCode = 503;
    err.payload = { error: err.message, public: true };
    err.cause = cause;
    throw err;
  }
  let payload = {};
  try {
    payload = await res.json();
  } catch {
    payload = {};
  }
  if (!res.ok) {
    const msg = payload?.detail || payload?.error || `Assessment server error (${res.status})`;
    const err = new Error(msg);
    err.statusCode = res.status;
    if (res.status === 401 || res.status === 403) {
      err.payload = {
        error: 'Proctor Assessment server rejected the internal key. Verify INTERNAL_PROCTOR_API_KEY matches INTERNAL_ALIGNGRADE_KEY.',
        public: true
      };
    }
    throw err;
  }
  return payload;
}

async function assertEligibleForSkillTest({ userId, profile, skillName }, deps = {}) {
  const cleanSkill = String(skillName || '').trim();
  if (!cleanSkill) {
    const err = new Error('skillName is required');
    err.statusCode = 400;
    throw err;
  }
  if (isObviousJunkSkill(cleanSkill)) {
    const err = new Error(`“${cleanSkill}” does not look like a recognized skill name.`);
    err.statusCode = 400;
    throw err;
  }
  const matchingEntry = (profile?.skills || []).find((s) => skillKey(s?.name) === skillKey(cleanSkill)) || null;
  const skillCategory = classifySkill(cleanSkill, matchingEntry);
  if (skillCategory === 'soft') {
    const err = new Error(`${cleanSkill} is a soft skill and uses self-rating instead of a proctored MCQ test. Rate it under Self-rated skills and showcase it in your Intro Video.`);
    err.statusCode = 400;
    throw err;
  }
  if (skillCategory !== 'technical') {
    const err = new Error(`${cleanSkill} is a non-technical skill and uses self-rating instead of a proctored technical exam. Update it under Self-rated skills.`);
    err.statusCode = 400;
    throw err;
  }
  const check = (await getTestTries(userId, [cleanSkill])).get(skillKey(cleanSkill));
  if (check?.state === 'learnMore') {
    const err = new Error(`You’ve used your ${cleanSkill} tests. Learn more on learn.aligngrad.com.`);
    err.statusCode = 403;
    err.payload = { error: err.message, state: check.state, learnUrl: getLearnUrl() };
    throw err;
  }
  if (check?.state === 'needsVideo') {
    const err = new Error(`Watch a ${cleanSkill} video to unlock your last try.`);
    err.statusCode = 403;
    err.payload = { error: err.message, state: check.state, retakeAt: check.retakeAt };
    throw err;
  }
  if (check?.state === 'wait') {
    const when = check.retakeAt.toLocaleString('en-GB', {
      day: 'numeric',
      month: 'short',
      year: 'numeric',
      hour: 'numeric',
      minute: '2-digit'
    });
    const err = new Error(`You took the ${cleanSkill} test recently. You can take it again on ${when}.`);
    err.statusCode = 429;
    err.payload = { error: err.message, retakeAt: check.retakeAt };
    throw err;
  }
  return cleanSkill;
}

async function launchProctoredSkillTest({ user, profile, skillName, returnOrigin }, deps = {}) {
  const cfg = deps.cfg || env;
  const db = deps.db || prisma;
  const httpJson = deps.httpJson || defaultHttpJson;

  if (!isProctorConfigured(cfg)) {
    const err = new Error('Proctor Assessment website integration is not configured yet.');
    err.statusCode = 503;
    throw err;
  }

  const cleanSkill = await assertEligibleForSkillTest({ userId: user.id, profile, skillName }, deps);
  const returnBase = safeOriginFrom(returnOrigin, cfg);
  const appBase = String(cfg.PROCTOR_APP_URL || '').replace(/\/+$/, '');
  const reuseCutoff = Date.now() - 10 * 60 * 1000;

  // Reuse a recent unstarted LAUNCHED invite for the same user + skill so double-clicks,
  // StrictMode re-mounts, or browser Back retries never spam Proctor Assessment or burn limits.
  const recentLaunches = await db.externalAssessmentLaunch
    .findMany({
      where: { userId: user.id, status: 'LAUNCHED' },
      orderBy: { createdAt: 'desc' },
      take: 10
    })
    .catch(() => []);
  const reusable = (recentLaunches || []).find((row) => {
    if (!row || !row.launchUrl || row.startedAt) return false;
    if (String(row.skillName || '').trim().toLowerCase() !== cleanSkill.toLowerCase()) return false;
    const createdMs = row.createdAt ? new Date(row.createdAt).getTime() : 0;
    if (!createdMs || createdMs < reuseCutoff) return false;
    return appBase ? String(row.launchUrl).startsWith(appBase) : true;
  });
  if (reusable) {
    return {
      launchId: reusable.id,
      inviteCode: reusable.inviteCode || null,
      launchUrl: reusable.launchUrl,
      skillName: reusable.skillName,
      questionCount: Number(cfg.PROCTOR_QUESTION_COUNT || 10),
      expiresAt: null
    };
  }

  const launchRecord = await db.externalAssessmentLaunch.create({
    data: {
      userId: user.id,
      profileId: profile.id,
      skillName: cleanSkill,
      status: 'LAUNCHED'
    }
  });

  const returnUrl = `${returnBase}/tests?launchId=${encodeURIComponent(launchRecord.id)}`;
  const proctorEndpoint = `${cfg.PROCTOR_API_BASE_URL}/api/internal/aligngrade/launch`;

  let remote;
  try {
    remote = await httpJson(proctorEndpoint, {
      method: 'POST',
      headers: { 'X-Internal-Key': cfg.INTERNAL_PROCTOR_API_KEY },
      body: {
        launchId: launchRecord.id,
        externalUserId: user.id,
        externalRegNo: user.regNo || null,
        candidateName: profile.name || user.email || 'Candidate',
        candidateEmail: profile.email || user.email || null,
        skill: cleanSkill,
        questionCount: cfg.PROCTOR_QUESTION_COUNT || 10,
        profileId: 'hiring',
        passScorePercent: DEFAULT_PASS_PERCENT,
        minTrustScore: DEFAULT_MIN_TRUST,
        returnUrl,
        expiresHours: 24
      }
    });
  } catch (err) {
    await db.externalAssessmentLaunch
      .update({
        where: { id: launchRecord.id },
        data: { status: 'FAILED' }
      })
      .catch(() => undefined);
    throw err;
  }

  let launchUrl = String(remote.launchUrl || '').trim();
  if (!launchUrl) {
    const tokenOrCode = encodeURIComponent(remote.inviteToken || remote.code || '');
    launchUrl = `${cfg.PROCTOR_APP_URL}/?invite=${tokenOrCode}`;
  } else if (launchUrl.startsWith('/')) {
    launchUrl = `${cfg.PROCTOR_APP_URL}${launchUrl}`;
  } else if (launchUrl.startsWith('?') || !/^https?:\/\//i.test(launchUrl)) {
    const tokenOrCode = encodeURIComponent(remote.inviteToken || remote.code || '');
    launchUrl = `${cfg.PROCTOR_APP_URL}/?invite=${tokenOrCode}`;
  }

  const resolvedSkill = String(remote.skill || cleanSkill).trim() || cleanSkill;
  await db.externalAssessmentLaunch.update({
    where: { id: launchRecord.id },
    data: {
      skillName: resolvedSkill,
      inviteCode: remote.code || null,
      launchUrl
    }
  });

  return {
    launchId: launchRecord.id,
    inviteCode: remote.code || null,
    launchUrl,
    skillName: resolvedSkill,
    questionCount: Number(remote.questionCount || cfg.PROCTOR_QUESTION_COUNT || 10),
    expiresAt: remote.expiresAt || null
  };
}

async function recordExternalTestStarted({ launchId, attemptId, skillName, startedAt }, deps = {}) {
  const db = deps.db || prisma;
  if (!launchId) return null;
  const launch = await db.externalAssessmentLaunch.findUnique({ where: { id: launchId } });
  if (!launch) return null;

  const alreadyRecordedStart = Boolean(launch.startedAt || launch.externalAttemptId);
  const startDate = startedAt ? new Date(startedAt) : new Date();

  const updated = await db.externalAssessmentLaunch.update({
    where: { id: launch.id },
    data: {
      status: launch.status === 'COMPLETED' ? launch.status : 'STARTED',
      externalAttemptId: attemptId || launch.externalAttemptId || null,
      startedAt: launch.startedAt || startDate
    }
  });

  if (!alreadyRecordedStart) {
    await db.testSession.create({
      data: {
        userId: launch.userId,
        skillName: skillName || launch.skillName,
        answerKey: [],
        questionIds: [],
        used: true,
        expiresAt: new Date(startDate.getTime() + 60 * 60 * 1000)
      }
    });
  }
  return updated;
}

async function finalizeExternalTestResult(payload, deps = {}) {
  const db = deps.db || prisma;
  const attemptId = payload?.attemptId ? String(payload.attemptId).trim() : null;
  const launchId = payload?.launchId ? String(payload.launchId).trim() : null;
  if (!attemptId && !launchId) {
    const err = new Error('attemptId or launchId is required');
    err.statusCode = 400;
    throw err;
  }

  let launch = launchId ? await db.externalAssessmentLaunch.findUnique({ where: { id: launchId } }) : null;
  if (!launch && attemptId) {
    launch = await db.externalAssessmentLaunch.findUnique({ where: { externalAttemptId: attemptId } });
  }
  if (!launch) return null;

  const profile = await db.profile.findUnique({ where: { id: launch.profileId } });
  if (!profile) return null;

  const skillName = String(payload.skillName || launch.skillName).trim() || launch.skillName;
  const percent = clampPercent(payload.exactPercent ?? payload.percent ?? 0);
  const rating = Math.max(1, Math.min(10, Number(payload.rating) || ratingFromPercent(percent)));
  const totalQuestions = Number.isFinite(Number(payload.total)) ? Math.max(0, Number(payload.total)) : null;
  const correctAnswers = Number.isFinite(Number(payload.correct)) ? Math.max(0, Number(payload.correct)) : null;
  const trustScore = Number.isFinite(Number(payload.trustScore)) ? Math.max(0, Math.min(100, Math.round(Number(payload.trustScore)))) : null;
  const minTrust = Number.isFinite(Number(payload.minTrustScore)) ? Number(payload.minTrustScore) : DEFAULT_MIN_TRUST;
  const passCutoff = Number.isFinite(Number(payload.passScorePercent)) ? Number(payload.passScorePercent) : DEFAULT_PASS_PERCENT;
  const passed =
    typeof payload.passed === 'boolean'
      ? payload.passed
      : percent >= passCutoff && (trustScore === null || trustScore >= minTrust) && payload.status !== 'terminated';

  const startedAt = payload.startedAt ? new Date(payload.startedAt) : (launch.startedAt || launch.createdAt || new Date());
  const completedAt = payload.submittedAt ? new Date(payload.submittedAt) : new Date();
  const nextRetakeAt = retakeAfter(startedAt);

  // Idempotent TestAttempt + AssessmentRecord write keyed on externalAttemptId
  const existingAttempt = attemptId
    ? await db.testAttempt.findUnique({ where: { externalAttemptId: attemptId } })
    : null;

  let savedAttempt = existingAttempt;
  if (!savedAttempt) {
    savedAttempt = await db.testAttempt.create({
      data: {
        profileId: profile.id,
        skillName,
        score: percent,
        passed,
        rating,
        correctAnswers,
        totalQuestions,
        trustScore,
        externalAttemptId: attemptId,
        launchId: launch.id,
        source: 'proctor',
        createdAt: completedAt
      }
    });

    const wrongCount = totalQuestions !== null && correctAnswers !== null
      ? Math.max(0, totalQuestions - correctAnswers)
      : 0;

    await assessmentRepo.record(
      {
        candidateId: launch.userId,
        skill: skillName,
        questionIds: [],
        startedAt,
        endedAt: completedAt,
        totalQuestions: totalQuestions || 0,
        correctAnswers: correctAnswers || 0,
        wrongAnswers: wrongCount,
        skippedQuestions: 0,
        finalScore: percent,
        passed
      },
      db
    ).catch(() => undefined);
  } else if (savedAttempt.score !== percent || savedAttempt.passed !== passed || savedAttempt.rating !== rating) {
    savedAttempt = await db.testAttempt.update({
      where: { id: savedAttempt.id },
      data: { score: percent, passed, rating, correctAnswers, totalQuestions, trustScore }
    });
  }

  // Ensure a TestSession exists if startup webhook arrived out of order
  if (!launch.startedAt) {
    await db.testSession.create({
      data: {
        userId: launch.userId,
        skillName,
        answerKey: [],
        questionIds: [],
        used: true,
        score: percent,
        passed,
        createdAt: startedAt,
        expiresAt: new Date(startedAt.getTime() + 60 * 60 * 1000)
      }
    });
  }

  // Update Profile.skills[] rating (1-10) + verifiedRating + lastScore (%)
  const updatedSkills = [...(profile.skills || [])].map((item) => ({ ...item }));
  const idx = updatedSkills.findIndex((s) => String(s?.name || '').toLowerCase() === skillName.toLowerCase());
  const nextVerified = passed ? rating : null;
  if (idx !== -1) {
    updatedSkills[idx].rating = rating;
    updatedSkills[idx].verifiedRating = nextVerified;
    updatedSkills[idx].lastScore = percent;
  } else {
    updatedSkills.push({
      name: skillName,
      rating,
      verifiedRating: nextVerified,
      lastScore: percent
    });
  }
  await db.profile.update({
    where: { id: profile.id },
    data: { skills: updatedSkills }
  });

  const updatedLaunch = await db.externalAssessmentLaunch.update({
    where: { id: launch.id },
    data: {
      externalAttemptId: attemptId || launch.externalAttemptId,
      status: String(payload.status || 'completed').toUpperCase(),
      scorePercent: percent,
      rating,
      correctAnswers,
      totalQuestions,
      passed,
      trustScore,
      riskLevel: payload.riskLevel || null,
      verdict: payload.verdict || null,
      verdictLabel: payload.verdictLabel || (passed ? 'Shortlisted' : 'Did not pass'),
      topics: Array.isArray(payload.topics) ? payload.topics : [],
      retakeAt: nextRetakeAt,
      startedAt,
      completedAt
    }
  });

  return {
    launch: updatedLaunch,
    attempt: savedAttempt,
    skills: updatedSkills
  };
}

function formatLaunchOut(launch) {
  return {
    launchId: launch.id,
    attemptId: launch.externalAttemptId || null,
    skillName: launch.skillName,
    status: launch.status,
    completed: launch.scorePercent !== null && launch.scorePercent !== undefined,
    scorePercent: launch.scorePercent ?? null,
    rating: launch.rating ?? null,
    correct: launch.correctAnswers ?? null,
    total: launch.totalQuestions ?? null,
    passed: launch.passed ?? null,
    trustScore: launch.trustScore ?? null,
    riskLevel: launch.riskLevel ?? null,
    verdict: launch.verdict ?? null,
    verdictLabel: launch.verdictLabel ?? null,
    topics: Array.isArray(launch.topics) ? launch.topics : [],
    retakeAt: launch.retakeAt || null,
    startedAt: launch.startedAt || null,
    completedAt: launch.completedAt || null,
    createdAt: launch.createdAt || null
  };
}

async function getLaunchResultForStudent(userId, launchId, deps = {}) {
  const cfg = deps.cfg || env;
  const db = deps.db || prisma;
  const httpJson = deps.httpJson || defaultHttpJson;

  const cleanLaunchId = String(launchId || '').trim();
  const launch = await db.externalAssessmentLaunch.findUnique({ where: { id: cleanLaunchId } });
  if (!launch || launch.userId !== userId) {
    return null;
  }

  const alreadyFinal = launch.scorePercent !== null && launch.scorePercent !== undefined;
  if (!alreadyFinal && isProctorConfigured(cfg)) {
    try {
      const pull = await httpJson(
        `${cfg.PROCTOR_API_BASE_URL}/api/internal/aligngrade/launches/${encodeURIComponent(cleanLaunchId)}`,
        {
          method: 'GET',
          headers: { 'X-Internal-Key': cfg.INTERNAL_PROCTOR_API_KEY }
        }
      );
      if (pull?.found && pull.status && pull.status !== 'in_progress') {
        const finalized = await finalizeExternalTestResult(pull, deps);
        if (finalized?.launch) {
          return formatLaunchOut(finalized.launch);
        }
      }
    } catch {
      // Non-fatal: return current launch state so client can retry polling if needed.
    }
  }

  return formatLaunchOut(launch);
}

function verifyWebhookSignature(rawBody, providedSig, secret) {
  if (!secret || !providedSig || typeof providedSig !== 'string') return false;
  const expected = crypto.createHmac('sha256', secret).update(rawBody).digest('hex');
  const a = Buffer.from(providedSig.trim().toLowerCase(), 'utf8');
  const b = Buffer.from(expected.toLowerCase(), 'utf8');
  return a.length === b.length && crypto.timingSafeEqual(a, b);
}

module.exports = {
  isProctorConfigured,
  clampPercent,
  ratingFromPercent,
  safeOriginFrom,
  launchProctoredSkillTest,
  recordExternalTestStarted,
  finalizeExternalTestResult,
  getLaunchResultForStudent,
  verifyWebhookSignature
};
