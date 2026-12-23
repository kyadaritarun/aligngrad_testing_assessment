import { useEffect, useId, useState } from 'react';
import { createPortal } from 'react-dom';
import { ArrowRight, CheckCircle2, Layers, Sparkles, Wallet, X } from 'lucide-react';
import PaymentModal from '../../../../components/PaymentModal';
import { userMessage } from '../../../../services/apiClient';
import { getPaymentPlanStatus } from '../../../../services/paymentService';
import { formatInr, formatLongDate, planLengthText } from '../../../../utils/format';
import { FREE_PLAN_GIG_LIMIT, FREE_PLAN_JOB_LIMIT } from '../../../../utils/jobAccess';
import { MUTED } from '../profileTheme';
import { ErrorBanner, Spinner } from '../ui';

function applyLimitLine(limit, nounSingular, nounPlural) {
  if (limit === null || limit === undefined) return `Unlimited ${nounPlural}`;
  if (limit === 0) return `No ${nounPlural} included`;
  return `Up to ${limit} ${limit === 1 ? nounSingular : nounPlural}`;
}

function studentPlanFeatures(offer) {
  const durationLine = offer.durationMonths
    ? `Active for ${planLengthText(offer.durationMonths, 'STUDENT')}`
    : 'Lifetime Pro access (no expiry)';
  return [
    'Full access to all open jobs & gigs',
    applyLimitLine(offer.jobApplyLimit, 'job application', 'job applications'),
    applyLimitLine(offer.gigApplyLimit, 'gig pitch', 'gig pitches'),
    'Verified badges shown to recruiters',
    durationLine
  ];
}

function FreePlanCard({ isPro, freePlan, studentAllowance }) {
  const jobUsed = studentAllowance?.jobApply?.used ?? 0;
  const gigUsed = studentAllowance?.gigApply?.used ?? 0;
  const jobLimit = freePlan?.jobApplyLimit ?? null;
  const gigLimit = freePlan?.gigApplyLimit ?? null;

  const freeFeatures = [
    'Skill tests & verified scores',
    `Top ${FREE_PLAN_JOB_LIMIT} matched jobs & top ${FREE_PLAN_GIG_LIMIT} gigs`,
    jobLimit !== null
      ? isPro
        ? `${applyLimitLine(jobLimit, 'job application', 'job applications')} included`
        : `${applyLimitLine(jobLimit, 'job application', 'job applications')} (${jobUsed}/${jobLimit} used)`
      : 'Apply, pitch & track interviews',
    ...(gigLimit !== null
      ? [
          isPro
            ? `${applyLimitLine(gigLimit, 'gig pitch', 'gig pitches')} included`
            : `${applyLimitLine(gigLimit, 'gig pitch', 'gig pitches')} (${gigUsed}/${gigLimit} used)`
        ]
      : [])
  ];

  return (
    <article className="relative flex flex-col justify-between gap-4 rounded-[14px] border border-[#E4E6EA] bg-[#F8FAFC] p-5">
      <div className="flex flex-col gap-3.5">
        <div className="flex items-start justify-between gap-2">
          <div className="flex flex-col gap-1">
            <span className="text-[15.5px] font-bold text-[#023836]">{freePlan?.label || 'Free'}</span>
            <span className="inline-flex w-fit items-center rounded-full bg-white px-2.5 py-0.5 text-[11px] font-semibold text-[#4B5563] border border-[#E4E6EA]">
              Always free
            </span>
          </div>
        </div>

        <div className="flex items-baseline gap-1.5 border-b border-[#E4E6EA] pb-3.5">
          <span className="text-[30px] font-bold leading-none tracking-tight tabular-nums text-[#023836]">
            ₹0
          </span>
          <span className={`text-xs font-medium ${MUTED}`}>forever</span>
        </div>

        <ul className="m-0 flex list-none flex-col gap-2 p-0 text-[13px] text-[#374151]">
          {freeFeatures.map((line) => (
            <li key={line} className="flex items-start gap-2">
              <CheckCircle2 className="mt-0.5 size-4 shrink-0 text-[#0F7A55]" aria-hidden="true" />
              <span>{line}</span>
            </li>
          ))}
        </ul>
      </div>

      <span className="inline-flex h-10 w-full items-center justify-center rounded-[8px] border border-[#D5D9E0] bg-white px-4 text-xs font-semibold text-[#4B5563]">
        {isPro ? 'Included' : 'Your current plan'}
      </span>
    </article>
  );
}

/**
 * Student Pro plan picker — styled identically to Recruiter's UpgradePlanModal,
 * showing the Free plan alongside every active Student Pro tier.
 * Clicking "Buy" opens PaymentModal (with coupon code box & Razorpay checkout).
 */
