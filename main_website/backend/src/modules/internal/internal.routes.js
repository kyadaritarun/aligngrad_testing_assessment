const express = require('express');
const { z } = require('zod');
const validate = require('../../middleware/validate');
const requireInternalKey = require('../../middleware/internalAuth');
const { relaxedLimit } = require('../../middleware/rateLimiter');
const env = require('../../config/env');
const controller = require('./internalCandidate.controller');
const assessmentController = require('./internalAssessment.controller');

const router = express.Router();

const verifyCandidateSchema = {
  body: z.object({
    candidateId: z.string().trim().min(3, 'Enter your AlignGrad Candidate ID.').max(64)
  }).strict()
};

const assessmentStartedSchema = {
  body: z.object({
    launchId: z.string().min(1).max(120),
    attemptId: z.string().min(1).max(120),
    externalUserId: z.string().optional().nullable(),
    externalRegNo: z.string().optional().nullable(),
    skillName: z.string().min(1).max(60),
    startedAt: z.string().optional().nullable()
  })
};

const assessmentResultSchema = {
  body: z.object({
    launchId: z.string().min(1).max(120).optional().nullable(),
    attemptId: z.string().min(1).max(120),
    externalUserId: z.string().optional().nullable(),
    externalRegNo: z.string().optional().nullable(),
    candidateName: z.string().optional().nullable(),
    skillName: z.string().min(1).max(60),
    status: z.string().min(1).max(40),
    percent: z.number().min(0).max(100).optional().nullable(),
    exactPercent: z.number().min(0).max(100).optional().nullable(),
    rating: z.number().int().min(1).max(10).optional().nullable(),
    correct: z.number().int().min(0).optional().nullable(),
    total: z.number().int().min(0).optional().nullable(),
    passScorePercent: z.number().min(0).max(100).optional().nullable(),
    minTrustScore: z.number().int().min(0).max(100).optional().nullable(),
    passed: z.boolean().optional(),
    trustScore: z.number().int().min(0).max(100).optional().nullable(),
    riskLevel: z.string().optional().nullable(),
    verdict: z.string().optional().nullable(),
    verdictLabel: z.string().optional().nullable(),
    topics: z.array(z.object({
      name: z.string(),
      correct: z.number().int().min(0),
      total: z.number().int().min(0)
    })).optional(),
    startedAt: z.string().optional().nullable(),
    submittedAt: z.string().optional().nullable()
  })
};

router.post(
  '/candidates/verify',
  relaxedLimit,
  requireInternalKey(),
  validate(verifyCandidateSchema),
  controller.verifyCandidate
);

router.post(
  '/assessments/started',
  relaxedLimit,
  requireInternalKey(() => env.INTERNAL_PROCTOR_API_KEY),
  validate(assessmentStartedSchema),
  assessmentController.handleAssessmentStarted
);

router.post(
  '/assessments/result',
  relaxedLimit,
  requireInternalKey(() => env.INTERNAL_PROCTOR_API_KEY),
  validate(assessmentResultSchema),
  assessmentController.handleAssessmentResult
);

module.exports = router;
