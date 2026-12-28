import { useEffect, useId, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  ArrowRight,
  CheckCircle2,
  Eye,
  Layers,
  Receipt,
  ShieldCheck,
  Sparkles,
  Users,
  X
} from 'lucide-react';
import { formatInr, formatLongDate, formatShortDate } from '../../../utils/format';

const MAX_SEGMENTS = 20;

const SAMPLE_PLANS = [
  {
    id: 'MENTOR_FREE',
    label: 'Mentor Starter',
    badge: 'Current default',
    amountPaise: 0,
    durationLabel: 'Free forever',
    validUntil: null,
    slotLimit: 5,
    viewsLimit: 500,
    sessionsLimit: 20,
    features: [
      'Up to 5 active mentee slots',
      'Standard Student Mentors directory listing',
      '1:1 real-time mentorship chat & attachments',
      'Email & in-app mentorship request alerts'
    ]
  },
  {
    id: 'MENTOR_GROWTH',
    label: 'Mentor Growth',
    badge: '6 months',
    amountPaise: 149900,
    durationLabel: 'Valid 6 months',
    validUntil: '2027-06-28T00:00:00.000Z',
    slotLimit: 15,
    viewsLimit: 2500,
    sessionsLimit: 75,
    features: [
      'Up to 15 active mentee slots concurrently',
      'Priority ranking in student goal & topic search',
      'Up to 2,500 monthly directory impressions',
      'Priority session analytics & mentee readiness metrics'
    ]
  },
  {
    id: 'MENTOR_PRO',
    label: 'Mentor Pro',
    badge: '12 months',
    featured: true,
    amountPaise: 299900,
    durationLabel: 'Valid 12 months',
    validUntil: '2027-12-28T00:00:00.000Z',
    slotLimit: null,
    viewsLimit: null,
    sessionsLimit: null,
    features: [
      'Unlimited active mentee capacity',
      'Featured Mentor badge across student directory',
      'Unlimited directory impressions & topic spotlights',
      'Dedicated mentor concierge & profile boost'
    ]
  }
];

const INITIAL_SAMPLE_PAYMENTS = [
  {
    id: 'ui-txn-1',
    paidAt: '2026-12-18T10:30:00.000Z',
    label: 'Mentor Growth · 6 Months Pack',
    amount: 149900
  }
];

function CreditMeter({ used, total, barColor = 'bg-[#0167F6]' }) {
  const safeTotal = Math.max(1, total || 1);
  const filled = Math.min(used, safeTotal);
  const label = `${filled} of ${safeTotal} used`;

  if (safeTotal <= MAX_SEGMENTS) {
    return (
      <div
        role="img"
        aria-label={label}
        className="grid gap-1"
        style={{ gridTemplateColumns: `repeat(${safeTotal}, minmax(0, 1fr))` }}
      >
        {Array.from({ length: safeTotal }, (_, index) => (
          <div
            key={index}
            className={`h-2 rounded-full transition-colors ${
              index < filled ? barColor : 'bg-[#E1E5F2] dark:bg-outline-variant'
            }`}
          />
        ))}
      </div>
    );
  }

  const pct = Math.min(100, (filled / safeTotal) * 100);
  return (
    <div role="img" aria-label={label} className="h-2 overflow-hidden rounded-full bg-[#E1E5F2] dark:bg-outline-variant">
      <div className={`h-full rounded-full transition-all duration-300 ${barColor}`} style={{ width: `${pct}%` }} />
    </div>
  );
}

function AllowanceBar({ used, limit, barColor, unlimitedGradient }) {
  if (limit === null) {
    return (
      <div className="h-2 overflow-hidden rounded-full bg-[#E8EEFF] dark:bg-outline-variant">
        <div className={`h-full w-full rounded-full opacity-85 ${unlimitedGradient}`} />
      </div>
    );
  }
  return <CreditMeter used={used} total={limit} barColor={barColor} />;
}

