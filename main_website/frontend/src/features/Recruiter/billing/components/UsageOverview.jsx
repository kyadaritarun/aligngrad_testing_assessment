import { Briefcase, Download, Eye, Sparkles } from 'lucide-react';
import { formatLongDate, formatShortDate } from '../../../../utils/format';
import { CARD, MUTED } from '../../components/accountStyles';

const MAX_LISTED_JOBS = 5;
const MAX_SEGMENTS = 20;

const TONES = {
  mint: { bar: 'bg-[#2FB594]', tile: 'bg-[#DDF4EE] text-[#0B6B55]', pill: 'bg-[#E3F1EE] text-[#023836]' },
  blue: { bar: 'bg-[#0167F6]', tile: 'bg-[#E7EDFF] text-[#0052C8]', pill: 'bg-[#E7EDFF] text-[#0052C8]' },
  violet: { bar: 'bg-[#7B3FD0]', tile: 'bg-[#EFE8FB] text-[#5B3FB0]', pill: 'bg-[#EFE8FB] text-[#5B3FB0]' }
};

function CreditMeter({ used, total, barColor = 'bg-[#023836]' }) {
  const filled = Math.min(used, total);
  const label = `${filled} of ${total} used`;
  if (total > 0 && total <= MAX_SEGMENTS) {
    return (
      <div role="img" aria-label={label} className="grid gap-1" style={{ gridTemplateColumns: `repeat(${total}, minmax(0, 1fr))` }}>
        {Array.from({ length: total }, (_, index) => (
          <div key={index} className={`h-2 rounded-full transition-colors ${index < filled ? barColor : 'bg-[#E4E6EA]'}`} />
        ))}
      </div>
    );
  }
  const pct = total > 0 ? Math.min(100, (filled / total) * 100) : 0;
  return (
    <div role="img" aria-label={label} className="h-2 overflow-hidden rounded-full bg-[#E4E6EA]">
      <div className={`h-full rounded-full transition-all duration-300 ${barColor}`} style={{ width: `${pct}%` }} />
    </div>
  );
}

function AllowanceBar({ used, limit, barColor }) {
  if (limit === null) {
    return (
      <div className="h-2 overflow-hidden rounded-full bg-[#DDF4EE]">
        <div className="h-full w-full rounded-full bg-[linear-gradient(90deg,#0F7A55_0%,#2FB594_100%)] opacity-80" />
      </div>
    );
  }
  return <CreditMeter used={used} total={Math.max(1, limit)} barColor={barColor} />;
}

/**
 * Top 3 usage cards: Job Credits, Profile Views, and Profile & Resume Downloads
 * (plus Active Plans summary), styled consistently with Dashboard MetricCards.
 */
