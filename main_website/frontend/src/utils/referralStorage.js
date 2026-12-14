const STORAGE_KEY = 'ag_pending_referral';
const REFERRAL_TTL_MS = 30 * 24 * 60 * 60 * 1000; // 30 days
const REFERRAL_CODE_REGEX = /^[a-z0-9._-]{2,60}$/;

export function normalizeReferralCode(rawCode) {
  if (!rawCode || typeof rawCode !== 'string') return null;
  const cleaned = rawCode.trim().replace(/^@+/, '').toLowerCase();
  return REFERRAL_CODE_REGEX.test(cleaned) ? cleaned : null;
}

export function storeReferralCode(rawCode) {
  if (typeof window === 'undefined') return null;
  const code = normalizeReferralCode(rawCode);
  if (!code) return null;
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify({ code, savedAt: Date.now() }));
  } catch {
    // Ignore storage quota / private mode restrictions.
  }
  return code;
}

export function getStoredReferralCode() {
  if (typeof window === 'undefined') return null;
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    const code = normalizeReferralCode(parsed?.code);
    if (!code || !parsed?.savedAt || (Date.now() - parsed.savedAt) > REFERRAL_TTL_MS) {
      window.localStorage.removeItem(STORAGE_KEY);
      return null;
    }
    return code;
  } catch {
    return null;
  }
}

export function captureReferralFromUrl() {
  if (typeof window === 'undefined') return null;
  try {
    const params = new URLSearchParams(window.location.search);
    const fromUrl = normalizeReferralCode(params.get('ref'));
    if (fromUrl) {
      return storeReferralCode(fromUrl);
    }
  } catch {
    // Malformed search string; fall back cleanly.
  }
  return getStoredReferralCode();
}

export function clearStoredReferralCode() {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.removeItem(STORAGE_KEY);
  } catch {
    // Ignore storage restrictions.
  }
}
