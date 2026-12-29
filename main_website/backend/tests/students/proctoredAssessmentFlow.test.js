process.env.NODE_ENV = 'test';
process.env.DATABASE_URL = '';

const test = require('node:test');
const assert = require('node:assert/strict');
const { prisma, isMock } = require('../../src/infrastructure/database');
const proctorSync = require('../../src/modules/students/proctorSync.service');
const studentController = require('../../src/modules/students/student.controller');
const internalAssessment = require('../../src/modules/internal/internalAssessment.controller');
const env = require('../../src/config/env');

env.SKILL_TEST_TRIES_FROM = new Date(Date.now() + 365 * 24 * 60 * 60 * 1000);

function mockRes() {
  return {
    statusCode: 200,
    body: null,
    status(code) { this.statusCode = code; return this; },
    json(payload) { this.body = payload; return this; }
  };
}

test('runs proctored assessment flow tests on mock database', () => {
  assert.equal(isMock(), true);
});

test('launchProctoredSkillTest -> started webhook -> result webhook updates 1-10 rating & percent cleanly', async () => {
  const user = await prisma.user.create({
    data: {
      name: 'Kiran Verma',
      email: 'kiran@example.com',
      password: 'hash',
      role: 'STUDENT',
      regNo: 'AG9901'
    }
  });
  const profile = await prisma.profile.create({
    data: {
      userId: user.id,
      name: 'Kiran Verma',
      username: 'kiran_v',
      bio: 'Fullstack dev',
      gender: 'Male',
      email: 'kiran@example.com',
      dob: '2003-04-10',
      phone: '+91 9000000000',
      skills: [{ name: 'React', rating: 1 }]
    }
  });

  const remoteCalls = [];
  const fakeHttp = async (url, opts) => {
    remoteCalls.push({ url, method: opts.method, body: opts.body, headers: opts.headers });
    if (url.endsWith('/api/internal/aligngrade/launch')) {
      return {
        code: 'AG-1111-2222-3333',
        inviteToken: 'INV1.signed.token',
        launchUrl: 'https://assessment.adthentic.ai/?invite=INV1.signed.token',
        skill: 'React',
        questionCount: 10,
        expiresAt: new Date(Date.now() + 86_400_000).toISOString()
      };
    }
    return { found: false };
  };

  const launch = await proctorSync.launchProctoredSkillTest(
    { user, profile, skillName: 'React', returnOrigin: 'http://localhost:5174' },
    {
      cfg: {
        ...env,
        PROCTOR_APP_URL: 'https://assessment.adthentic.ai',
        PROCTOR_API_BASE_URL: 'https://assessmentbackend.adthentic.ai',
        INTERNAL_PROCTOR_API_KEY: 'test-proctor-key',
        PROCTOR_QUESTION_COUNT: 10,
        CORS_ORIGINS: ['http://localhost:5174']
      },
      httpJson: fakeHttp
    }
  );

  assert.equal(launch.skillName, 'React');
  assert.equal(launch.launchUrl, 'https://assessment.adthentic.ai/?invite=INV1.signed.token');
  assert.equal(remoteCalls.length, 1);
  assert.equal(remoteCalls[0].body.externalRegNo, 'AG9901');
  assert.match(remoteCalls[0].body.returnUrl, /\/tests\?launchId=/);

  // Re-launching an unstarted LAUNCHED invite reuses the existing link without calling Proctor again
  const repeated = await proctorSync.launchProctoredSkillTest(
    { user, profile, skillName: 'react', returnOrigin: 'http://localhost:5174' },
    {
      cfg: {
        ...env,
        PROCTOR_APP_URL: 'https://assessment.adthentic.ai',
        PROCTOR_API_BASE_URL: 'https://assessmentbackend.adthentic.ai',
        INTERNAL_PROCTOR_API_KEY: 'test-proctor-key',
        PROCTOR_QUESTION_COUNT: 10,
        CORS_ORIGINS: ['http://localhost:5174']
      },
      httpJson: fakeHttp
    }
  );
  assert.equal(repeated.launchId, launch.launchId);
  assert.equal(remoteCalls.length, 1, 'should reuse unstarted invite without a second remote POST');

  // 1. Started webhook records TestSession & launch start
  const startRes = mockRes();
  await internalAssessment.handleAssessmentStarted(
    {
      body: {
        launchId: launch.launchId,
        attemptId: 'PA-REACT01',
        skillName: 'React',
        startedAt: new Date().toISOString()
      }
    },
    startRes,
    (err) => { throw err; }
  );
  assert.equal(startRes.statusCode, 200);
  assert.equal(startRes.body.updated, true);

  // 2. Result webhook: 5/10 = 50% -> rating 5/10, passed = false (< 70%)
  const resFail = mockRes();
  await internalAssessment.handleAssessmentResult(
    {
      body: {
        launchId: launch.launchId,
        attemptId: 'PA-REACT01',
        skillName: 'React',
        status: 'submitted',
        percent: 50,
        exactPercent: 50.0,
        rating: 5,
        correct: 5,
        total: 10,
        passed: false,
        trustScore: 95,
        riskLevel: 'low',
        verdict: 'failed',
        verdictLabel: 'Did not pass',
        topics: [{ name: 'React', correct: 5, total: 10 }]
      }
    },
    resFail,
    (err) => { throw err; }
  );
  assert.equal(resFail.statusCode, 200);
  assert.equal(resFail.body.rating, 5);
  assert.equal(resFail.body.scorePercent, 50);
  assert.equal(resFail.body.passed, false);

  // Profile updated with 5/10 & 50%, not verified
  const profAfterFail = await prisma.profile.findUnique({ where: { id: profile.id } });
  const reactEntry1 = profAfterFail.skills.find((s) => s.name === 'React');
  assert.equal(reactEntry1.rating, 5);
  assert.equal(reactEntry1.verifiedRating, null);
  assert.equal(reactEntry1.lastScore, 50);

  // 3. Second launch (retake) scoring 8/10 = 80% -> verifiedRating 8
  const launch2 = await prisma.externalAssessmentLaunch.create({
    data: {
      userId: user.id,
      profileId: profile.id,
      skillName: 'React',
      status: 'LAUNCHED'
    }
  });
  const pulledRes = await proctorSync.getLaunchResultForStudent(user.id, launch2.id, {
    cfg: {
      ...env,
      PROCTOR_APP_URL: 'https://assessment.adthentic.ai',
      PROCTOR_API_BASE_URL: 'https://assessmentbackend.adthentic.ai',
      INTERNAL_PROCTOR_API_KEY: 'test-proctor-key'
    },
    httpJson: async () => ({
      found: true,
      launchId: launch2.id,
      attemptId: 'PA-REACT02',
      skillName: 'React',
      status: 'submitted',
      percent: 80,
      exactPercent: 80.0,
      rating: 8,
      correct: 8,
      total: 10,
      passed: true,
      trustScore: 100,
      riskLevel: 'low',
      verdict: 'passed',
      verdictLabel: 'Shortlisted',
      startedAt: new Date(Date.now() + 4000).toISOString(),
      submittedAt: new Date(Date.now() + 5000).toISOString()
    })
  });
  assert.equal(pulledRes.completed, true);
  assert.equal(pulledRes.rating, 8);
  assert.equal(pulledRes.scorePercent, 80);
  assert.equal(pulledRes.passed, true);

  // GET /student/tests/skills exposes saved percent (lastScore), rating, and launchId
  const skillsRes = mockRes();
  await studentController.getTechnicalSkills({ user }, skillsRes);
  assert.equal(skillsRes.statusCode, 200);
  const reactRow = skillsRes.body.technicalSkills.find((s) => s.name === 'React');
  assert.equal(reactRow.rating, 8);
  assert.equal(reactRow.verifiedRating, 8);
  assert.equal(reactRow.lastScore, 80);
  assert.equal(reactRow.source, 'proctor');
  assert.equal(reactRow.lastLaunchId, launch2.id);
});

