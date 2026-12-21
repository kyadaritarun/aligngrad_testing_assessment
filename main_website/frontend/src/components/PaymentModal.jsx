import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { X, ShieldCheck, Check, Sparkles, Lock, AlertCircle, ArrowRight, TicketPercent, Wallet } from 'lucide-react';
import { checkCoupon, createPaymentOrder, getPaymentPlanStatus, openRazorpayCheckout } from '../services/paymentService';
import { formatInr, planLengthText } from '../utils/format';

const RAZORPAY_MIN_PAISE = 100; // ₹1 minimum for Razorpay when non-zero

function previewWalletDeduction(afterCouponPaise, walletBalancePaise, walletLimitPaise = null) {
  const payableBeforeWallet = Math.max(0, Number(afterCouponPaise) || 0);
  const available = Math.max(0, Number(walletBalancePaise) || 0);
  const cap = walletLimitPaise === null || walletLimitPaise === undefined
    ? null
    : Math.max(0, Number(walletLimitPaise) || 0);
  if (payableBeforeWallet === 0 || available === 0 || cap === 0) {
    return { walletUsed: 0, finalPayable: payableBeforeWallet, clampedForGateway: false };
  }
  let walletUsed = cap === null
    ? Math.min(available, payableBeforeWallet)
    : Math.min(available, payableBeforeWallet, cap);
  let finalPayable = payableBeforeWallet - walletUsed;
  let clampedForGateway = false;
  if (finalPayable > 0 && finalPayable < RAZORPAY_MIN_PAISE && payableBeforeWallet >= RAZORPAY_MIN_PAISE) {
    walletUsed = Math.max(0, payableBeforeWallet - RAZORPAY_MIN_PAISE);
    finalPayable = payableBeforeWallet - walletUsed;
    clampedForGateway = walletUsed > 0;
  }
  return { walletUsed, finalPayable, clampedForGateway };
}

