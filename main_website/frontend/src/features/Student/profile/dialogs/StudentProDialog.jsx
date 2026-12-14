import { useEffect, useState } from 'react';
import { Check, Sparkles, TicketPercent, X } from 'lucide-react';
import { userMessage } from '../../../../services/apiClient';
import { checkCoupon, createPaymentOrder, getPaymentPlanStatus, openRazorpayCheckout } from '../../../../services/paymentService';
import { FREE_PLAN_GIG_LIMIT, FREE_PLAN_JOB_LIMIT } from '../../../../utils/jobAccess';
import { formatInr, formatLongDate, planLengthText } from '../../../../utils/format';
import { BODY, GRADIENT, HEADING_FONT, INK, MUTED, PRIMARY } from '../profileTheme';
import { Dialog, ErrorBanner, Spinner } from '../ui';

function Point({ children, strong }) {
  return (
    <li className="flex gap-2.5">
      <Check aria-hidden="true" className={`mt-0.5 size-[18px] shrink-0 ${strong ? 'text-[#0167F6]' : 'text-[#0F7A55]'}`} strokeWidth={2.5} />
      <span>{children}</span>
    </li>
  );
}

/** One Student Pro plan to pick: name, length and price. */
function PlanOption({ offer, selected, onSelect }) {
  return (
    <label
      className={`flex cursor-pointer items-center gap-3 rounded-[10px] border px-3.5 py-2.5 ${
        selected ? 'border-[#6378F9] bg-[#F4F6FE]' : 'border-[#DDE2EE] hover:border-[#B9C2DA]'
      }`}
    >
      <input type="radio" name="student-pro-plan" checked={selected} onChange={onSelect} className="size-4 accent-[#6378F9]" />
      <span className="flex min-w-0 flex-1 flex-col">
        <span className={`font-semibold ${INK}`}>{offer.label}</span>
        <span className={`text-[13px] ${MUTED}`}>{planLengthText(offer.durationMonths, 'STUDENT')}</span>
      </span>
      <span className={`${HEADING_FONT} shrink-0 text-[17px] font-bold ${INK}`}>{formatInr(offer.amount)}</span>
    </label>
  );
}

/**
 * Student Pro (design: Web — Student Pro dialog). The plans (each with its length: a number of
 * months or for life) and prices come from GET /payments/status, as AlignGrad admins set them;
 * "Pay" runs the existing Razorpay checkout. A timed plan's time adds to any Pro time left.
 */
