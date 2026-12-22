const REFERRAL_CODE_REGEX = /^[a-z0-9._-]{2,60}$/;

export function normalizeReferralCode(rawCode) {
  if (!rawCode || typeof rawCode !== 'string') return null;
  const cleaned = rawCode.trim().replace(/^@+/, '').toLowerCase();
  return REFERRAL_CODE_REGEX.test(cleaned) ? cleaned : null;
}

/** Reads `?ref=` from the current URL only (persistence lives in PostgreSQL + HttpOnly cookie). */
export function readReferralFromUrl() {
  if (typeof window === 'undefined') return null;
  try {
    const params = new URLSearchParams(window.location.search);
    return normalizeReferralCode(params.get('ref') || params.get('referral'));
  } catch {
    return null;
  }
}