test('getTechnicalSkills returns only technical skills (excluding soft & non-technical domain skills) when Proctor is enabled', async () => {
  const savedUrl = env.PROCTOR_APP_URL;
  const savedApi = env.PROCTOR_API_BASE_URL;
  const savedKey = env.INTERNAL_PROCTOR_API_KEY;
  try {
    env.PROCTOR_APP_URL = 'https://assessment.adthentic.ai';
    env.PROCTOR_API_BASE_URL = 'https://assessmentbackend.adthentic.ai';
    env.INTERNAL_PROCTOR_API_KEY = 'test-proctor-key';
    const savedCount = env.PROCTOR_QUESTION_COUNT;
    env.PROCTOR_QUESTION_COUNT = 30;

    const user2 = await prisma.user.create({
      data: { name: 'Aarti Joshi', email: 'aarti@example.com', password: 'hash', role: 'STUDENT' }
    });
    await prisma.profile.create({
      data: {
        userId: user2.id,
        name: 'Aarti Joshi',
        username: 'aarti_j',
        skills: [
          { name: 'Python', rating: 1 },
          { name: 'Flutter', rating: 1 },
          { name: 'Communication Skills', rating: 1 },
          { name: 'Sales & Marketing', rating: 1 },
          { name: 'Recruitment', rating: 1 },
          { name: 'DuckDB', rating: 1, skillType: 'technical' }
        ]
      }
    });

    const res = mockRes();
    await studentController.getTechnicalSkills({ user: user2 }, res);
    assert.equal(res.statusCode, 200);
    assert.equal(res.body.proctorEnabled, true);
    assert.equal(res.body.questionCount, 30);
    assert.deepStrictEqual(
      res.body.technicalSkills.map((s) => s.name),
      ['Python', 'Flutter', 'DuckDB']
    );
    assert.ok(res.body.technicalSkills.every((s) => s.canTestNow === true));
    env.PROCTOR_QUESTION_COUNT = savedCount;
  } finally {
    env.PROCTOR_APP_URL = savedUrl;
    env.PROCTOR_API_BASE_URL = savedApi;
    env.INTERNAL_PROCTOR_API_KEY = savedKey;
  }
});