export default function StudentProDialog({ token, user, profile, jobsCount, onUpgraded, onClose }) {
  const [status, setStatus] = useState(null);
  const [loading, setLoading] = useState(true);
  const [paying, setPaying] = useState(false);
  const [error, setError] = useState('');
  const [chosen, setChosen] = useState(null); // planType
  const [couponInput, setCouponInput] = useState('');
  const [coupon, setCoupon] = useState(null); // { code, amountOff, finalAmount, planType }
  const [couponBusy, setCouponBusy] = useState(false);
  const [couponError, setCouponError] = useState('');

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

  const offers = Array.isArray(status?.offers) ? status.offers : [];
  const offer = offers.find((item) => item.planType === chosen) || offers[0] || null;
  const activeCoupon = coupon && coupon.planType === offer?.planType ? coupon : null;
  const isPro = status ? Boolean(status.isPremium) : profile?.plan === 'PREMIUM';
  const proUntil = isPro ? status?.planExpiresAt || null : null;
  const proForLife = Boolean(status && isPro && !proUntil);
  const finalAmount = activeCoupon ? activeCoupon.finalAmount : offer?.amount;
  const price = finalAmount != null ? formatInr(finalAmount) : '';

  const selectPlan = (planType) => {
    setChosen(planType);
    if (coupon && coupon.planType !== planType) {
      setCoupon(null);
      setCouponError('');
    }
  };

  const applyCoupon = async () => {
    const code = couponInput.trim();
    if (!offer || !code) return;
    setCouponBusy(true);
    setCouponError('');
    try {
      const result = await checkCoupon(token, offer.planType, code);
      setCoupon({ ...result, planType: offer.planType });
    } catch (err) {
      setCoupon(null);
      setCouponError(userMessage(err, 'This coupon could not be applied.'));
    } finally {
      setCouponBusy(false);
    }
  };

  const clearCoupon = () => {
    setCoupon(null);
    setCouponInput('');
    setCouponError('');
  };

  const pay = async () => {
    if (!offer) return;
    setPaying(true);
    setError('');
    try {
      const order = await createPaymentOrder(token, offer.planType, activeCoupon?.code);
      openRazorpayCheckout({
        token,
        order,
        planType: offer.planType,
        label: `Student Pro — ${offer.label}`,
        user: { ...user, name: profile?.name, email: profile?.email || user?.email, phone: profile?.phone },
        onSuccess: () => {
          setPaying(false);
          onUpgraded();
        },
        onFailure: (err) => {
          console.error('[payments] Student Pro payment failed:', err);
          setPaying(false);
          setError(userMessage(err, 'The payment didn’t go through. Please try again.'));
        },
        onDismiss: () => setPaying(false)
      });
    } catch (err) {
      setPaying(false);
      setError(userMessage(err, 'We couldn’t start the payment. Please try again.'));
    }
  };

  const subtitle = proForLife
    ? 'Every job and gig is open to you, for life.'
    : proUntil
      ? `Every job and gig is open to you until ${formatLongDate(proUntil)}. A new plan adds to that time.`
      : 'Not just the ones at the top of your list. Pick how long you want Pro.';

  return (
    <Dialog
      title={isPro ? 'You’re on Student Pro' : 'See every job and gig on AlignGrad'}
      subtitle={subtitle}
      onClose={onClose}
      busy={paying}
      width="max-w-[760px]"
      badge={
        <span className="inline-flex items-center gap-1.5 self-start rounded-full bg-[#F1ECFF] px-2.5 py-1 text-[12px] font-bold uppercase tracking-[0.04em] text-[#5B2AA6]">
          <Sparkles aria-hidden="true" className="size-3.5" /> Student Pro
        </span>
      }
    >
      <ErrorBanner message={error} />
      {loading ? (
        <div className={`flex items-center justify-center gap-2 py-10 ${MUTED}`}>
          <Spinner /> Loading plans…
        </div>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2">
          <section aria-labelledby="plan-free" className={`flex flex-col gap-3.5 rounded-[14px] bg-[#F4F6FE] p-5 ${BODY}`}>
            <div className="flex flex-col gap-0.5">
              <h3 id="plan-free" className="m-0 text-[16px]">
                <span className={`font-bold ${INK}`}>Free</span>
              </h3>
              <span className={`${HEADING_FONT} text-[26px] font-bold ${INK}`}>₹0</span>
              <span className={MUTED}>For everyone, always</span>
            </div>
            <ul className="m-0 flex list-none flex-col gap-2.5 p-0">
              <Point>Skill tests and your scores</Point>
              <Point>
                Your top {FREE_PLAN_JOB_LIMIT} matched jobs and top {FREE_PLAN_GIG_LIMIT} gigs
              </Point>
              <Point>Applying, pitching and interview updates</Point>
            </ul>
            <span className="mt-auto flex h-11 items-center justify-center rounded-[10px] border border-[#C9D1E3] bg-white font-semibold text-[#475373]">{isPro ? 'Included' : 'Your current plan'}</span>
          </section>
          <section aria-labelledby="plan-pro" className="relative flex flex-col gap-3.5 overflow-hidden rounded-[14px] border-2 border-[#6378F9] bg-white p-5">
            <div className={`absolute inset-x-0 top-0 h-1 ${GRADIENT}`} aria-hidden="true" />
            <div className="flex flex-col gap-0.5">
              <h3 id="plan-pro" className="m-0 text-[16px]">
                <span className={`font-bold ${INK}`}>Student Pro</span>
              </h3>
              <span className={MUTED}>One-time payment for the length you pick, no automatic renewal</span>
            </div>
            <ul className={`m-0 flex list-none flex-col gap-2.5 p-0 ${INK}`}>
              <Point strong>Everything in Free</Point>
              <Point strong>{jobsCount > 0 ? `All ${jobsCount} jobs open now, every gig, and every new one` : 'Every job and gig, and every new one'}</Point>
              <Point strong>Apply to any job you meet the bars for</Point>
            </ul>
            {proForLife ? (
              <span className="mt-auto flex h-11 items-center justify-center rounded-[10px] bg-[#E3F5EE] font-semibold text-[#0B5E41]">Your current plan, for life</span>
            ) : offers.length === 0 ? (
              <span role="alert" className="mt-auto text-[14px] font-medium text-[#B42318]">No Student Pro plans are on sale right now.</span>
            ) : (
              <>
                <fieldset className="m-0 flex flex-col gap-2 border-0 p-0">
                  <legend className={`mb-1 text-[13px] font-semibold ${MUTED}`}>{proUntil ? 'Add more time' : 'Choose a plan'}</legend>
                  {offers.map((item) => (
                    <PlanOption key={item.planType} offer={item} selected={offer?.planType === item.planType} onSelect={() => selectPlan(item.planType)} />
                  ))}
                </fieldset>
                <div className="flex flex-col gap-1.5 pt-1">
                  <label htmlFor="student-coupon-code" className={`inline-flex items-center gap-1.5 text-[12.5px] font-semibold ${MUTED}`}>
                    <TicketPercent aria-hidden="true" className="size-3.5" /> Have a coupon code?
                  </label>
                  <div className="flex gap-2">
                    <input
                      id="student-coupon-code"
                      type="text"
                      value={couponInput}
                      onChange={(e) => {
                        setCouponInput(e.target.value);
                        if (coupon) setCoupon(null);
                        if (couponError) setCouponError('');
                      }}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') {
                          e.preventDefault();
                          applyCoupon();
                        }
                      }}
                      placeholder="Enter coupon code"
                      maxLength={40}
                      disabled={paying}
                      className="min-w-0 flex-1 rounded-[8px] border border-[#DDE2EE] bg-white px-3 py-2 text-sm uppercase text-[#0E1B3D] placeholder:normal-case focus:border-[#6378F9] focus:outline-none focus:ring-2 focus:ring-[#6378F9]/20"
                    />
                    {activeCoupon ? (
                      <button
                        type="button"
                        onClick={clearCoupon}
                        disabled={paying}
                        aria-label="Remove coupon"
                        className="inline-flex shrink-0 items-center gap-1 rounded-[8px] border border-[#DDE2EE] bg-white px-3 py-2 text-xs font-semibold text-[#475373] hover:bg-[#F4F6FE]"
                      >
                        <X className="size-3.5" aria-hidden="true" />
                        Remove
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={applyCoupon}
                        disabled={couponBusy || paying || !couponInput.trim()}
                        className="shrink-0 rounded-[8px] border border-[#DDE2EE] bg-[#F4F6FE] px-3.5 py-2 text-xs font-semibold text-[#0E1B3D] hover:bg-[#E8EEFF] disabled:cursor-not-allowed disabled:opacity-50"
                      >
                        {couponBusy ? 'Checking…' : 'Apply'}
                      </button>
                    )}
                  </div>
                  {activeCoupon && (
                    <div className="flex items-center justify-between rounded-[8px] bg-[#E3F5EE] px-3 py-1.5 text-xs font-semibold text-[#0B5E41]">
                      <span>{activeCoupon.code} applied · You save {formatInr(activeCoupon.amountOff)}</span>
                      <span className="line-through opacity-75">{formatInr(offer.amount)}</span>
                    </div>
                  )}
                  {couponError && (
                    <span role="alert" className="text-xs font-medium text-[#B42318]">{couponError}</span>
                  )}
                </div>
                <button type="button" onClick={pay} disabled={paying || !offer} className={`${PRIMARY} mt-auto h-11 w-full`}>
                  {paying && <Spinner />}
                  {paying ? 'Opening payment…' : `Pay ${price}`}
                </button>
              </>
            )}
          </section>
        </div>
      )}
      <div className="flex flex-col gap-1 border-t border-[#EEF0F6] pt-4">
        <span className={BODY}>Pro doesn’t change your skill scores. Recruiters still decide using your scores and profile.</span>
        <span className={`text-[13px] ${MUTED}`}>Secure payment by Razorpay</span>
      </div>
    </Dialog>
  );
}
