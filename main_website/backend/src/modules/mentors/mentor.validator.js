const { z } = require('zod');

const optionalUrl = z
  .string()
  .trim()
  .max(400)
  .refine((v) => !v || /^https?:\/\//i.test(v) || v.startsWith('/'), 'Enter a valid http(s) URL or uploaded file path')
  .optional()
  .nullable()
  .default('');

const educationItemSchema = z.object({
  degree: z.string().trim().min(1, 'Degree is required').max(120),
  fieldOfStudy: z.string().trim().max(120).optional().default(''),
  institution: z.string().trim().min(1, 'Institution is required').max(180),
  startYear: z.string().trim().max(20).optional().default(''),
  endYear: z.string().trim().max(20).optional().default('')
});

const certificationItemSchema = z.object({
  title: z.string().trim().min(1, 'Certification title is required').max(160),
  issuer: z.string().trim().min(1, 'Issuing organization is required').max(160),
  year: z.string().trim().max(20).optional().default(''),
  credentialId: z.string().trim().max(120).optional().default(''),
  credentialUrl: optionalUrl,
  attachmentUrl: optionalUrl
});

const cleanStringArray = (maxItems, maxLen = 60) =>
  z
    .array(z.string().trim().min(1).max(maxLen))
    .max(maxItems)
    .transform((arr) => {
      const seen = new Set();
      const out = [];
      for (const item of arr) {
        const key = item.toLowerCase();
        if (!seen.has(key)) {
          seen.add(key);
          out.push(item);
        }
      }
      return out;
    });

const mentorProfileBodyShape = z.object({
  name: z.string().trim().min(2, 'Full name is required').max(100),
  phone: z.string().trim().max(30).optional().nullable().default(''),
  location: z.string().trim().max(120).optional().nullable().default(''),
  headline: z.string().trim().max(180).optional().nullable().default(''),
  avatarUrl: optionalUrl,
  profession: z.string().trim().min(2, 'Profession / role is required').max(140),
  organization: z.string().trim().max(140).optional().nullable().default(''),
  experienceYears: z.coerce.number().int().min(0, 'Experience cannot be negative').max(70, 'Enter valid years of experience'),
  education: z.array(educationItemSchema).max(10).optional().default([]),
  mentorshipTopics: cleanStringArray(20, 80).optional().default([]),
  mentorshipBio: z.string().trim().max(3000).optional().default(''),
  sessionFormat: z.string().trim().min(2).max(80).optional().default('1:1 Online'),
  targetAudience: cleanStringArray(10, 60).optional().default([]),
  certifications: z.array(certificationItemSchema).max(20).optional().default([]),
  skills: cleanStringArray(30, 60).optional().default([]),
  languages: cleanStringArray(10, 40).optional().default(['English']),
  linkedinUrl: optionalUrl,
  portfolioUrl: optionalUrl,
  maxMentees: z.coerce.number().int().min(1).max(50).optional().default(5),
  acceptingRequests: z.boolean().optional().default(true)
});

const updateMentorProfileSchema = {
  body: mentorProfileBodyShape
};

const createMentorshipRequestSchema = {
  body: z.object({
    mentorUserId: z.string().trim().min(1, 'Mentor selection is required').max(64),
    topic: z.string().trim().min(2, 'Choose or enter a mentorship focus topic').max(120),
    message: z.string().trim().min(10, 'Write a short note (at least 10 characters) about your goals for mentorship').max(2000)
  })
};

const respondMentorshipSchema = {
  params: z.object({
    requestId: z.string().trim().min(1, 'Request ID is required').max(64)
  }),
  body: z.object({
    action: z.enum(['ACCEPT', 'DECLINE', 'COMPLETE']),
    note: z.string().trim().max(1500).optional().default('')
  }).superRefine((val, ctx) => {
    if (val.action === 'DECLINE' && val.note.length < 3) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['note'],
        message: 'Please provide a brief note when declining a request.'
      });
    }
  })
};

const withdrawMentorshipSchema = {
  params: z.object({
    requestId: z.string().trim().min(1, 'Request ID is required').max(64)
  })
};

const markNotificationsSchema = {
  body: z.object({
    notificationIds: z.array(z.string().trim().min(1).max(64)).max(100).optional()
  }).optional().default({})
};

const isoTime = z.string().refine((value) => !Number.isNaN(Date.parse(value)), { message: 'Invalid timestamp' });
const chatFileUrl = z
  .string()
  .trim()
  .max(600)
  .url('Invalid attachment URL')
  .refine((value) => /^https?:\/\//i.test(value), { message: 'Invalid attachment URL' });

const getMentorshipMessagesSchema = {
  params: z.object({
    requestId: z.string().trim().min(1, 'Request ID is required').max(64)
  }),
  query: z.object({
    after: isoTime.optional(),
    before: isoTime.optional(),
    limit: z.coerce.number().int().min(1).max(100).optional()
  }).optional().default({})
};

const sendMentorshipMessageSchema = {
  params: z.object({
    requestId: z.string().trim().min(1, 'Request ID is required').max(64)
  }),
  body: z.object({
    text: z.string().max(2000, 'Message cannot exceed 2000 characters').optional().nullable(),
    fileUrl: chatFileUrl.or(z.literal('')).optional().nullable()
  }).refine((d) => (d.text && d.text.trim()) || (d.fileUrl && d.fileUrl.trim()), {
    message: 'Write a message or attach a file.'
  })
};

module.exports = {
  mentorProfileBodyShape,
  updateMentorProfileSchema,
  createMentorshipRequestSchema,
  respondMentorshipSchema,
  withdrawMentorshipSchema,
  markNotificationsSchema,
  getMentorshipMessagesSchema,
  sendMentorshipMessageSchema
};
