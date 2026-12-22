const { z } = require('zod');

const idParamSchema = z.object({
  id: z.string().trim().min(1, 'Affiliate or withdrawal ID is required')
});

const reviewAffiliateSchema = {
  params: idParamSchema,
  body: z.object({
    action: z.enum(['APPROVE', 'REJECT']),
    rejectionReason: z.string().trim().max(500).optional().default('')
  }).superRefine((val, ctx) => {
    if (val.action === 'REJECT' && val.rejectionReason.length < 3) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['rejectionReason'],
        message: 'Rejection reason is required (min 3 characters).'
      });
    }
  })
};

const reviewWithdrawalSchema = {
  params: idParamSchema,
  body: z.object({
    action: z.enum(['PAY', 'REJECT']),
    utrReference: z.string().trim().max(120).optional().default(''),
    adminNote: z.string().trim().max(500).optional().default('')
  }).superRefine((val, ctx) => {
    if (val.action === 'PAY' && val.utrReference.length < 3) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['utrReference'],
        message: 'UTR / Bank transaction reference is required when marking Paid.'
      });
    }
    if (val.action === 'REJECT' && val.adminNote.length < 3) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['adminNote'],
        message: 'Rejection reason note is required when rejecting a payout.'
      });
    }
  })
};

module.exports = {
  idParamSchema,
  reviewAffiliateSchema,
  reviewWithdrawalSchema
};
