import { formatDate, plural } from './format.js';

export const ONLINE_NOW_MS = 15 * 60 * 1000;
export const ACTIVE_DAYS = 7;
const DAY_MS = 24 * 60 * 60 * 1000;

export const activityTimeOf = (iso) => {
  const time = Date.parse(iso);
  return Number.isNaN(time) ? null : time;
};

/** True when `record.lastActiveAt` falls within the last `days` days (default 7). */
export function isRecentlyActive(record, now = Date.now(), days = ACTIVE_DAYS) {
  const time = activityTimeOf(record?.lastActiveAt);
  return time !== null && now - time <= days * DAY_MS;
}

/**
 * When someone last used the portal, in words: "Active in the last hour", "Active 3 hours ago",
 * "Active yesterday", "Active 5 days ago", "Last active 2 Oct 2026", or "Not seen yet".
 */
export function lastActiveText(value, now = Date.now()) {
  const time = activityTimeOf(value);
  if (time === null) return 'Not seen yet';
  const hours = Math.floor(Math.max(0, now - time) / (60 * 60 * 1000));
  if (hours < 1) return 'Active in the last hour';
  if (hours < 24) return `Active ${plural(hours, 'hour')} ago`;
  const days = Math.floor(hours / 24);
  if (days === 1) return 'Active yesterday';
  if (days < 30) return `Active ${days} days ago`;
  return `Last active ${formatDate(value)}`;
}

/**
 * 3-tier Last Seen metadata for Candidates table & drawer:
 * - online   (< 15 min): "Active now"
 * - today    (same day / yesterday): "Active today" / "Active yesterday"
 * - recent   (2–6 days): "Active N days ago"
 * - inactive (7+ days or null): "Inactive" / "Not seen yet"
 */
export function getLastSeenMeta(value, now = Date.now()) {
  const time = activityTimeOf(value);
  if (time === null) {
    return { tier: 'inactive', label: 'Not seen yet', detail: 'Not seen yet' };
  }
  const diffMs = Math.max(0, now - time);
  const days = Math.floor(diffMs / DAY_MS);

  if (diffMs < ONLINE_NOW_MS) {
    return { tier: 'online', label: 'Active now', detail: 'Active just now' };
  }
  if (days < ACTIVE_DAYS) {
    const label = days === 0 ? 'Active today' : days === 1 ? 'Active yesterday' : `Active ${days} days ago`;
    const tier = days <= 1 ? 'today' : 'recent';
    return { tier, label, detail: label };
  }
  const seen = days < 30 ? `Last seen ${days} days ago` : `Last seen ${formatDate(value)}`;
  return { tier: 'inactive', label: 'Inactive', detail: seen };
}