export default function PaymentModal({
  isOpen,
  onClose,
  planType = 'STUDENT_LIFETIME',
  // Optional server offer from GET /payments/status ({ planType, amount, jobCredits, label }).
  // Without one the modal loads it: prices are set by admins (sheet case 18), never built in.
  offer = null,
  walletBalance: walletBalanceProp = null,
  // Optional reason the modal opened (e.g. the server's "free plan includes one gig" message).
  notice = '',
  token,
  user = {},
  onSuccess,
  onFailure
}) {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [loadedOffer, setLoadedOffer] = useState(null);
  const [loadedWallet, setLoadedWallet] = useState(null);
  const [useWallet, setUseWallet] = useState(false);
  const [couponInput, setCouponInput] = useState('');
  const [coupon, setCoupon] = useState(null); // { code, amountOff, finalAmount } once applied
  const [couponBusy, setCouponBusy] = useState(false);
  const [couponError, setCouponError] = useState('');

  useEffect(() => {
    if (!isOpen) return;
    setError(null);
    setCoupon(null);
    setCouponInput('');
    setCouponError('');
    setUseWallet(false);
  }, [isOpen, planType]);

  useEffect(() => {
    if (!isOpen || !token || (offer && walletBalanceProp != null)) return undefined;
    let cancelled = false;
    getPaymentPlanStatus(token)
      .then((status) => {
        if (cancelled) return;
        if (!offer) setLoadedOffer(status?.offer || null);
        if (typeof status?.walletBalance === 'number') {
          setLoadedWallet(status.walletBalance);
        }
      })
      .catch((err) => {
        if (!cancelled && !offer) {
          setError(err?.message || 'The price couldn’t be loaded. Try again.');
        }
      });
    return () => {
      cancelled = true;
    };
  }, [isOpen, offer, walletBalanceProp, token]);

  if (!isOpen) return null;

  const current = offer || loadedOffer;
  const orderPlanType = current?.planType || planType;
  const isStudent = user?.role === 'STUDENT' || orderPlanType.startsWith('STUDENT') || (!current && planType.startsWith('STUDENT'));
  const availableWallet = isStudent ? Math.max(0, Number(walletBalanceProp ?? loadedWallet ?? 0)) : 0;
  const fullPrice = current?.amount != null ? formatInr(current.amount) : '';
  const amountAfterCoupon = coupon ? coupon.finalAmount : (current?.amount ?? null);
  const walletLimitPaise = current?.walletLimitPaise ?? null;
  const walletDisabledOnPlan = walletLimitPaise === 0;
  const walletCalc = (useWallet && amountAfterCoupon != null && !walletDisabledOnPlan)
    ? previewWalletDeduction(amountAfterCoupon, availableWallet, walletLimitPaise)
    : { walletUsed: 0, finalPayable: amountAfterCoupon ?? 0, clampedForGateway: false };
  const finalDuePaise = amountAfterCoupon != null ? walletCalc.finalPayable : null;
  const packPrice = finalDuePaise != null ? formatInr(finalDuePaise) : fullPrice || 'Loading price…';
  const walletCoversAll = isStudent && useWallet && finalDuePaise === 0 && walletCalc.walletUsed > 0;
  const packCredits = current?.jobCredits ?? null;
  // How long a plan lasts ('' when it has no end date).
  const studentLength = isStudent && current?.durationMonths ? planLengthText(current.durationMonths, 'STUDENT') : '';
  const recruiterLength = !isStudent && current?.durationMonths ? planLengthText(current.durationMonths, 'RECRUITER') : '';

  const applyCoupon = async (event) => {
    event.preventDefault();
    if (!couponInput.trim()) return;
    setCouponBusy(true);
    setCouponError('');
    try {
      const result = await checkCoupon(token, orderPlanType, couponInput.trim());
      setCoupon(result);
    } catch (err) {
      setCoupon(null);
      setCouponError(err.message);
    }
    setCouponBusy(false);
  };

  const planDetails = isStudent
    ? {
        title: current?.label ? `Student Pro — ${current.label}` : 'AlignGrade Student Pro',
        subtitle: 'Career Acceleration & Verified Opportunities',
        badge: studentLength ? `One-Time Payment • ${studentLength}` : 'One-Time Payment • Lifetime Access',
        price: packPrice,
        billingLabel: studentLength ? `One-time payment • Active for ${studentLength}` : 'One-time lifetime payment • Zero recurring fees',
        features: [
          'Unlock job openings across the platform, including gated listings.',
          'Apply to eligible job opportunities.',
          'Access skill assessments and earn verified skill badges.',
          'Showcase verified skills to recruiters searching for matching talent.',
          'Discover relevant jobs, internships, and freelance gigs.',
          studentLength ? `Enjoy full Student Pro access for ${studentLength}.` : 'Keep premium access for life, with no recurring subscription fee.'
        ]
      }
    : {
        title: current?.label || (packCredits ? `Recruiter ${packCredits}-Job Pack` : 'Recruiter plan'),
        subtitle: 'Scale Your Hiring Pipeline with Verified Talent',
        badge: packCredits ? `${packCredits} Jobs + ${packCredits} Gigs • ${packPrice}` : packPrice,
        price: packPrice,
        billingLabel: recruiterLength ? `${recruiterLength} • Buy again any time` : 'One-time payment • Buy again any time',
        features: [
          ...(packCredits ? [`Publish up to ${packCredits} more job openings and ${packCredits} more gigs (credits stay until you use them).`] : []),
          ...(current?.profileViews != null ? [`Open ${current.profileViews} more full candidate profiles${recruiterLength ? ` for ${recruiterLength}` : ''}.`] : []),
          ...(current?.profileDownloads != null ? [`Download ${current.profileDownloads} more candidates or resumes${recruiterLength ? ` for ${recruiterLength}` : ''}.`] : []),
          'Define required skills and minimum proficiency levels for each role.',
          'Discover candidates whose verified skills align with your requirements.',
          'Review candidate profiles, skill ratings, and assessment results.',
          'Manage applicants and track recruitment progress.',
          'Use skill-based matching to make more informed hiring decisions.'
        ]
      };

  const handleInitiatePayment = async () => {
    try {
      setLoading(true);
      setError(null);

      // 1. Request backend to create order (or unlock immediately when wallet covers 100%)
      const order = await createPaymentOrder(
        token,
        orderPlanType,
        coupon?.code,
        useWallet && availableWallet > 0 && !walletDisabledOnPlan
      );

      if (order.paidWithWallet) {
        setLoading(false);
        if (onSuccess) onSuccess(order);
        onClose();
        return;
      }

      // 2. Launch Razorpay standard checkout popup for remaining payable amount
      openRazorpayCheckout({
        token,
        order,
        planType: orderPlanType,
        label: current?.label || '',
        user,
        onSuccess: (res) => {
          setLoading(false);
          if (onSuccess) onSuccess(res);
          onClose();
        },
        onFailure: (err) => {
          setLoading(false);
          setError(err?.message || 'Payment processing failed');
          if (onFailure) onFailure(err);
        },
        onDismiss: () => {
          setLoading(false);
        }
      });
    } catch (err) {
      setLoading(false);
      setError(err?.message || 'Failed to start payment process');
    }
  };

  const portalTarget = typeof document !== 'undefined' ? (document.getElementById('root') || document.body) : null;
  if (!portalTarget) return null;

  return createPortal(
    <div
      className="fixed inset-0 z-[90] flex items-center justify-center p-4 sm:p-6 bg-[#0E1B3D]/45 backdrop-blur-xs dark:bg-black/60 animate-fade-in"
      onClick={(e) => {
        if (e.target === e.currentTarget && !loading) {
          onClose();
        }
      }}
    >
      <div
        className="bg-surface-container border border-outline-variant rounded-2xl md:rounded-3xl w-full max-w-4xl max-h-[90vh] overflow-y-auto shadow-2xl flex flex-col md:flex-row relative animate-zoom-in"
        style={{
          boxShadow: '0 25px 50px -12px rgba(0, 53, 39, 0.25)'
        }}
      >
        {/* Close Button */}
        <button
          onClick={onClose}
          disabled={loading}
          aria-label="Close payment modal"
          className="absolute top-4 right-4 p-2 text-on-surface-variant hover:text-on-surface hover:bg-surface-container-high rounded-full transition-all cursor-pointer z-20"
        >
          <X className="w-5 h-5" />
        </button>

        {/* Left Column: Plan Benefits & Unlocked Points */}
        <div className="flex-1 p-6 md:p-8 flex flex-col justify-between bg-gradient-to-br from-emerald-500/5 via-transparent to-transparent">
          <div>
            {notice && (
              <p role="alert" className="mb-4 mr-8 rounded-lg border border-amber-300 bg-amber-50 px-3 py-2 text-sm font-semibold text-amber-900">
                {notice}
              </p>
            )}

            {/* Plan Badge */}
            <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-headline font-semibold bg-emerald-100 dark:bg-emerald-950/70 text-emerald-800 dark:text-emerald-300 border border-emerald-300 dark:border-emerald-800/80 mb-3.5">
              <Sparkles className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
              <span>{planDetails.badge}</span>
            </div>

            {/* Title & Subtitle */}
            <h3 className="text-2xl md:text-3xl font-headline font-bold text-on-surface tracking-tight">
              {planDetails.title}
            </h3>
            <p className="text-sm font-sans text-on-surface-variant mt-1.5 leading-relaxed">
              {planDetails.subtitle}
            </p>

            {/* Section Divider & Header */}
            <div className="mt-6 mb-4 flex items-center gap-2">
              <span className="text-xs font-headline font-bold text-emerald-800 dark:text-emerald-400 uppercase tracking-wider">
                What gets unlocked with this plan:
              </span>
              <div className="h-px flex-1 bg-outline-variant" />
            </div>

            {/* Points List */}
            <ul className="space-y-3">
              {planDetails.features.map((feature, idx) => (
                <li key={idx} className="flex items-start gap-3 text-xs sm:text-sm font-sans text-on-surface leading-snug">
                  <div className="mt-0.5 rounded-full p-1 bg-emerald-100 dark:bg-emerald-950 text-emerald-700 dark:text-emerald-400 flex-shrink-0 shadow-xs">
                    <Check className="w-3.5 h-3.5 stroke-[2.5]" />
                  </div>
                  <span>{feature}</span>
                </li>
              ))}
            </ul>
          </div>

          {/* Instant Activation Guarantee */}
          <div className="mt-6 pt-4 border-t border-outline-variant/60 flex items-center gap-2 text-xs font-sans text-on-surface-variant">
            <ShieldCheck className="w-4 h-4 text-emerald-600 flex-shrink-0" />
            <span>Instant activation upon successful payment verification.</span>
          </div>
        </div>

        {/* Right Column: Pricing & Checkout Action */}
        <div className="w-full md:w-80 lg:w-96 p-6 md:p-8 bg-surface-container-low/70 dark:bg-surface-container-high/30 border-t md:border-t-0 md:border-l border-outline-variant flex flex-col justify-between">
          <div>
            <p className="text-xs font-headline font-semibold text-on-surface-variant uppercase tracking-wider mb-2">
              Payment Summary
            </p>

            {/* Price Card */}
            <div className="p-4 rounded-xl bg-surface-container border border-outline-variant/80 shadow-xs mb-4">
              <div className="text-xs font-sans text-on-surface-variant mb-1">
                Total Amount Due
              </div>
              <div className="flex items-baseline gap-2">
                <span className="text-3xl sm:text-4xl font-headline font-black text-emerald-700 dark:text-emerald-400 tracking-tight">
                  {planDetails.price}
                </span>
                <span className="text-xs font-sans font-medium text-on-surface-variant">
                  INR
                </span>
              </div>
              {(coupon || walletCalc.walletUsed > 0) && fullPrice && (
                <div className="mt-1.5 flex flex-col gap-0.5 text-xs font-sans text-on-surface-variant">
                  <div>
                    Plan price: <span className="line-through">{fullPrice}</span>
                  </div>
                  {coupon && (
                    <div className="text-emerald-700 dark:text-emerald-400">
                      Coupon {coupon.code}: -{formatInr(coupon.amountOff)}
                    </div>
                  )}
                  {walletCalc.walletUsed > 0 && (
                    <div className="text-emerald-700 dark:text-emerald-400">
                      Referral Wallet applied: -{formatInr(walletCalc.walletUsed)}
                    </div>
                  )}
                </div>
              )}
              <div className="mt-1 text-xs font-sans text-on-surface-variant">
                {planDetails.billingLabel}
              </div>
            </div>

            {isStudent && availableWallet > 0 && (
              <label
                htmlFor="use-referral-wallet"
                className={`mb-4 flex items-start gap-2.5 rounded-xl border p-3 transition-colors ${
                  walletDisabledOnPlan
                    ? 'cursor-not-allowed border-outline-variant bg-surface-container opacity-70'
                    : useWallet
                      ? 'cursor-pointer border-emerald-500 bg-emerald-50/70 dark:bg-emerald-950/30'
                      : 'cursor-pointer border-outline-variant bg-surface-container hover:border-emerald-400/70'
                }`}
              >
                <input
                  id="use-referral-wallet"
                  type="checkbox"
                  checked={useWallet && !walletDisabledOnPlan}
                  disabled={loading || !current || walletDisabledOnPlan}
                  onChange={(e) => setUseWallet(e.target.checked)}
                  className="mt-0.5 size-4 accent-emerald-700"
                />
                <div className="min-w-0 flex-1 text-xs font-sans">
                  <div className="flex items-center justify-between gap-2 font-semibold text-on-surface">
                    <span className="inline-flex items-center gap-1.5">
                      <Wallet className="w-3.5 h-3.5 text-emerald-700" aria-hidden="true" />
                      Use Referral Wallet
                    </span>
                    <span className="text-emerald-700 dark:text-emerald-400 tabular-nums">
                      {formatInr(availableWallet)} available
                    </span>
                  </div>
                  <p className="mt-0.5 text-on-surface-variant">
                    {walletDisabledOnPlan
                      ? 'Wallet balance cannot be used on this plan.'
                      : useWallet && walletCalc.walletUsed > 0
                        ? walletCoversAll
                          ? `Covers the full ${formatInr(walletCalc.walletUsed)} — instant unlock, no Razorpay needed.`
                          : `Applies ${formatInr(walletCalc.walletUsed)} from your wallet.${walletLimitPaise != null ? ` (Plan wallet limit: ${formatInr(walletLimitPaise)}.)` : ''}${walletCalc.clampedForGateway ? ' (₹1 minimum applies for Razorpay.)' : ''}`
                        : walletLimitPaise != null
                          ? `Up to ${formatInr(walletLimitPaise)} from your wallet can be used on this plan.`
                          : 'Apply your referral & welcome bonus balance to reduce this payment.'}
                  </p>
                </div>
              </label>
            )}

            {/* Coupon code (sheet case 5): checked again by the server when the order is made */}
            <form onSubmit={applyCoupon} className="mb-4 flex flex-col gap-1.5">
              <label htmlFor="coupon-code" className="text-xs font-sans font-semibold text-on-surface-variant inline-flex items-center gap-1.5">
                <TicketPercent aria-hidden="true" className="w-3.5 h-3.5" /> Have a coupon code?
              </label>
              <div className="flex gap-2">
                <input
                  id="coupon-code"
                  value={couponInput}
                  onChange={(e) => {
                    setCouponInput(e.target.value);
                    if (coupon) setCoupon(null);
                  }}
                  maxLength={40}
                  disabled={loading || !current}
                  className="min-w-0 flex-1 rounded-lg border border-outline-variant bg-surface px-3 py-2 text-sm uppercase text-on-surface focus:outline-none focus:ring-2 focus:ring-emerald-600/30"
                />
                <button type="submit" disabled={couponBusy || loading || !current || !couponInput.trim()} className="rounded-lg border border-outline-variant px-3 py-2 text-sm font-semibold text-on-surface disabled:opacity-50">
                  {couponBusy ? 'Checking…' : coupon ? 'Applied' : 'Apply'}
                </button>
              </div>
              {couponError && <span role="alert" className="text-xs text-rose-700 dark:text-rose-300">{couponError}</span>}
            </form>

            {/* Plan Specs Breakdown */}
            <div className="space-y-2 py-3 border-y border-outline-variant/70 text-xs font-sans mb-4">
              <div className="flex items-center justify-between text-on-surface">
                <span className="text-on-surface-variant">Selected Plan</span>
                <span className="font-headline font-semibold">{planDetails.title}</span>
              </div>
              <div className="flex items-center justify-between text-on-surface">
                <span className="text-on-surface-variant">Billing Type</span>
                <span className="font-sans font-medium">{isStudent ? (studentLength ? `One-time · ${studentLength}` : 'One-time Lifetime') : recruiterLength ? `One-time · lasts ${recruiterLength}` : packCredits ? `Pay-per-pack (${packCredits} jobs + ${packCredits} gigs)` : 'One-time'}</span>
              </div>
              <div className="flex items-center justify-between text-on-surface">
                <span className="text-on-surface-variant">Taxes & Platform Fees</span>
                <span className="text-emerald-700 dark:text-emerald-400 font-semibold">Included</span>
              </div>
            </div>

            {error && (
              <div className="p-3 mb-4 rounded-lg bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-900 text-rose-700 dark:text-rose-300 text-xs flex items-center gap-2">
                <AlertCircle className="w-4 h-4 flex-shrink-0" />
                <span>{error}</span>
              </div>
            )}
          </div>

          <div className="space-y-3 pt-2">
            {/* Pay Button */}
            <button
              onClick={handleInitiatePayment}
              disabled={loading || !current}
              className="w-full py-3.5 px-4 bg-emerald-800 hover:bg-emerald-900 active:scale-[0.99] text-white font-headline font-semibold text-sm rounded-xl transition-all shadow-md shadow-emerald-950/20 flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60 disabled:cursor-not-allowed group"
            >
              {loading ? (
                <>
                  <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
                  <span>{walletCoversAll ? 'Unlocking Student Pro...' : 'Opening Razorpay Gateway...'}</span>
                </>
              ) : (
                <>
                  <Lock className="w-4 h-4" />
                  <span>
                    {walletCoversAll
                      ? 'Unlock Now with Wallet (₹0 due)'
                      : `Pay ${planDetails.price} with Razorpay`}
                  </span>
                  <ArrowRight className="w-4 h-4 transition-transform group-hover:translate-x-0.5" />
                </>
              )}
            </button>

            {/* Security Badges */}
            <div className="flex items-center justify-center gap-2 text-[11px] font-sans text-on-surface-variant">
              <ShieldCheck className="w-3.5 h-3.5 text-emerald-600" />
              <span>256-bit encrypted checkout via Razorpay</span>
              <span className="text-outline-variant">•</span>
              
            </div>

            {/* Testing Tip Box */}
            
          </div>
        </div>
      </div>
    </div>,
    portalTarget
  );
}
