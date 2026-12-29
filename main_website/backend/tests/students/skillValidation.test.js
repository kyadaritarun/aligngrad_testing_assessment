process.env.NODE_ENV = 'test';
process.env.DATABASE_URL = '';

const test = require('node:test');
const assert = require('node:assert/strict');
const { prisma } = require('../../src/infrastructure/database');
const env = require('../../src/config/env');
const {
  classifySkill,
  isSoftSkill,
  isTechnicalSkill,
  isNonTechnicalSkill
} = require('../../src/modules/skills/skillClassification');
const { validateCandidateSkillInput } = require('../../src/modules/students/skillValidation.service');
const studentController = require('../../src/modules/students/student.controller');
const proctorSync = require('../../src/modules/students/proctorSync.service');

env.SKILL_TEST_TRIES_FROM = new Date(Date.now() + 365 * 24 * 60 * 60 * 1000);

function mockRes() {
  return {
    statusCode: 200,
    body: null,
    status(code) { this.statusCode = code; return this; },
    json(payload) { this.body = payload; return this; }
  };
}

test('strict technical vs non-technical domain vs soft skill classification works without AI', () => {
  // Soft skills
  assert.equal(classifySkill('Communication'), 'soft');
  assert.equal(classifySkill('Communication Skills'), 'soft');
  assert.equal(classifySkill('Problem Solving'), 'soft');
  assert.equal(classifySkill('Problem-Solving'), 'soft');
  assert.equal(classifySkill('Leadership'), 'soft');
  assert.equal(isSoftSkill('Communication'), true);
  assert.equal(isNonTechnicalSkill('Communication'), true);

  // Non-technical domain / business skills (self-rated, NO Proctor exam)
  assert.equal(classifySkill('Sales & Marketing'), 'domain');
  assert.equal(classifySkill('Recruitment'), 'domain');
  assert.equal(classifySkill('Accounting'), 'domain');
  assert.equal(classifySkill('Digital Marketing'), 'domain');
  assert.equal(classifySkill('B2B Cold Calling'), 'domain');
  assert.equal(classifySkill('HR Operations'), 'domain');
  assert.equal(isTechnicalSkill('Sales & Marketing'), false);
  assert.equal(isNonTechnicalSkill('Sales & Marketing'), true);
  assert.equal(isTechnicalSkill('Recruitment'), false);
  // Stale skillType="technical" must NOT promote known non-technical skills like Sales & Marketing
  assert.equal(classifySkill('Sales & Marketing', { skillType: 'technical' }), 'domain');
  assert.equal(classifySkill('Recruitment', { skillType: 'technical' }), 'domain');

  // Technical skills (TECHNICAL_SKILLS + technical keywords)
  assert.equal(classifySkill('Java'), 'technical');
  assert.equal(classifySkill('MongoDB'), 'technical');
  assert.equal(classifySkill('React'), 'technical');
  assert.equal(classifySkill('AWS'), 'technical');
  assert.equal(classifySkill('SQL'), 'technical');
  assert.equal(classifySkill('Flutter'), 'technical');
  assert.equal(classifySkill('Rust Backend Programming'), 'technical');
  assert.equal(isTechnicalSkill('Java'), true);
  assert.equal(isNonTechnicalSkill('Java'), false);

  // Unlisted ambiguous terms respect saved skillType (e.g. from AI) and default safely to non-technical
  assert.equal(classifySkill('Temporal', { skillType: 'technical' }), 'technical');
  assert.equal(classifySkill('Storytelling', { skillType: 'soft' }), 'soft');
  assert.equal(classifySkill('Retail Merchandising'), 'domain');
});

