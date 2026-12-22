import { apiFetch, userMessage } from '../../services/apiClient';

const TOKEN_KEY = 'aligngrad_affiliate_token';

export function getAffiliateToken() {
  try {
    return localStorage.getItem(TOKEN_KEY) || null;
  } catch {
    return null;
  }
}

export function setAffiliateToken(token) {
  try {
    if (token) localStorage.setItem(TOKEN_KEY, token);
    else localStorage.removeItem(TOKEN_KEY);
  } catch {
    // Ignore storage errors
  }
}

export function clearAffiliateToken() {
  setAffiliateToken(null);
}

async function readJsonResponse(res) {
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const err = new Error(userMessage(data, 'Request failed. Please try again.'));
    err.status = res.status;
    err.data = data;
    throw err;
  }
  return data;
}

export async function fetchAffiliateConfig() {
  const res = await apiFetch('/affiliates/config');
  return readJsonResponse(res);
}

export async function previewAffiliateCode(code) {
  const res = await apiFetch(`/affiliates/public/${encodeURIComponent(code)}`);
  return readJsonResponse(res);
}

export async function sendAffiliateEmailOtp({ email, name }) {
  const res = await apiFetch('/affiliates/email/send-otp', {
    method: 'POST',
    json: { email: String(email || '').trim().toLowerCase(), name }
  });
  return readJsonResponse(res);
}

export async function verifyAffiliateEmailOtp({ email, otp }) {
  const res = await apiFetch('/affiliates/email/verify-otp', {
    method: 'POST',
    json: { email: String(email || '').trim().toLowerCase(), otp: String(otp || '').trim() }
  });
  return readJsonResponse(res);
}

export async function submitAffiliateApplication(formData) {
  // Do not pass token option so affiliate auth errors never fire main Student/Recruiter logout
  const res = await apiFetch('/affiliates/apply', {
    method: 'POST',
    body: formData
  });
  return readJsonResponse(res);
}

export async function loginAffiliate({ email, password }) {
  const res = await apiFetch('/affiliates/login', {
    method: 'POST',
    json: { email, password }
  });
  return readJsonResponse(res);
}

export async function fetchAffiliateDashboard(affiliateToken) {
  const res = await apiFetch('/affiliates/me', {
    headers: { Authorization: `Bearer ${affiliateToken}` }
  });
  return readJsonResponse(res);
}

export async function requestAffiliateWithdrawal(affiliateToken, amountInr) {
  const res = await apiFetch('/affiliates/withdrawals', {
    method: 'POST',
    headers: { Authorization: `Bearer ${affiliateToken}` },
    json: { amountInr }
  });
  return readJsonResponse(res);
}
