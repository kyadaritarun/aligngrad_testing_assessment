const { z } = require('zod');

const MAX_BATCH_SIZE = 300;

const studentInviteRowSchema = z.object({
  name: z.string().trim().min(1, 'Student name is required.').max(120, 'Name is too long.'),
  college: z.string().trim().min(1, 'College name is required.').max(200, 'College name is too long.'),
  email: z.string().trim().toLowerCase().email('Invalid email address.').max(254),
  branch: z.string().trim().min(1, 'Branch is required.').max(150, 'Branch is too long.'),
  phone: z.string().trim().min(6, 'Phone number is required.').max(30, 'Phone number is too long.')
});

const bulkInviteBodySchema = z.object({
  rows: z
    .array(studentInviteRowSchema)
    .min(1, 'Please include at least one student row.')
    .max(MAX_BATCH_SIZE, `You can invite up to ${MAX_BATCH_SIZE} students per batch.`),
  welcomeMessage: z.string().trim().max(1000).optional().default('')
});

const checkExistingEmailsSchema = z.object({
  emails: z
    .array(z.string().trim().toLowerCase().email())
    .min(1)
    .max(1000)
});

module.exports = {
  MAX_BATCH_SIZE,
  studentInviteRowSchema,
  bulkInviteBodySchema,
  checkExistingEmailsSchema
};
