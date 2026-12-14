// Display formatters shared by recruiter account pages.

/** "₹2,500" for an amount in paise. */
export function formatInr(paise) {
  if (!Number.isFinite(paise)) return '';
  return `₹${(paise / 100).toLocaleString('en-IN', { maximumFractionDigits: 2 })}`;
}

const toDate = (value) => {
  if (!value) return null;
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? null : date;
};

/** "7 Nov" in the current year, "7 Nov 2025" otherwise; '' for a missing date. */
export function formatShortDate(value) {
  const date = toDate(value);
  if (!date) return '';
  const sameYear = date.getFullYear() === new Date().getFullYear();
  return date.toLocaleDateString('en-GB', { day: 'numeric', month: 'short', ...(sameYear ? {} : { year: 'numeric' }) });
}

/**
 * How long a plan lasts (Package.durationMonths): "1 month", "6 months", or for none "For life"
 * (candidate plans) / "No end date" (recruiter plans).
 */
export function planLengthText(months, role = 'STUDENT') {
  if (months === null || months === undefined) return role === 'STUDENT' ? 'For life' : 'No end date';
  return months === 1 ? '1 month' : `${months} months`;
}

/** "31 Oct 2026"; '' for a missing date. */
export function formatLongDate(value) {
  const date = toDate(value);
  return date ? date.toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' }) : '';
}

/** Candidates seen within 15 min are "Active now"; within 7 days are recently active; 7+ days or unseen are "Inactive". */
export const ONLINE_NOW_MS = 15 * 60 * 1000;
export const ACTIVE_STUDENT_DAYS = 7;

export function isRecentlyActive(value, days = ACTIVE_STUDENT_DAYS, now = new Date()) {
  const date = toDate(value);
  if (!date) return false;
  const diffDays = Math.max(0, Math.floor((now - date) / 86400000));
  return diffDays < days;
}

/**
 * 3-tier activity status for Recruiter views:
 * - online   (< 15 min): "Active now"
 * - recent   (< 7 days): "Active today" / "Active yesterday" / "Active N days ago"
 * - inactive (7+ days or null): "Inactive" with `detail` ("Last active N days ago" / "Not active recently")
 */
export function getActivityStatus(value, now = new Date()) {
  const date = toDate(value);
  if (!date) {
    return { tier: 'inactive', label: 'Inactive', detail: 'Not active recently', tooltip: 'Not active recently' };
  }
  const nowMs = now instanceof Date ? now.getTime() : Number(now);
  const diffMs = Math.max(0, nowMs - date.getTime());
  const days = Math.floor(diffMs / 86400000);
  const exact = date.toLocaleString('en-GB', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });

  if (diffMs < ONLINE_NOW_MS) {
    return { tier: 'online', label: 'Active now', detail: '', tooltip: `Active just now (${exact})` };
  }
  if (days < ACTIVE_STUDENT_DAYS) {
    const label = days === 0 ? 'Active today' : days === 1 ? 'Active yesterday' : `Active ${days} days ago`;
    const tier = days <= 1 ? 'today' : 'recent';
    return { tier, label, detail: '', tooltip: `${label} (${exact})` };
  }
  const detail = days < 30 ? `Last active ${days} days ago` : `Last active ${formatShortDate(date)}`;
  return { tier: 'inactive', label: 'Inactive', detail, tooltip: `${detail} (${exact})` };
}

/**
 * When someone last used AlignGrad (User.lastActiveAt): "Active today", "Active yesterday",
 * "Active 3 days ago", or "Active on 2 Oct" after a month. '' when never seen.
 */
export function lastActiveText(value, now = new Date()) {
  const date = toDate(value);
  if (!date) return '';
  const days = Math.max(0, Math.floor((now - date) / 86400000));
  if (days === 0) return 'Active today';
  if (days === 1) return 'Active yesterday';
  if (days < 30) return `Active ${days} days ago`;
  return `Active on ${formatShortDate(date)}`;
}
