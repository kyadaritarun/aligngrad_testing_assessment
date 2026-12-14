import { getActivityStatus } from '../../../utils/format';

const TONE = {
  online: { pill: 'bg-[#DCFCE7] text-[#166534]', dot: 'bg-[#16A34A]' },
  today: { pill: 'bg-[#E3F1EE] text-[#0B5E41]', dot: 'bg-[#0F7A55]' },
  recent: { pill: 'bg-[#F1F5F9] text-[#334155]', dot: '' },
  inactive: { pill: 'bg-[#F3F4F6] text-[#6B7280]', dot: '' }
};

/**
 * Renders a single non-redundant activity status pill for a candidate:
 * - < 15 min: green dot + "Active now"
 * - Today / Yesterday: mint dot + "Active today" / "Active yesterday"
 * - 2–6 days: neutral "Active N days ago"
 * - 7+ days / never seen: muted "Inactive" (plus last seen detail when `showRelative` is set)
 */
export default function ActiveStatusBadge({ lastActiveAt, showRelative = false, className = '' }) {
  const status = getActivityStatus(lastActiveAt);
  const style = TONE[status.tier];

  return (
    <span className={`inline-flex flex-wrap items-center gap-1.5 ${className}`}>
      <span
        title={status.tooltip}
        className={`inline-flex items-center gap-1.5 rounded-full px-2 py-0.5 text-[11.5px] font-semibold ${style.pill}`}
      >
        {style.dot && <span aria-hidden="true" className={`size-1.5 rounded-full ${style.dot}`} />}
        {status.label}
      </span>
      {showRelative && status.detail && (
        <span className="text-[12.5px] text-[#4B5563]">{status.detail}</span>
      )}
    </span>
  );
}
