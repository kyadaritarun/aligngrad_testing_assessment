import { CANDIDATE_URL, LANDING_URL, RECRUITER_URL } from '../config';

export function normalizeAffiliateCode(value) {
  if (!value || typeof value !== 'string') return '';
  return value.trim().replace(/[^a-zA-Z0-9_-]/g, '').toUpperCase().slice(0, 40);
}

/** Reads `?aff=` from the current URL only (persistence lives in PostgreSQL + HttpOnly cookie). */
export function readAffiliateFromUrl() {
  try {
    const params = new URLSearchParams(window.location.search);
    const fromUrl = params.get('aff') || params.get('affiliate');
    return normalizeAffiliateCode(fromUrl) || null;
  } catch {
    return null;
  }
}

function isLocalBrowserHost() {
  if (typeof window === 'undefined') return true;
  const h = window.location.hostname.toLowerCase();
  return h === 'localhost' || h === '127.0.0.1' || h === '[::1]';
}

export function buildAffiliateShareUrl(affiliateCode) {
  const code = normalizeAffiliateCode(affiliateCode);
  const origin = isLocalBrowserHost()
    ? window.location.origin
    : (LANDING_URL || window.location.origin);
  return `${origin.replace(/\/+$/, '')}/join${code ? `?aff=${encodeURIComponent(code)}` : ''}`;
}

export function buildAffiliatePortalHref(portal, action, affiliateCode) {
  const path = `/${portal}/${action}`;
  const code = normalizeAffiliateCode(affiliateCode);
  const qs = code ? `?aff=${encodeURIComponent(code)}` : '';
  const targetOrigin = portal === 'recruiter' ? RECRUITER_URL : CANDIDATE_URL;

  if (!isLocalBrowserHost() && targetOrigin) {
    return `${targetOrigin.replace(/\/+$/, '')}${path}${qs}`;
  }
  return `${path}${qs}`;
}