test('validateCandidateSkillInput catches typos like Jaha/commucation and junk words while classifying domain vs technical', async () => {
  const jaha = await validateCandidateSkillInput('Jaha', { proctorCheckFn: async () => null });
  assert.equal(jaha.valid, false);
  assert.equal(jaha.suggestion, 'Java');
  assert.match(jaha.reason, /Java/);

  const commTypo = await validateCandidateSkillInput('commucation', { proctorCheckFn: async () => null });
  assert.equal(commTypo.valid, false);
  assert.equal(commTypo.suggestion, 'Communication');

  const junk = await validateCandidateSkillInput('asdf', { proctorCheckFn: async () => null });
  assert.equal(junk.valid, false);

  const urlInput = await validateCandidateSkillInput('https://evil.test', { proctorCheckFn: async () => null });
  assert.equal(urlInput.valid, false);

  const sales = await validateCandidateSkillInput('Sales & Marketing', { proctorCheckFn: async () => null });
  assert.equal(sales.valid, true);
  assert.equal(sales.normalized, 'Sales & Marketing');
  assert.equal(sales.category, 'domain');

  const recruitment = await validateCandidateSkillInput('Recruitment', { proctorCheckFn: async () => null });
  assert.equal(recruitment.valid, true);
  assert.equal(recruitment.normalized, 'Recruitment');
  assert.equal(recruitment.category, 'domain');

  const comm = await validateCandidateSkillInput('Communication', { proctorCheckFn: async () => null });
  assert.equal(comm.valid, true);
  assert.equal(comm.normalized, 'Communication');
  assert.equal(comm.category, 'soft');

  const jsAlias = await validateCandidateSkillInput('reactjs', { proctorCheckFn: async () => null });
  assert.equal(jsAlias.valid, true);
  assert.equal(jsAlias.normalized, 'React');
  assert.equal(jsAlias.category, 'technical');

  const langGraph = await validateCandidateSkillInput('langgraph', { proctorCheckFn: async () => null });
  assert.equal(langGraph.valid, true);
  assert.equal(langGraph.normalized, 'LangGraph');
  assert.equal(langGraph.category, 'technical');

  const aiRejected = await validateCandidateSkillInput('BlarghTool', {
    proctorCheckFn: async () => null,
    aiValidateFn: async () => ({
      valid: false,
      suggestion: null,
      reason: 'BlarghTool is not a recognized job skill.'
    })
  });
  assert.equal(aiRejected.valid, false);

  const aiAccepted = await validateCandidateSkillInput('Temporal', {
    proctorCheckFn: async () => null,
    aiValidateFn: async () => ({
      valid: true,
      normalized: 'Temporal',
      category: 'technical',
      suggestion: null,
      reason: 'Durable workflow execution engine'
    })
  });
  assert.equal(aiAccepted.valid, true);
  assert.equal(aiAccepted.normalized, 'Temporal');
  assert.equal(aiAccepted.category, 'technical');
});

test('non-technical & soft skills allow self-rating updates on profile and block proctored technical exam launches', async () => {
  const user = await prisma.user.create({
    data: { email: 'softskill@example.com', password: 'hash', role: 'STUDENT', regNo: 'AG8801' }
  });
  const profile = await prisma.profile.create({
    data: {
      userId: user.id,
      name: 'Neha Rao',
      username: 'neha_r',
      bio: 'Fullstack & GTM specialist',
      gender: 'Female',
      email: 'softskill@example.com',
      dob: '2002-01-10',
      phone: '+91 9811111111',
      skills: [{ name: 'Communication', rating: 1 }]
    }
  });

  // Self-rating update on soft AND non-technical business skills succeeds
  const updateRes = mockRes();
  await studentController.updateProfile(
    {
      user,
      body: {
        skills: [
          { name: 'Communication', rating: 8, skillType: 'soft' },
          { name: 'Problem Solving', rating: 9, skillType: 'soft' },
          { name: 'Sales & Marketing', rating: 7, skillType: 'domain' },
          { name: 'Recruitment', rating: 6, skillType: 'technical' }, // known non-technical gets corrected to domain
          { name: 'Java', rating: 1, skillType: 'technical' }
        ]
      }
    },
    updateRes
  );
  assert.equal(updateRes.statusCode, 200);
  const updated = await prisma.profile.findUnique({ where: { id: profile.id } });
  const commEntry = updated.skills.find((s) => s.name === 'Communication');
  const salesEntry = updated.skills.find((s) => s.name === 'Sales & Marketing');
  const recEntry = updated.skills.find((s) => s.name === 'Recruitment');
  assert.equal(commEntry.rating, 8);
  assert.equal(commEntry.skillType, 'soft');
  assert.equal(salesEntry.rating, 7);
  assert.equal(salesEntry.skillType, 'domain');
  assert.equal(recEntry.rating, 6);
  assert.equal(recEntry.skillType, 'domain');

  const cfg = {
    ...env,
    PROCTOR_APP_URL: 'http://localhost:5176',
    PROCTOR_API_BASE_URL: 'http://127.0.0.1:8000',
    INTERNAL_PROCTOR_API_KEY: 'test-key'
  };

  // Launching proctored test on soft skill returns 400
  await assert.rejects(
    () => proctorSync.launchProctoredSkillTest(
      { user, profile: updated, skillName: 'Communication', returnOrigin: 'http://localhost:5173' },
      { cfg }
    ),
    (err) => err.statusCode === 400 && /soft skill/i.test(err.message)
  );

  // Launching proctored test on non-technical domain skill ("Sales & Marketing") also returns 400
  await assert.rejects(
    () => proctorSync.launchProctoredSkillTest(
      { user, profile: updated, skillName: 'Sales & Marketing', returnOrigin: 'http://localhost:5173' },
      { cfg }
    ),
    (err) => err.statusCode === 400 && /non-technical skill/i.test(err.message)
  );
});
