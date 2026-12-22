const {
  readVisitorAttribution,
  trackVisitorAttribution,
  clearVisitorAttribution
} = require('./visitorAttribution.service');

exports.trackAttribution = async (req, res) => {
  try {
    const { affiliateCode, referralCode } = req.body || {};
    const result = await trackVisitorAttribution(req, res, { affiliateCode, referralCode });
    return res.json({ success: true, ...result });
  } catch (err) {
    console.error('[Attribution] track failed:', err.message);
    return res.status(500).json({ error: 'Unable to record attribution right now.' });
  }
};

exports.getCurrentAttribution = async (req, res) => {
  try {
    const { affiliateCode, referralCode } = await readVisitorAttribution(req);
    return res.json({ success: true, affiliateCode, referralCode });
  } catch (err) {
    console.error('[Attribution] read failed:', err.message);
    return res.status(500).json({ error: 'Unable to read attribution.' });
  }
};

exports.clearAttribution = async (req, res) => {
  try {
    await clearVisitorAttribution(req, res);
    return res.json({ success: true, cleared: true });
  } catch (err) {
    console.error('[Attribution] clear failed:', err.message);
    return res.status(500).json({ error: 'Unable to clear attribution.' });
  }
};