export default function StudentProDialog({ token, user, profile, notice = '', onUpgraded, onClose }) {
  const titleId = useId();
  const [status, setStatus] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [buying, setBuying] = useState(null);

  useEffect(() => {
    let alive = true;
    getPaymentPlanStatus(token)
      .then((data) => alive && setStatus(data))
      .catch((err) => alive && setError(userMessage(err, 'We couldn’t load the Student Pro plans. Please try again.')))
      .finally(() => alive && setLoading(false));
    return () => {
      alive = false;
    };
  }, [token]);

  useEffect(() => {
    if (buying) return undefined;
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
  }, [buying, onClose]);

  const offers = Array.isArray(status?.offers) ? status.offers : [];
  const currentPlans = Array.isArray(status?.currentPlans) ? status.currentPlans : [];
  const activePlanCodes = new Set(currentPlans.map((p) => p.planType).filter(Boolean));
  const activePlanLabels = [...new Set(currentPlans.map((p) => p.label).filter(Boolean))];
  const isPro = status ? Boolean(status.isPremium) : profile?.plan === 'PREMIUM';
  const walletBalance = Math.max(0, Number(status?.walletBalance ?? 0));
  const proUntil = isPro ? status?.planExpiresAt || null : null;
  const proForLife = Boolean(status && isPro && !proUntil);
  const activePlanDisplay = activePlanLabels.length > 0
    ? activePlanLabels.join(' + ')
    : profile?.activePlanLabel || 'Student Pro';

  const subtitle = proForLife
    ? 'Every job and gig is open to you, for life.'
    : proUntil
      ? `Active until ${formatLongDate(proUntil)} — extending below adds time onto this date and increases your applications.`
      : 'Choose any plan below to continue with instant Razorpay checkout (and apply a coupon code).';

  const totalCards = 1 + offers.length;
  const gridCols = totalCards <= 2
    ? 'grid-cols-1 md:grid-cols-2'
    : totalCards === 3
      ? 'grid-cols-1 md:grid-cols-3'
      : 'grid-cols-1 sm:grid-cols-2 lg:grid-cols-4';

  const portalTarget = typeof document !== 'undefined' ? (document.getElementById('root') || document.body) : null;
  if (!portalTarget) return null;

  return createPortal(
    <>
      {!buying && (
        <div className="fixed inset-0 z-[90] flex items-center justify-center p-4">
          <button
            type="button"
            aria-label="Close Student Pro plans popup"
            onClick={onClose}
            className="absolute inset-0 bg-[#023836]/40 backdrop-blur-[2px]"
          />

          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby={titleId}
            className="relative z-10 flex max-h-[90vh] w-full max-w-[1160px] flex-col overflow-hidden rounded-[16px] border border-[#E4E6EA] bg-[#F4F8F6] shadow-2xl"
          >
            <div className="flex shrink-0 items-start justify-between gap-4 border-b border-[#E4E6EA] bg-white px-6 py-4">
              <div className="flex items-center gap-3">
                <span aria-hidden="true" className="flex size-9 shrink-0 items-center justify-center rounded-[10px] bg-[#E3F1EE] text-[#023836]">
                  <Layers className="size-4" />
                </span>
                <div>
                  <h2 id={titleId} className="m-0 text-[18px] leading-snug text-[#023836]">
                    <span className="font-bold">
                      {isPro ? `You’re on ${activePlanDisplay}` : 'Upgrade to Student Pro'}
                    </span>
                  </h2>
                  <p className={`m-0 text-[13px] ${MUTED}`}>{subtitle}</p>
                </div>
              </div>

              <div className="flex items-center gap-2">
                {walletBalance > 0 && (
                  <span className="inline-flex items-center gap-1.5 rounded-full border border-[#BFE0D8] bg-[#EFFAF5] px-3 py-1 text-xs font-semibold text-[#0B5E41]">
                    <Wallet className="size-3.5" aria-hidden="true" />
                    Wallet: {formatInr(walletBalance)}
                  </span>
                )}
                <button
                  type="button"
                  onClick={onClose}
                  aria-label="Close"
                  className="flex size-8 shrink-0 items-center justify-center rounded-full border border-[#D5D9E0] bg-white text-[#4B5563] transition-colors hover:bg-[#F4F8F6] hover:text-[#023836]"
                >
                  <X className="size-4" />
                </button>
              </div>
            </div>

            <div className="min-h-0 flex-1 overflow-y-auto p-5 sm:p-6">
              {notice && (
                <div role="alert" className="mb-4 rounded-[12px] border border-amber-300 bg-amber-50 px-4 py-3 text-sm font-semibold text-amber-950">
                  {notice}
                </div>
              )}
              <ErrorBanner message={error} />

              {loading ? (
                <div className={`flex items-center justify-center gap-2 py-12 ${MUTED}`}>
                  <Spinner /> Loading plans…
                </div>
              ) : proForLife ? (
                <div className="flex flex-col items-center justify-center gap-2 rounded-[14px] border border-[#BFE0D8] bg-white p-8 text-center">
                  <span className="inline-flex items-center gap-1.5 rounded-full bg-[#E3F5EE] px-3 py-1 text-xs font-bold uppercase tracking-wide text-[#0B5E41]">
                    <Sparkles className="size-3.5" aria-hidden="true" />
                    Student Pro · Lifetime
                  </span>
                  <p className="m-0 mt-1 text-base font-bold text-[#023836]">Your current plan, for life</p>
                  <p className={`m-0 text-sm ${MUTED}`}>Every job, internship, and gig on AlignGrad is unlocked permanently for your account.</p>
                </div>
              ) : (
                <div className={`grid gap-4 ${gridCols}`}>
                  <FreePlanCard isPro={isPro} freePlan={status?.freePlan} studentAllowance={status?.studentAllowance} />

                  {offers.map((offer) => {
                    const isActivePlan = activePlanCodes.has(offer.planType);
                    const features = studentPlanFeatures(offer);
                    const lengthBadge = offer.durationMonths ? planLengthText(offer.durationMonths, 'STUDENT') : 'Lifetime';
                    const ctaLabel = isPro
                      ? offer.durationMonths
                        ? `Extend +${lengthBadge}`
                        : 'Upgrade to Lifetime'
                      : `Buy ${offer.label}`;

                    return (
                      <article
                        key={offer.planType}
                        className={`relative flex flex-col justify-between gap-4 overflow-hidden rounded-[14px] bg-white p-5 transition-all duration-200 ${
                          isActivePlan
                            ? 'border-2 border-[#0F7A55] shadow-[0_14px_34px_-22px_rgba(15,122,85,0.45)]'
                            : 'border border-[#E4E6EA] shadow-[0_10px_28px_-24px_rgba(2,56,54,0.35)] hover:border-[#CBD5E1]'
                        }`}
                      >
                        {isActivePlan && (
                          <span
                            aria-hidden="true"
                            className="absolute inset-x-0 top-0 h-1 bg-[linear-gradient(90deg,#E18EFF_0%,#707BFA_45%,#0167F6_100%)]"
                          />
                        )}

                        <div className="flex flex-col gap-3.5">
                          <div className="flex items-start justify-between gap-2">
                            <div className="flex flex-col gap-1">
                              <span className="text-[15.5px] font-bold text-[#023836]">{offer.label}</span>
                              <span className="inline-flex w-fit items-center rounded-full bg-[#F4F8F6] px-2.5 py-0.5 text-[11px] font-semibold text-[#0F7A55]">
                                {lengthBadge}
                              </span>
                            </div>
                            {isActivePlan && (
                              <span className="shrink-0 rounded-full bg-[#0F7A55] px-2.5 py-0.5 text-[10.5px] font-bold uppercase tracking-wide text-white">
                                Active
                              </span>
                            )}
                          </div>

                          <div className="flex items-baseline gap-1.5 border-b border-[#EEF0F3] pb-3.5">
                            <span className="text-[30px] font-bold leading-none tracking-tight tabular-nums text-[#023836]">
                              {formatInr(offer.amount)}
                            </span>
                            <span className={`text-xs font-medium ${MUTED}`}>INR · one-time</span>
                          </div>

                          <ul className="m-0 flex list-none flex-col gap-2 p-0 text-[13px] text-[#374151]">
                            {features.map((line) => (
                              <li key={line} className="flex items-start gap-2">
                                <CheckCircle2 className="mt-0.5 size-4 shrink-0 text-[#0F7A55]" aria-hidden="true" />
                                <span>{line}</span>
                              </li>
                            ))}
                          </ul>
                        </div>

                        <button
                          type="button"
                          onClick={() => setBuying(offer)}
                          className="inline-flex h-10 w-full items-center justify-between gap-2 rounded-[8px] bg-[#023836] px-4 font-(family-name:--font-headline) text-xs font-semibold leading-none text-white transition-colors hover:bg-[#03443F] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0F7A55]"
                        >
                          <span>{ctaLabel}</span>
                          <ArrowRight className="size-4" aria-hidden="true" />
                        </button>
                      </article>
                    );
                  })}
                </div>
              )}

              {!loading && !proForLife && offers.length === 0 && (
                <div role="alert" className="mt-4 rounded-[12px] border border-[#E4E6EA] bg-white p-4">
                  <span className="text-sm font-semibold text-[#B42318]">No Student Pro plans are on sale for your account right now.</span>
                </div>
              )}
            </div>

            <div className="flex shrink-0 flex-wrap items-center justify-between gap-2 border-t border-[#E4E6EA] bg-white px-6 py-3 text-xs text-[#4B5563]">
              <span>Pro unlocks every job &amp; gig. Recruiters still decide using your verified scores and profile.</span>
              <span>Secure payment by Razorpay</span>
            </div>
          </div>
        </div>
      )}

      {buying && (
        <PaymentModal
          isOpen
          onClose={() => setBuying(null)}
          planType={buying.planType}
          offer={buying}
          walletBalance={walletBalance}
          token={token}
          user={{
            ...user,
            name: profile?.name || user?.name,
            email: profile?.email || user?.email,
            phone: profile?.phone || user?.phone
          }}
          onSuccess={() => {
            setBuying(null);
            onUpgraded();
          }}
          onFailure={(err) => {
            console.error('[payments] Student Pro payment failed:', err);
          }}
        />
      )}
    </>,
    portalTarget
  );
}
