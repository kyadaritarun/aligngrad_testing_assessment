const { z } = require('zod');

const reviewMentorSchema = {
  params: z.object({
    mentorId: z.string().trim().min(1, 'Mentor ID is required').max(64)
  }),
  body: z.object({
    decision: z.enum(['APPROVE', 'REJECT']),
    reason: z.string().trim().max(500).optional().default('')
  }).superRefine((val, ctx) => {
    if (val.decision === 'REJECT' && val.reason.length < 3) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['reason'],
        message: 'Rejection reason is required (min 3 characters).'
      });
    }
  })
};

module.exports = {
  reviewMentorSchema
};
