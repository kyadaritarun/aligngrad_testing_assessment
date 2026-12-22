const { z } = require('zod');

const AFFILIATE_CODE_REGEX = /^[a-z0-9][a-z0-9_-]{2,38}[a-z0-9]$/;
const PAN_REGEX = /^[A-Z]{5}[0-9]{4}[A-Z]$/;
const IFSC_REGEX = /^[A-Z]{4}0[A-Z0-9]{6}$/;

function normalizeAffiliateCode(raw) {
  if (!raw || typeof raw !== 'string') return null;
  const cleaned = raw.trim().toLowerCase();
  return AFFILIATE_CODE_REGEX.test(cleaned) ? cleaned : null;
}

const applyBodySchema = z.object({
  name: z.string().trim().min(2, 'Full name is required').max(100),
  email: z.string().trim().toLowerCase().email('Enter a valid email address'),
  password: z.string().min(8, 'Password must be at least 8 characters').max(100).regex(/^\S+$/, 'Password cannot contain spaces'),
  phone: z.string().trim().regex(/^[0-9+\-\s()]{8,20}$/, 'Enter a valid phone number'),
  address: z.string().trim().min(8, 'Full address is required').max(400),
  bankAccountHolder: z.string().trim().min(2, 'Account holder name is required').max(100),
  bankAccountNumber: z.string().trim().regex(/^[0-9]{6,22}$/, 'Enter a valid bank account number (6–22 digits)'),
  bankIfsc: z.string().trim().toUpperCase().regex(IFSC_REGEX, 'Enter a valid 11-character IFSC code (e.g. HDFC0001234)'),
  bankName: z.string().trim().min(2, 'Bank name is required').max(100),
  upiId: z.string().trim().max(100).optional().or(z.literal('')),
  panNumber: z.string().trim().toUpperCase().regex(PAN_REGEX, 'Enter a valid 10-character PAN (e.g. ABCDE1234F)'),
  aadhaarLast4: z.string().trim().regex(/^\d{4}$/, 'Enter the last 4 digits of Aadhaar').optional().or(z.literal('')),
  emailVerificationToken: z.string().trim().min(1, 'Verify your email address with OTP before submitting')
});

const loginSchema = {
  body: z.object({
    email: z.string().trim().toLowerCase().email('Enter a valid email address'),
    password: z.string().min(1, 'Password is required').regex(/^\S+$/, 'Password cannot contain spaces')
  })
};

const withdrawalSchema = {
  body: z.object({
    amountInr: z.number().finite().positive('Enter a valid rupee amount')
  })
};

const forgotPasswordSchema = {
  body: z.object({
    email: z.string().trim().toLowerCase().email('Please enter a valid email address')
  })
};

const resetPasswordSchema = {
  body: z.object({
    token: z.string().trim().min(1, 'Reset token is required'),
    password: z.string()
      .min(8, 'Password must be at least 8 characters long')
      .max(100)
      .regex(/^\S+$/, 'Password cannot contain spaces'),
    confirmPassword: z.string().min(1, 'Confirm password is required').optional()
  }).refine((data) => !data.confirmPassword || data.password === data.confirmPassword, {
    message: 'Passwords do not match',
    path: ['confirmPassword']
  })
};

const sendEmailOtpSchema = {
  body: z.object({
    email: z.string().trim().toLowerCase().email('Enter a valid email address'),
    name: z.string().trim().max(100).optional()
  })
};

const verifyEmailOtpSchema = {
  body: z.object({
    email: z.string().trim().toLowerCase().email('Enter a valid email address'),
    otp: z.string().trim().regex(/^\d{6}$/, 'Enter the 6-digit OTP code sent to your email')
  })
};

module.exports = {
  AFFILIATE_CODE_REGEX,
  normalizeAffiliateCode,
  applyBodySchema,
  loginSchema,
  withdrawalSchema,
  forgotPasswordSchema,
  resetPasswordSchema,
  sendEmailOtpSchema,
  verifyEmailOtpSchema
};