test('defaultHttpJson turns unreachable assessment server into a clear 503 instead of unhandled 500', async () => {
  const user3 = await prisma.user.create({
    data: { name: 'Rohan Das', email: 'rohan@example.com', password: 'hash', role: 'STUDENT' }
  });
  const profile3 = await prisma.profile.create({
    data: { userId: user3.id, name: 'Rohan Das', username: 'rohan_d', skills: [{ name: 'SQL', rating: 1 }] }
  });

  const savedFetch = global.fetch;
  global.fetch = async () => { throw new TypeError('fetch failed'); };
  try {
    await assert.rejects(
      () => proctorSync.launchProctoredSkillTest(
        { user: user3, profile: profile3, skillName: 'SQL', returnOrigin: 'http://localhost:5173' },
        {
          cfg: {
            ...env,
            PROCTOR_APP_URL: 'http://localhost:5176',
            PROCTOR_API_BASE_URL: 'http://127.0.0.1:1',
            INTERNAL_PROCTOR_API_KEY: 'test-proctor-key'
          }
        }
      ),
      (err) => err.statusCode === 503 && err.payload?.public === true
    );
  } finally {
    global.fetch = savedFetch;
  }
});

test('studentController.launchProctoredTest selects valid User fields and launches cleanly', async () => {
  const savedUrl = env.PROCTOR_APP_URL;
  const savedApi = env.PROCTOR_API_BASE_URL;
  const savedKey = env.INTERNAL_PROCTOR_API_KEY;
  const savedFetch = global.fetch;

  const user4 = await prisma.user.create({
    data: { email: 'meera@example.com', password: 'hash', role: 'STUDENT', regNo: 'AG9904' }
  });
  await prisma.profile.create({
    data: {
      userId: user4.id,
      name: 'Meera Nair',
      username: 'meera_n',
      bio: 'Data engineer',
      gender: 'Female',
      email: 'meera@example.com',
      dob: '2002-08-15',
      phone: '+91 9876500001',
      skills: [{ name: 'SQL', rating: 1 }]
    }
  });

  try {
    env.PROCTOR_APP_URL = 'http://localhost:5176';
    env.PROCTOR_API_BASE_URL = 'http://127.0.0.1:8000';
    env.INTERNAL_PROCTOR_API_KEY = 'test-proctor-key';
    global.fetch = async () => ({
      ok: true,
      status: 200,
      json: async () => ({
        code: 'AG-CTRL-0001',
        inviteToken: 'INV1.ctrl.sig',
        launchUrl: '/?invite=INV1.ctrl.sig',
        skill: 'SQL',
        questionCount: 10
      })
    });

    const req = { user: { id: user4.id }, body: { skillName: 'SQL' }, headers: { origin: 'http://localhost:5173' } };
    const res = mockRes();
    await studentController.launchProctoredTest(req, res);
    assert.equal(res.statusCode, 200);
    assert.equal(res.body.skillName, 'SQL');
    assert.equal(res.body.launchUrl, 'http://localhost:5176/?invite=INV1.ctrl.sig');
  } finally {
    env.PROCTOR_APP_URL = savedUrl;
    env.PROCTOR_API_BASE_URL = savedApi;
    env.INTERNAL_PROCTOR_API_KEY = savedKey;
    global.fetch = savedFetch;
  }
});