function MentorUpgradeModal({ open, onClose, activePlanId, onSelectPlan }) {
  const titleId = useId();

  useEffect(() => {
    if (!open) return undefined;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const onKeyDown = (event) => {
      if (event.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      document.body.style.overflow = prevOverflow;
    };
  }, [open, onClose]);

  if (!open) return null;

  return createPortal(
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <button
        type="button"
        aria-label="Close upgrade plan modal"
        onClick={onClose}
        className="absolute inset-0 bg-[#0E1B3D]/40 backdrop-blur-[2px] cursor-pointer"
      />

      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        className="relative z-10 flex max-h-[90vh] w-full max-w-[1040px] flex-col overflow-hidden rounded-[16px] border border-[#E1E5F2] dark:border-outline-variant bg-[#F4F6FE] dark:bg-surface-container shadow-2xl"
      >
        <div className="flex items-start justify-between gap-4 border-b border-[#E1E5F2] dark:border-outline-variant bg-white dark:bg-surface-container-lowest px-6 py-4">
          <div className="flex items-center gap-3">
            <span aria-hidden="true" className="flex size-9 shrink-0 items-center justify-center rounded-[10px] bg-[#E8EEFF] text-[#0167F6]">
              <Layers className="size-4" />
            </span>
            <div>
              <h2 id={titleId} className="m-0 text-[18px] font-bold leading-snug text-[#0E1B3D] dark:text-heading">
                Mentor plans &amp; capacity upgrades
              </h2>
              <p className="m-0 text-[13px] text-[#475373] dark:text-slate-400">
                UI preview of mentor tier options — select a plan to preview updated slots and billing state.
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="flex size-8 shrink-0 items-center justify-center rounded-full border border-[#E1E5F2] bg-white text-[#475373] transition-colors hover:bg-[#F4F6FE] hover:text-[#0E1B3D] cursor-pointer"
          >
            <X className="size-4" />
          </button>
        </div>

        <div className="overflow-y-auto p-6">
          <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
            {SAMPLE_PLANS.map((plan) => {
              const isCurrent = plan.id === activePlanId;
              const isFeatured = Boolean(plan.featured);
              return (
                <article
                  key={plan.id}
                  className={`relative flex flex-col justify-between gap-5 overflow-hidden rounded-[14px] bg-white dark:bg-surface-container-lowest p-6 transition-all duration-200 ${
                    isFeatured
                      ? 'border-2 border-[#0167F6] shadow-[0_14px_34px_-22px_rgba(1,103,246,0.45)]'
                      : 'border border-[#E1E5F2] dark:border-outline-variant shadow-[0_10px_28px_-24px_rgba(14,27,61,0.35)]'
                  }`}
                >
                  {isFeatured ? (
                    <span
                      aria-hidden="true"
                      className="absolute inset-x-0 top-0 h-1 bg-[linear-gradient(90deg,#FA91FD_0%,#6378F9_50%,#0167F6_100%)]"
                    />
                  ) : null}

                  <div className="flex flex-col gap-4">
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex flex-col gap-1">
                        <span className="text-[16px] font-bold text-[#0E1B3D] dark:text-heading">{plan.label}</span>
                        <span className="inline-flex w-fit items-center rounded-full bg-[#E8EEFF] px-2.5 py-0.5 text-[11.5px] font-semibold text-[#0167F6]">
                          {plan.badge}
                        </span>
                      </div>
                      {isFeatured ? (
                        <span className="shrink-0 rounded-full bg-[#E8EEFF] px-2.5 py-1 text-[11px] font-bold uppercase tracking-wide text-[#0B3FA8]">
                          Recommended
                        </span>
                      ) : null}
                    </div>

                    <div className="flex items-baseline gap-1.5 border-b border-[#E9EDF8] dark:border-outline-variant pb-4">
                      <span className="text-[32px] font-bold leading-none tracking-tight tabular-nums text-[#0E1B3D] dark:text-heading">
                        {plan.amountPaise === 0 ? 'Free' : formatInr(plan.amountPaise)}
                      </span>
                      {plan.amountPaise > 0 ? (
                        <span className="text-xs font-medium text-[#475373] dark:text-slate-400">
                          INR · one-time
                        </span>
                      ) : null}
                    </div>

                    <ul className="m-0 flex list-none flex-col gap-2.5 p-0 text-[13.5px] text-[#334155] dark:text-slate-300">
                      {plan.features.map((line) => (
                        <li key={line} className="flex items-start gap-2">
                          <CheckCircle2 className="mt-0.5 size-4 shrink-0 text-[#0167F6]" aria-hidden="true" />
                          <span>{line}</span>
                        </li>
                      ))}
                    </ul>
                  </div>

                  <button
                    type="button"
                    disabled={isCurrent}
                    onClick={() => {
                      onSelectPlan(plan);
                      onClose();
                    }}
                    className={`h-11 w-full rounded-[10px] px-4 inline-flex items-center justify-between text-xs font-bold transition-colors ${
                      isCurrent
                        ? 'bg-[#F1F5F9] text-[#64748B] cursor-default'
                        : 'bg-[#0167F6] hover:bg-[#0052C8] text-white cursor-pointer'
                    }`}
                  >
                    <span>{isCurrent ? 'Current plan' : `Preview ${plan.label}`}</span>
                    <ArrowRight className="size-4" aria-hidden="true" />
                  </button>
                </article>
              );
            })}
          </div>
        </div>
      </div>
    </div>,
    document.body
  );
}

/**
 * UI/UX-only Mentor Plan & Billing workspace modeled after Recruiter Billing
 * using Mentor Dashboard mist/cobalt-blue styling and local preview state.
 */
export default function MentorBillingView({ stats, mentees = [], onNotify }) {
  const [activePlanId, setActivePlanId] = useState('MENTOR_FREE');
  const [upgradeOpen, setUpgradeOpen] = useState(false);
  const [payments, setPayments] = useState(INITIAL_SAMPLE_PAYMENTS);

  const currentPlan = SAMPLE_PLANS.find((p) => p.id === activePlanId) || SAMPLE_PLANS[0];
  const usedSlots = Number(stats?.activeMenteesCount) || mentees.length || 0;
  const effectiveSlotLimit =
    currentPlan.id === 'MENTOR_FREE'
      ? Math.max(Number(stats?.maxMentees) || 5, 5)
      : currentPlan.slotLimit;
  const remainingSlots = effectiveSlotLimit === null ? null : Math.max(0, effectiveSlotLimit - usedSlots);

  const viewsUsed = 142;
  const viewsLimit = currentPlan.viewsLimit;
  const sessionsUsed = Number(stats?.completedCount) || 4;
  const sessionsLimit = currentPlan.sessionsLimit;

  const listedMentees = mentees.slice(0, 4);
  const hiddenMenteesCount = Math.max(0, mentees.length - listedMentees.length);

  const handleSelectPreviewPlan = (plan) => {
    setActivePlanId(plan.id);
    if (plan.amountPaise > 0) {
      setPayments((prev) => [
        {
          id: `ui-txn-${Date.now()}`,
          paidAt: new Date().toISOString(),
          label: `${plan.label} (${plan.badge})`,
          amount: plan.amountPaise
        },
        ...prev
      ]);
    }
    onNotify?.(`UI preview updated to ${plan.label} (no live charge or backend update).`);
  };

  return (
    <div className="flex flex-col gap-6">
      {/* Sub-header & Action Controls */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-[14px] border border-[#E1E5F2] dark:border-outline-variant bg-white dark:bg-surface-container-lowest px-5 py-4 shadow-[0_10px_28px_-24px_rgba(14,27,61,0.3)]">
        <div className="flex flex-wrap items-center gap-2.5">
          <p className="m-0 text-sm text-[#475373] dark:text-slate-300">
            Manage your mentee slot capacity, directory reach allowances, and subscription tiers.
          </p>
          <span className="inline-flex items-center rounded-full border border-[#BFDBFE] bg-[#EFF6FF] px-2.5 py-0.5 text-[11px] font-bold text-[#1D4ED8]">
            UI/UX Preview
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <span className="inline-flex items-center gap-1.5 rounded-full border border-[#A7DCC4] bg-[#E3F5EE] px-3 py-1.5 text-xs font-semibold text-[#0B5E41]">
            <ShieldCheck className="size-3.5" aria-hidden="true" />
            Active: {currentPlan.label}
          </span>
          <button
            type="button"
            onClick={() => setUpgradeOpen(true)}
            className="inline-flex h-9 items-center gap-1.5 rounded-[10px] bg-[#0167F6] hover:bg-[#0052C8] px-3.5 text-xs font-bold text-white cursor-pointer transition-colors"
          >
            <Sparkles className="size-3.5" aria-hidden="true" />
            <span>Upgrade plan</span>
          </button>
        </div>
      </div>

      {/* 3-Card Usage Overview Grid (Recruiter Billing style) */}
      <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
        {/* Card 1: Mentee Slots */}
        <section
          aria-labelledby="mentor-slots-title"
          className="relative flex min-w-0 flex-col gap-4 overflow-hidden rounded-[14px] border border-[#E1E5F2] dark:border-outline-variant bg-white dark:bg-surface-container-lowest p-5 shadow-[0_10px_28px_-24px_rgba(14,27,61,0.35)]"
        >
          <span aria-hidden="true" className="absolute inset-x-0 top-0 h-1 bg-[#059669]" />
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-center gap-3">
              <span aria-hidden="true" className="flex size-10 shrink-0 items-center justify-center rounded-[10px] bg-[#E3F5EE] text-[#059669]">
                <Users className="size-5" />
              </span>
              <div>
                <h2 id="mentor-slots-title" className="m-0 text-[15px] font-semibold leading-snug text-[#0E1B3D] dark:text-heading">
                  Mentee slots
                </h2>
                <span className="text-xs text-[#475373] dark:text-slate-400">1 slot per active mentee</span>
              </div>
            </div>
            <span className="shrink-0 rounded-full bg-[#E3F5EE] px-2.5 py-0.5 text-[11.5px] font-semibold text-[#0B5E41]">
              {effectiveSlotLimit === null ? 'Unlimited' : remainingSlots > 0 ? 'Ready' : 'Full'}
            </span>
          </div>

          <div className="flex items-baseline gap-2">
            <span className="text-[34px] font-bold leading-none tabular-nums text-[#0E1B3D] dark:text-heading">
              {effectiveSlotLimit === null ? usedSlots : remainingSlots}
            </span>
            <span className="text-sm text-[#475373] dark:text-slate-400">
              {effectiveSlotLimit === null ? 'active · unlimited' : `of ${effectiveSlotLimit} left`}
            </span>
          </div>

          <AllowanceBar
            used={usedSlots}
            limit={effectiveSlotLimit}
            barColor="bg-[#059669]"
            unlimitedGradient="bg-[linear-gradient(90deg,#059669_0%,#34D399_100%)]"
          />

          <div className="border-t border-[#E9EDF8] dark:border-outline-variant pt-3">
            <div className="mb-2 text-[11.5px] font-semibold uppercase tracking-[0.04em] text-[#475373] dark:text-slate-400">
              Active mentees using slots
            </div>
            <ul aria-label="Active mentees" className="m-0 flex list-none flex-col gap-1.5 p-0 text-[13px]">
              {listedMentees.length === 0 ? (
                <li className="text-[#475373] dark:text-slate-400">No active mentees yet.</li>
              ) : (
                listedMentees.map((reqRow) => (
                  <li key={reqRow.id} className="flex items-center justify-between gap-2">
                    <span className="min-w-0 truncate font-medium text-[#0E1B3D] dark:text-on-surface">
                      {reqRow.student?.name || 'Mentee'}
                    </span>
                    <span className="shrink-0 text-xs tabular-nums text-[#475373] dark:text-slate-400">
                      {formatShortDate(reqRow.respondedAt || reqRow.createdAt)}
                    </span>
                  </li>
                ))
              )}
              {hiddenMenteesCount > 0 ? (
                <li className="text-xs text-[#475373] dark:text-slate-400">and {hiddenMenteesCount} more</li>
              ) : null}
            </ul>
          </div>
        </section>

        {/* Card 2: Directory Visibility */}
        <section
          aria-labelledby="mentor-visibility-title"
          className="relative flex min-w-0 flex-col gap-4 overflow-hidden rounded-[14px] border border-[#E1E5F2] dark:border-outline-variant bg-white dark:bg-surface-container-lowest p-5 shadow-[0_10px_28px_-24px_rgba(14,27,61,0.35)]"
        >
          <span aria-hidden="true" className="absolute inset-x-0 top-0 h-1 bg-[#0167F6]" />
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-center gap-3">
              <span aria-hidden="true" className="flex size-10 shrink-0 items-center justify-center rounded-[10px] bg-[#E8EEFF] text-[#0167F6]">
                <Eye className="size-5" />
              </span>
              <div>
                <h2 id="mentor-visibility-title" className="m-0 text-[15px] font-semibold leading-snug text-[#0E1B3D] dark:text-heading">
                  Directory impressions
                </h2>
                <span className="text-xs text-[#475373] dark:text-slate-400">Student mentor search reach</span>
              </div>
            </div>
            <span className="shrink-0 rounded-full bg-[#E8EEFF] px-2.5 py-0.5 text-[11.5px] font-semibold text-[#0052C8]">
              {viewsLimit === null ? 'Unlimited' : `${Math.max(0, viewsLimit - viewsUsed)} left`}
            </span>
          </div>

          <div className="flex items-baseline gap-2">
            <span className="text-[34px] font-bold leading-none tabular-nums text-[#0E1B3D] dark:text-heading">
              {viewsUsed}
            </span>
            <span className="text-sm text-[#475373] dark:text-slate-400">
              {viewsLimit === null ? 'views · unlimited' : `of ${viewsLimit} this month`}
            </span>
          </div>

          <AllowanceBar
            used={viewsUsed}
            limit={viewsLimit}
            barColor="bg-[#0167F6]"
            unlimitedGradient="bg-[linear-gradient(90deg,#0167F6_0%,#6378F9_100%)]"
          />

          <p className="m-0 border-t border-[#E9EDF8] dark:border-outline-variant pt-3 text-[12.5px] leading-relaxed text-[#475373] dark:text-slate-400">
            Student searches matching your skills and mentorship topics surface your card across the Find Mentors directory.
          </p>
        </section>

        {/* Card 3: Sessions & Active Plans */}
        <section
          aria-labelledby="mentor-plans-title"
          className="relative flex min-w-0 flex-col gap-4 overflow-hidden rounded-[14px] border border-[#E1E5F2] dark:border-outline-variant bg-white dark:bg-surface-container-lowest p-5 shadow-[0_10px_28px_-24px_rgba(14,27,61,0.35)]"
        >
          <span aria-hidden="true" className="absolute inset-x-0 top-0 h-1 bg-[#7B3FD0]" />
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-center gap-3">
              <span aria-hidden="true" className="flex size-10 shrink-0 items-center justify-center rounded-[10px] bg-[#EFE8FB] text-[#5B3FB0]">
                <Sparkles className="size-5" />
              </span>
              <div>
                <h2 id="mentor-plans-title" className="m-0 text-[15px] font-semibold leading-snug text-[#0E1B3D] dark:text-heading">
                  Mentorship cycle
                </h2>
                <span className="text-xs text-[#475373] dark:text-slate-400">Completed sessions &amp; plan</span>
              </div>
            </div>
            <span className="shrink-0 rounded-full bg-[#EFE8FB] px-2.5 py-0.5 text-[11.5px] font-semibold text-[#5B3FB0]">
              {sessionsLimit === null ? 'Unlimited' : `${Math.max(0, sessionsLimit - sessionsUsed)} left`}
            </span>
          </div>

          <div className="flex items-baseline gap-2">
            <span className="text-[34px] font-bold leading-none tabular-nums text-[#0E1B3D] dark:text-heading">
              {sessionsUsed}
            </span>
            <span className="text-sm text-[#475373] dark:text-slate-400">
              {sessionsLimit === null ? 'completed · unlimited' : `of ${sessionsLimit} tracked`}
            </span>
          </div>

          <AllowanceBar
            used={sessionsUsed}
            limit={sessionsLimit}
            barColor="bg-[#7B3FD0]"
            unlimitedGradient="bg-[linear-gradient(90deg,#7B3FD0_0%,#B42FB8_100%)]"
          />

          <div className="border-t border-[#E9EDF8] dark:border-outline-variant pt-3">
            <div className="mb-2 flex items-center gap-1.5 text-[11.5px] font-semibold uppercase tracking-[0.04em] text-[#475373] dark:text-slate-400">
              <Sparkles className="size-3.5 text-[#0167F6]" aria-hidden="true" />
              Active plan
            </div>
            <div className="flex items-center justify-between gap-2 text-[13px]">
              <span className="min-w-0 truncate font-medium text-[#0E1B3D] dark:text-on-surface">
                {currentPlan.label}
              </span>
              <span className="shrink-0 rounded-full bg-[#F4F6FE] px-2.5 py-0.5 text-[11.5px] font-medium text-[#475373]">
                {currentPlan.validUntil ? `until ${formatLongDate(currentPlan.validUntil)}` : currentPlan.durationLabel}
              </span>
            </div>
          </div>
        </section>
      </div>

      {/* Payment History Table Card */}
      <section
        aria-labelledby="mentor-payments-title"
        className="min-w-0 overflow-hidden rounded-[14px] border border-[#E1E5F2] dark:border-outline-variant bg-white dark:bg-surface-container-lowest shadow-[0_10px_28px_-24px_rgba(14,27,61,0.35)]"
      >
        <div className="flex flex-wrap items-center justify-between gap-2 px-6 py-4">
          <div className="flex items-center gap-2.5">
            <span aria-hidden="true" className="flex size-8 items-center justify-center rounded-[8px] bg-[#E8EEFF] text-[#0167F6]">
              <Receipt className="size-4" />
            </span>
            <h2 id="mentor-payments-title" className="m-0 text-base font-bold leading-[1.45] tracking-normal text-[#0E1B3D] dark:text-heading">
              Payment history
            </h2>
          </div>
          <span className="rounded-full bg-[#F4F6FE] px-2.5 py-0.5 text-xs font-semibold tabular-nums text-[#475373]">
            {payments.length} transaction{payments.length === 1 ? '' : 's'}
          </span>
        </div>

        {payments.length === 0 ? (
          <div className="flex flex-col items-center justify-center gap-1.5 border-t border-[#E9EDF8] dark:border-outline-variant px-6 py-8 text-center">
            <span aria-hidden="true" className="flex size-10 items-center justify-center rounded-full bg-[#F4F6FE] text-[#475373]">
              <Receipt className="size-5" />
            </span>
            <p className="m-0 text-sm font-semibold text-[#0E1B3D] dark:text-heading">No payments yet</p>
            <p className="m-0 text-[13px] text-[#475373] dark:text-slate-400">
              Completed plan upgrades will appear here once billing is enabled.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[500px] border-collapse">
              <thead>
                <tr className="text-left text-[11.5px] uppercase tracking-[0.05em] text-[#475373] dark:text-slate-400">
                  <th scope="col" className="border-y border-[#E9EDF8] bg-[#F8FAFC] dark:bg-surface-container py-2.5 px-6 font-semibold">
                    Date
                  </th>
                  <th scope="col" className="border-y border-[#E9EDF8] bg-[#F8FAFC] dark:bg-surface-container py-2.5 px-3 font-semibold">
                    Plan / Item
                  </th>
                  <th scope="col" className="border-y border-[#E9EDF8] bg-[#F8FAFC] dark:bg-surface-container py-2.5 px-3 text-right font-semibold">
                    Amount
                  </th>
                  <th scope="col" className="border-y border-[#E9EDF8] bg-[#F8FAFC] dark:bg-surface-container py-2.5 pl-3 pr-6 text-right font-semibold">
                    Status
                  </th>
                </tr>
              </thead>
              <tbody>
                {payments.map((payment, index) => {
                  const border = index < payments.length - 1 ? 'border-b border-[#E9EDF8] dark:border-outline-variant' : '';
                  return (
                    <tr key={payment.id} className="transition-colors hover:bg-[#F8FAFC] dark:hover:bg-surface-container/50">
                      <td className={`${border} px-6 py-3.5 text-[13.5px] text-[#334155] dark:text-slate-300 tabular-nums`}>
                        {formatLongDate(payment.paidAt)}
                      </td>
                      <td className={`${border} px-3 py-3.5 text-[13.5px] font-semibold text-[#0E1B3D] dark:text-heading`}>
                        {payment.label}
                      </td>
                      <td className={`${border} px-3 py-3.5 text-right text-[13.5px] font-semibold tabular-nums text-[#0E1B3D] dark:text-heading`}>
                        {formatInr(payment.amount)}
                      </td>
                      <td className={`${border} pl-3 pr-6 py-3.5 text-right`}>
                        <span className="inline-flex items-center gap-1 rounded-full bg-[#DCFCE7] px-2.5 py-0.5 text-xs font-semibold text-[#166534]">
                          <CheckCircle2 className="size-3" aria-hidden="true" />
                          Paid
                        </span>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <MentorUpgradeModal
        open={upgradeOpen}
        onClose={() => setUpgradeOpen(false)}
        activePlanId={activePlanId}
        onSelectPlan={handleSelectPreviewPlan}
      />
    </div>
  );
}
