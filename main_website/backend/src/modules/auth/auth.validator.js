const { z } = require('zod');
const { mentorProfileBodyShape } = require('../mentors/mentor.validator');

const ROLES = ['STUDENT', 'RECRUITER', 'MENTOR'];

const signupSchema = {
  body: z.object({
    email: z.string().trim().toLowerCase().email('Please enter a valid email address'),
    password: z.string()
      .min(6, 'Password must be at least 6 characters long')
      .regex(/^\S+$/, 'Password cannot contain spaces'),
    role: z.enum(ROLES, { errorMap: () => ({ message: "Role must be 'STUDENT', 'RECRUITER', or 'MENTOR'" }) }),
    name: z.string().trim().min(1, 'Name is required').max(100, 'Name must not exceed 100 characters'),
    referralCode: z.string().trim().max(64).optional().nullable(),
    affiliateCode: z.string().trim().max(64).optional().nullable(),
    mentorProfile: mentorProfileBodyShape.partial().optional().nullable()
  })
};

const loginSchema = {
  body: z.object({
    email: z.string().trim().toLowerCase().email('Please enter a valid email address'),
    password: z.string()
      .min(1, 'Password is required')
      .regex(/^\S+$/, 'Password cannot contain spaces'),
    role: z.enum(ROLES).optional()
  })
};

const forgotPasswordSchema = {
  body: z.object({
    email: z.string().trim().toLowerCase().email('Please enter a valid email address'),
    role: z.enum(ROLES).optional()
  })
};

const resetPasswordSchema = {
  body: z.object({
    token: z.string().min(1, 'Reset token is required'),
    password: z.string()
      .min(6, 'Password must be at least 6 characters long')
      .regex(/^\S+$/, 'Password cannot contain spaces'),
    confirmPassword: z.string().min(1, 'Confirm password is required')
  }).refine(data => data.password === data.confirmPassword, {
    message: 'Passwords do not match',
    path: ['confirmPassword']
  })
};

const verifyPinSchema = {
  body: z.object({
    email: z.string().trim().toLowerCase().email('Please enter a valid email address'),
    pin: z.string().trim().regex(/^\d{6}$/, 'Verification code must be exactly 6 digits'),
    role: z.enum(ROLES).optional()
  })
};

const resendPinSchema = {
  body: z.object({
    email: z.string().trim().toLowerCase().email('Please enter a valid email address'),
    role: z.enum(ROLES).optional()
  })
};

module.exports = {
  signupSchema,
  loginSchema,
  forgotPasswordSchema,
  resetPasswordSchema,
  verifyPinSchema,
  resendPinSchema
};
