const env = require('../../config/env');
const { applyBodySchema } = require('./affiliate.validator');
const affiliateService = require('./affiliate.service');
const affiliateOtp = require('./affiliate.otp');

exports.apply = async (req, res) => {
  const parsed = applyBodySchema.safeParse(req.body || {});
  if (!parsed.success) {
    const fieldErrors = {};
    for (const issue of parsed.error.issues || []) {
      const key = issue.path?.[0];
      if (key && !fieldErrors[key]) {
        fieldErrors[key] = issue.message;
      }
    }
    const firstIssue = parsed.error.issues?.[0];
    const first = firstIssue?.message || 'Check all required form fields.';
    return res.status(400).json({ error: first, field: firstIssue?.path?.[0] || null, fieldErrors });
  }
  try {
    const result = await affiliateService.submitAffiliateApplication(parsed.data, req.files);
    return res.status(201).json({
      success: true,
      message: 'Affiliate application submitted! Our team will review your KYC documents and email you once approved.',
      ...result
    });
  } catch (err) {
    console.error('[Affiliate] Apply error:', err.message);
    const status = err.statusCode || 500;
    const fieldErrors = err.field
      ? { [err.field]: err.message }
      : status === 409
        ? { email: err.message }
        : undefined;
    return res.status(status).json({
      error: err.statusCode ? err.message : 'Failed to submit application. Please try again.',
      ...(fieldErrors ? { fieldErrors } : {})
    });
  }
};

exports.sendEmailOtp = async (req, res) => {
  try {
    const result = await affiliateOtp.sendAffiliateEmailOtp(req.body);
    return res.json(result);
  } catch (err) {
    if (err.statusCode === 429 && err.retryAfter) {
      res.setHeader('Retry-After', err.retryAfter);
    }
    const status = err.statusCode || 500;
    return res.status(status).json({
      error: status < 500 || err.expose ? err.message : 'Could not send verification OTP.'
    });
  }
};

exports.verifyEmailOtp = async (req, res) => {
  try {
    const result = await affiliateOtp.verifyAffiliateEmailOtp(req.body);
    return res.json(result);
  } catch (err) {
    const status = err.statusCode || 500;
    return res.status(status).json({
      error: status < 500 ? err.message : 'Could not verify OTP code.'
    });
  }
};

exports.login = async (req, res) => {
  try {
    const result = await affiliateService.authenticateAffiliate(req.body);
    return res.json({ success: true, ...result });
  } catch (err) {
    return res.status(err.statusCode || 500).json({ error: err.statusCode ? err.message : 'Failed to sign in.' });
  }
};

exports.getDashboard = async (req, res) => {
  try {
    const data = await affiliateService.getAffiliateDashboard(req.affiliate.id);
    return res.json({ success: true, ...data });
  } catch (err) {
    return res.status(err.statusCode || 500).json({ error: err.statusCode ? err.message : 'Failed to load affiliate dashboard.' });
  }
};

exports.requestWithdrawal = async (req, res) => {
  try {
    const result = await affiliateService.requestWithdrawal(req.affiliate.id, req.body.amountInr);
    return res.status(201).json({
      success: true,
      message: `Withdrawal request submitted. It will be transferred after admin approval.`,
      ...result
    });
  } catch (err) {
    return res.status(err.statusCode || 500).json({ error: err.statusCode ? err.message : 'Failed to submit withdrawal request.' });
  }
};

exports.getPublicPreview = async (req, res) => {
  try {
    const preview = await affiliateService.getPublicAffiliatePreview(req.params.code);
    return res.json(preview);
  } catch {
    return res.json({ valid: false });
  }
};

exports.getPublicConfig = (req, res) => {
  return res.json({
    commissionPercent: env.AFFILIATE_COMMISSION_PERCENT,
    minWithdrawalInr: env.AFFILIATE_MIN_WITHDRAWAL_INR,
    firstPurchaseOnly: env.AFFILIATE_FIRST_PURCHASE_ONLY
  });
};

exports.forgotPassword = async (req, res) => {
  try {
    const result = await affiliateService.requestAffiliatePasswordReset({ email: req.body.email });
    return res.json(result);
  } catch (err) {
    if (err.statusCode === 429 && err.retryAfter) {
      res.setHeader('Retry-After', err.retryAfter);
    }
    const status = err.statusCode || 500;
    return res.status(status).json({
      error: status < 500 || err.expose ? err.message : 'Unable to send password reset email right now.'
    });
  }
};

exports.resetPassword = async (req, res) => {
  try {
    const result = await affiliateService.resetAffiliatePassword({
      token: req.body.token,
      newPassword: req.body.password
    });
    return res.json(result);
  } catch (err) {
    const status = err.statusCode || 500;
    return res.status(status).json({
      error: status < 500 ? err.message : 'Failed to reset password. Please try again.'
    });
  }
};
