const jwt = require('jsonwebtoken');
const env = require('../../config/env');

const affiliateJwtSecret = () => env.AFFILIATE_JWT_SECRET || env.JWT_SECRET;

function signAffiliateToken(affiliate) {
  return jwt.sign(
    { id: affiliate.id, email: affiliate.email, type: 'AFFILIATE' },
    affiliateJwtSecret(),
    { expiresIn: '24h' }
  );
}

function signAffiliateEmailToken(email) {
  return jwt.sign(
    { email: String(email).toLowerCase().trim(), purpose: 'AFFILIATE_EMAIL_VERIFIED' },
    affiliateJwtSecret(),
    { expiresIn: '60m' }
  );
}

function verifyAffiliateEmailToken(token, expectedEmail) {
  if (!token || typeof token !== 'string') return false;
  try {
    const decoded = jwt.verify(token, affiliateJwtSecret());
    return Boolean(
      decoded &&
      decoded.purpose === 'AFFILIATE_EMAIL_VERIFIED' &&
      decoded.email === String(expectedEmail || '').toLowerCase().trim()
    );
  } catch {
    return false;
  }
}

function affiliateAuth(req, res, next) {
  const header = req.headers.authorization;
  if (!header || !header.startsWith('Bearer ')) {
    return res.status(401).json({ error: 'Sign in to your affiliate account to continue.' });
  }
  const token = header.split(' ')[1];
  try {
    const decoded = jwt.verify(token, affiliateJwtSecret());
    if (!decoded || !decoded.id || decoded.type !== 'AFFILIATE') {
      return res.status(401).json({ error: 'Invalid affiliate session. Please sign in again.' });
    }
    req.affiliate = { id: decoded.id, email: decoded.email };
    next();
  } catch {
    return res.status(401).json({ error: 'Session expired. Please sign in again.' });
  }
}

module.exports = {
  signAffiliateToken,
  signAffiliateEmailToken,
  verifyAffiliateEmailToken,
  affiliateAuth
};