export default function UsageOverview({ quota, jobs, allowance, plans }) {
  const listed = jobs.slice(0, MAX_LISTED_JOBS);
  const hidden = jobs.length - listed.length;
  const views = allowance?.profileViews;
  const downloads = allowance?.profileDownloads;

  return (
    <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
      {/* Job Credits Card */}
      <section aria-labelledby="credits-title" className={`${CARD} relative flex min-w-0 flex-col gap-4 overflow-hidden p-5 shadow-[0_10px_28px_-24px_rgba(2,56,54,0.45)] transition-colors hover:border-[#CBD5E1]`}>
        <span aria-hidden="true" className={`absolute inset-x-0 top-0 h-1 ${TONES.mint.bar}`} />
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-3">
            <span aria-hidden="true" className={`flex size-10 shrink-0 items-center justify-center rounded-[10px] ${TONES.mint.tile}`}>
              <Briefcase className="size-5" />
            </span>
            <div>
              <h2 id="credits-title" className="m-0 text-[15px] leading-snug text-[#023836]">
                <span className="font-semibold">Job credits</span>
              </h2>
              <span className={`text-xs ${MUTED}`}>1 credit per published job</span>
            </div>
          </div>
          <span className={`shrink-0 rounded-full px-2.5 py-0.5 text-[11.5px] font-semibold ${TONES.mint.pill}`}>
            {quota.remainingJobs > 0 ? 'Ready' : 'Empty'}
          </span>
        </div>

        <div className="flex items-baseline gap-2">
          <span className="text-[34px] font-bold leading-none tabular-nums text-[#023836]">{quota.remainingJobs}</span>
          <span className={`text-sm ${MUTED}`}>of {quota.jobPostingQuota} left</span>
        </div>

        <CreditMeter used={quota.totalJobs} total={quota.jobPostingQuota} barColor="bg-[#023836]" />

        <div className="border-t border-[#EEF0F3] pt-3">
          <div className={`mb-2 text-[11.5px] font-semibold uppercase tracking-[0.04em] ${MUTED}`}>
            Recent jobs using credits
          </div>
          <ul aria-label="Jobs using a credit" className="m-0 flex list-none flex-col gap-1.5 p-0 text-[13px]">
            {listed.length === 0 && <li className={MUTED}>No jobs posted yet.</li>}
            {listed.map((job) => (
              <li key={job.id} className="flex items-center justify-between gap-2">
                <span className="min-w-0 truncate font-medium text-[#023836]">{job.title}</span>
                <span className={`shrink-0 text-xs tabular-nums ${MUTED}`}>{formatShortDate(job.createdAt)}</span>
              </li>
            ))}
            {hidden > 0 && <li className={`text-xs ${MUTED}`}>and {hidden} more</li>}
          </ul>
        </div>
      </section>

      {/* Profile Views Card */}
      {views && (
        <section aria-labelledby="views-title" className={`${CARD} relative flex min-w-0 flex-col gap-4 overflow-hidden p-5 shadow-[0_10px_28px_-24px_rgba(2,56,54,0.45)] transition-colors hover:border-[#CBD5E1]`}>
          <span aria-hidden="true" className={`absolute inset-x-0 top-0 h-1 ${TONES.blue.bar}`} />
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-center gap-3">
              <span aria-hidden="true" className={`flex size-10 shrink-0 items-center justify-center rounded-[10px] ${TONES.blue.tile}`}>
                <Eye className="size-5" />
              </span>
              <div>
                <h2 id="views-title" className="m-0 text-[15px] leading-snug text-[#023836]">
                  <span className="font-semibold">Profiles opened</span>
                </h2>
                <span className={`text-xs ${MUTED}`}>Candidate search &amp; sourcing</span>
              </div>
            </div>
            <span className={`shrink-0 rounded-full px-2.5 py-0.5 text-[11.5px] font-semibold ${TONES.blue.pill}`}>
              {views.limit === null ? 'Unlimited' : `${Math.max(0, views.limit - views.used)} left`}
            </span>
          </div>

          <div className="flex items-baseline gap-2">
            <span className="text-[34px] font-bold leading-none tabular-nums text-[#023836]">{views.used}</span>
            <span className={`text-sm ${MUTED}`}>
              {views.limit === null ? 'opened · unlimited' : `of ${views.limit} used`}
            </span>
          </div>

          <AllowanceBar used={views.used} limit={views.limit} barColor="bg-[#0167F6]" />

          <p className={`m-0 border-t border-[#EEF0F3] pt-3 text-[12.5px] leading-relaxed ${MUTED}`}>
            Your own job and gig applicants never count against your limit. Re-opening the same candidate profile is always free.
          </p>
        </section>
      )}

      {/* Downloads & Active Plans Card */}
      {downloads && (
        <section aria-labelledby="downloads-title" className={`${CARD} relative flex min-w-0 flex-col gap-4 overflow-hidden p-5 shadow-[0_10px_28px_-24px_rgba(2,56,54,0.45)] transition-colors hover:border-[#CBD5E1]`}>
          <span aria-hidden="true" className={`absolute inset-x-0 top-0 h-1 ${TONES.violet.bar}`} />
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-center gap-3">
              <span aria-hidden="true" className={`flex size-10 shrink-0 items-center justify-center rounded-[10px] ${TONES.violet.tile}`}>
                <Download className="size-5" />
              </span>
              <div>
                <h2 id="downloads-title" className="m-0 text-[15px] leading-snug text-[#023836]">
                  <span className="font-semibold">Resumes &amp; exports</span>
                </h2>
                <span className={`text-xs ${MUTED}`}>PDF resumes + Excel downloads</span>
              </div>
            </div>
            <span className={`shrink-0 rounded-full px-2.5 py-0.5 text-[11.5px] font-semibold ${TONES.violet.pill}`}>
              {downloads.limit === null ? 'Unlimited' : `${Math.max(0, downloads.limit - downloads.used)} left`}
            </span>
          </div>

          <div className="flex items-baseline gap-2">
            <span className="text-[34px] font-bold leading-none tabular-nums text-[#023836]">{downloads.used}</span>
            <span className={`text-sm ${MUTED}`}>
              {downloads.limit === null ? 'downloaded · unlimited' : `of ${downloads.limit} used`}
            </span>
          </div>

          <AllowanceBar used={downloads.used} limit={downloads.limit} barColor="bg-[#7B3FD0]" />

          <div className="border-t border-[#EEF0F3] pt-3">
            <div className={`mb-2 flex items-center gap-1.5 text-[11.5px] font-semibold uppercase tracking-[0.04em] ${MUTED}`}>
              <Sparkles className="size-3.5 text-[#0F7A55]" aria-hidden="true" />
              Active plans
            </div>
            {plans.length === 0 ? (
              <span className={`text-[13px] ${MUTED}`}>Free tier allowance active</span>
            ) : (
              <div className="flex flex-col gap-1.5 text-[13px]">
                {plans.map((plan, index) => (
                  <div key={`${plan.label}-${index}`} className="flex items-center justify-between gap-2">
                    <span className="min-w-0 truncate font-medium text-[#023836]">{plan.label}</span>
                    <span className={`shrink-0 rounded-full bg-[#F4F8F6] px-2 py-0.5 text-[11.5px] font-medium ${MUTED}`}>
                      {plan.validUntil ? `until ${formatLongDate(plan.validUntil)}` : 'No end date'}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </section>
      )}
    </div>
  );
}
