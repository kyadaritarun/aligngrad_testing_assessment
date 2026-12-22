const express = require('express');
const router = express.Router();
const validate = require('../../middleware/validate');
const { relaxedLimit, authLimit, emailLimit } = require('../../middleware/rateLimiter');
const { affiliateAuth } = require('./affiliate.middleware');
const { kycUploadMiddleware } = require('./affiliate.upload');
const {
  loginSchema,
  withdrawalSchema,
  forgotPasswordSchema,
  resetPasswordSchema,
  sendEmailOtpSchema,
  verifyEmailOtpSchema
} = require('./affiliate.validator');
const controller = require('./affiliate.controller');

// Public program config & share-link preview
router.get('/config', relaxedLimit, controller.getPublicConfig);
router.get('/public/:code', relaxedLimit, controller.getPublicPreview);

// Affiliate KYC signup, email OTP verification, login & password reset
router.post('/email/send-otp', authLimit, emailLimit, validate(sendEmailOtpSchema), controller.sendEmailOtp);
router.post('/email/verify-otp', authLimit, validate(verifyEmailOtpSchema), controller.verifyEmailOtp);
router.post('/apply', authLimit, kycUploadMiddleware, controller.apply);
router.post('/login', authLimit, validate(loginSchema), controller.login);
router.post('/forgot-password', authLimit, emailLimit, validate(forgotPasswordSchema), controller.forgotPassword);
router.post('/reset-password', authLimit, validate(resetPasswordSchema), controller.resetPassword);

// Authenticated affiliate dashboard & payouts
router.get('/me', affiliateAuth, relaxedLimit, controller.getDashboard);
router.post('/withdrawals', affiliateAuth, authLimit, validate(withdrawalSchema), controller.requestWithdrawal);

module.exports = router;
