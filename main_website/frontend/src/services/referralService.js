import { apiFetch } from './apiClient';

/**
 * Validate a ?ref=<code> link on the candidate signup page before registration.
 */
export async function previewReferralCode(code) {
  const clean = encodeURIComponent(String(code || '').trim().toLowerCase());
  if (!clean) return { valid: false };
  const res = await apiFetch(`/referrals/preview/${clean}`, { method: 'GET' });
  if (!res.ok) return { valid: false };
  return res.json();
}

/**
 * Fetch the signed-in student's referral wallet, .env reward config, referred friends, and ledger.
 */
export async function getStudentReferrals(token) {
  const res = await apiFetch('/student/referrals', { token, method: 'GET' });
  const body = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(body.error || 'Failed to load referral wallet');
  }
  return body;
}
