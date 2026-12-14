const referralService = require('./referral.service');

/**
 * GET /api/referrals/preview/:code
 * Public check for whether a referral link (?ref=<username>) resolves to an active student.
 */
exports.previewReferralCode = async (req, res) => {
  try {
    const preview = await referralService.getReferralPreview(req.params.code);
    res.json(preview);
  } catch (err) {
    console.error('[Referral] preview failed:', err);
    res.status(500).json({ error: 'Unable to validate referral code right now.' });
  }
};

/**
 * GET /api/student/referrals
 * Returns the authenticated student's wallet balance, .env reward rules, referred friends, and ledger.
 */
exports.getStudentReferrals = async (req, res) => {
  try {
    if (req.user?.role !== 'STUDENT') {
      return res.status(403).json({ error: 'Referral wallet is available for student accounts only.' });
    }
    const dashboard = await referralService.getStudentReferralDashboard(req.user.id);
    res.json(dashboard);
  } catch (err) {
    console.error('[Referral] dashboard fetch failed:', err);
    res.status(500).json({ error: 'Server error loading referral wallet' });
  }
};
