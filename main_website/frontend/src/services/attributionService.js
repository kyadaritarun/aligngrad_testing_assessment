import { apiFetch } from './apiClient';
import { readAffiliateFromUrl } from '../utils/affiliateStorage';
import { readReferralFromUrl } from '../utils/referralStorage';

/**
 * Syncs ?aff= / ?ref= attribution with PostgreSQL via an HttpOnly signed cookie (no localStorage).
 * If URL contains ?aff= or ?ref=, persists them to DB first; otherwise reads active DB attribution.
 */
export async function syncAttributionWithServer({
  affiliateCode = readAffiliateFromUrl(),
  referralCode = readReferralFromUrl()
} = {}) {
  try {
    if (affiliateCode || referralCode) {
      const res = await apiFetch('/attribution/track', {
        method: 'POST',
        json: {
          ...(affiliateCode ? { affiliateCode } : {}),
          ...(referralCode ? { referralCode } : {})
        }
      });
      if (!res.ok) return { affiliateCode: affiliateCode || null, referralCode: referralCode || null };
      return await res.json();
    }

    const res = await apiFetch('/attribution/current', { method: 'GET' });
    if (!res.ok) return { affiliateCode: null, referralCode: null };
    return await res.json();
  } catch {
    return {
      affiliateCode: affiliateCode || null,
      referralCode: referralCode || null
    };
  }
}

export async function clearServerAttribution() {
  try {
    await apiFetch('/attribution/current', { method: 'DELETE' });
  } catch {
    // Non-fatal cleanup failure
  }
}
