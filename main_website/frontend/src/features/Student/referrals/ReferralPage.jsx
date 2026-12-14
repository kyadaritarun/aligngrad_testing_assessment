import { useCallback, useEffect, useState } from 'react';
import {
  ArrowDownLeft,
  ArrowUpRight,
  Check,
  Copy,
  Gift,
  Link2,
  Mail,
  MessageCircle,
  RefreshCw,
  Share2,
  Sparkles,
  UserPlus,
  Users,
  Wallet
} from 'lucide-react';
import { CANDIDATE_URL } from '../../../config';
import { getStudentReferrals } from '../../../services/referralService';
import { userMessage } from '../../../services/apiClient';
import { formatInr, formatLongDate } from '../../../utils/format';
import StudentProDialog from '../profile/dialogs/StudentProDialog';
import { BODY, CARD, GRADIENT, HEADING_FONT, INK, MUTED, PAGE, PRIMARY, SECONDARY } from '../profile/profileTheme';
import { ErrorBanner, Spinner } from '../profile/ui';

function inviteLinkFor(username) {
  const base = CANDIDATE_URL || (typeof window !== 'undefined' ? window.location.origin : '');
  return `${base}/candidate/signup?ref=${encodeURIComponent(username)}`;
}

async function copyText(text) {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    return false;
  }
}

function buildSteps(rewardConfig) {
  const refInr = rewardConfig?.referrerRewardInr ?? 0;
  const friendInr = rewardConfig?.refereeRewardInr ?? 0;
  const rewardText = refInr > 0 && friendInr > 0
    ? `Once verified, ₹${refInr} goes to your wallet and ₹${friendInr} goes to theirs.`
    : refInr > 0
      ? `Once they verify their new account, ₹${refInr} is credited to your wallet.`
      : friendInr > 0
        ? `Once verified, your friend receives ₹${friendInr} in their welcome wallet.`
        : 'Once verified, your referral is recorded under Your referrals.';

  return [
    { icon: Share2, title: 'Share your link', text: 'Send your personal signup link to friends looking for jobs, internships, or gigs.' },
    { icon: UserPlus, title: 'Your friend signs up', text: 'They register via your link (email OTP or Google) and verify their new account.' },
    { icon: Gift, title: 'Use your wallet on plans', text: `${rewardText} Apply your balance anytime at Student Pro checkout.` }
  ];
}

function rewardHeadlineBadge(rewardConfig) {
  if (!rewardConfig) return 'Referral rewards';
  const { referrerRewardInr = 0, refereeRewardInr = 0 } = rewardConfig;
  if (referrerRewardInr > 0 && refereeRewardInr > 0) {
    return `You get ₹${referrerRewardInr} · Friend gets ₹${refereeRewardInr}`;
  }
  if (referrerRewardInr > 0) return `Earn ₹${referrerRewardInr} per verified referral`;
  if (refereeRewardInr > 0) return `Friends get ₹${refereeRewardInr} welcome bonus`;
  return 'Referral program active';
}

export default function ReferralPage({
  token,
  user,
  profile,
  isPremium = false,
  jobsCount = 0,
  goToTab,
  onPlanUpgraded
}) {
  const [copied, setCopied] = useState(false);
  const [copyError, setCopyError] = useState(false);
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(Boolean(token));
  const [error, setError] = useState('');
  const [showProDialog, setShowProDialog] = useState(false);

  const loadWallet = useCallback(async ({ silent = false } = {}) => {
    if (!token) return;
    if (!silent) setLoading(true);
    setError('');
    try {
      const payload = await getStudentReferrals(token);
      setData(payload);
    } catch (err) {
      setError(userMessage(err, 'Unable to load your referral wallet right now.'));
    } finally {
      setLoading(false);
    }
  }, [token]);

  useEffect(() => {
    loadWallet();
  }, [loadWallet]);

  const username = String(profile?.username || data?.username || '').trim();
  const link = username ? inviteLinkFor(username) : '';
  const friendBonusText = data?.rewardConfig?.refereeRewardInr > 0
    ? ` Sign up and verify to get ₹${data.rewardConfig.refereeRewardInr} in your AlignGrad wallet!`
    : '';
  const message = `I’m using AlignGrad to find jobs and internships that match my skills.${friendBonusText} Join with my link: ${link}`;
  const canShare = typeof navigator !== 'undefined' && typeof navigator.share === 'function';

  const walletBalancePaise = data?.walletBalancePaise ?? 0;
  const totalEarnedPaise = data?.totalEarnedPaise ?? 0;
  const totalSpentPaise = data?.totalSpentPaise ?? 0;
  const referrals = data?.referrals || [];
  const transactions = data?.transactions || [];
  const steps = buildSteps(data?.rewardConfig);

  const copy = async () => {
    const ok = await copyText(link);
    setCopied(ok);
    setCopyError(!ok);
    if (ok) setTimeout(() => setCopied(false), 2500);
  };

  const share = async () => {
    try {
      await navigator.share({ title: 'Join me on AlignGrad', text: message, url: link });
    } catch {
      // Closing the share sheet rejects too; nothing to report.
    }
  };

  return (
    <div className={PAGE}>
      <div className="mx-auto flex w-full max-w-[1100px] flex-col gap-6">
        <header className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-col gap-1">
            <h1 className="m-0 text-[28px] leading-tight">
              <span className={`${HEADING_FONT} font-bold ${INK}`}>Referral bonus &amp; wallet</span>
            </h1>
            <p className={`m-0 text-[15.5px] ${MUTED}`}>
              Invite friends to AlignGrad, earn wallet credits on verified signups, and spend them on Student Pro plans.
            </p>
          </div>
          {token && (
            <button
              type="button"
              onClick={() => loadWallet()}
              disabled={loading}
              className={`${SECONDARY} h-10 px-3.5 text-[13.5px]`}
            >
              <RefreshCw aria-hidden="true" className={`size-4 ${loading ? 'animate-spin' : ''}`} />
              Refresh
            </button>
          )}
        </header>

        <ErrorBanner message={error} />

        <section aria-labelledby="refer-hero" className={`relative overflow-hidden rounded-[20px] ${GRADIENT} p-6 text-white sm:p-8`}>
          <div className="relative flex flex-wrap items-center justify-between gap-6">
            <div className="flex max-w-[580px] flex-col gap-3">
              <span className="inline-flex w-fit items-center gap-1.5 rounded-full bg-white/20 px-3 py-1 text-[13px] font-semibold backdrop-blur-sm">
                <Sparkles aria-hidden="true" className="size-3.5" />
                {rewardHeadlineBadge(data?.rewardConfig)}
              </span>
              <h2 id="refer-hero" className="m-0 text-[26px] leading-tight sm:text-[30px]">
                <span className={`${HEADING_FONT} font-bold`}>Bring your friends. Earn for Student Pro.</span>
              </h2>
              <p className="m-0 text-[15.5px] text-white/90">
                Share your invite link. As soon as your friend creates and verifies their new account, rewards land in both wallets automatically.
              </p>
            </div>

            <div className="flex min-w-[230px] flex-col gap-2 rounded-[18px] bg-white/15 p-4 backdrop-blur-md">
              <span className="inline-flex items-center gap-1.5 text-[12.5px] font-semibold uppercase tracking-wider text-white/80">
                <Wallet aria-hidden="true" className="size-4" />
                Wallet balance
              </span>
              <span className="text-[34px] font-extrabold leading-none tabular-nums">
                {loading && !data ? '—' : formatInr(walletBalancePaise)}
              </span>
              <div className="flex flex-wrap gap-x-4 gap-y-1 text-[12.5px] text-white/85">
                <span>Earned: {formatInr(totalEarnedPaise)}</span>
                <span>Used: {formatInr(totalSpentPaise)}</span>
              </div>
              {!isPremium && (
                <button
                  type="button"
                  onClick={() => setShowProDialog(true)}
                  className="mt-1 inline-flex h-9 items-center justify-center rounded-[10px] bg-white px-3.5 text-[13px] font-semibold text-[#023836] shadow-xs transition-colors hover:bg-[#EFFAF5]"
                >
                  Use wallet in Student Pro
                </button>
              )}
            </div>
          </div>
        </section>

        {data?.referredBy && (
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-[14px] border border-[#BFE0D8] bg-[#EFFAF5] px-4 py-3 text-[14px] text-[#084C35]">
            <div className="flex items-center gap-2.5">
              <Gift aria-hidden="true" className="size-4 shrink-0 text-[#0F7A55]" />
              <span>
                You joined via <strong>@{data.referredBy.username}</strong>
                {data.referredBy.rewardPaise > 0
                  ? ` and received a ${formatInr(data.referredBy.rewardPaise)} welcome wallet bonus.`
                  : '.'}
              </span>
            </div>
            {data.referredBy.creditedAt && (
              <span className="text-[12.5px] font-medium text-[#0B5E41]">
                {formatLongDate(data.referredBy.creditedAt)}
              </span>
            )}
          </div>
        )}

        <div className="grid gap-6 lg:grid-cols-[1.25fr_1fr]">
          <section aria-labelledby="invite-link" className={`${CARD} flex flex-col gap-4 p-5 sm:p-6`}>
            <div className="flex flex-col gap-0.5">
              <h2 id="invite-link" className="m-0 text-[18px]">
                <span className={`${HEADING_FONT} font-bold ${INK}`}>Your invite link</span>
              </h2>
              <span className={MUTED}>Anyone who opens it lands on AlignGrad’s sign-up page with your invite pre-attached.</span>
            </div>
            {link ? (
              <>
                <div className="flex flex-wrap items-center gap-2.5">
                  <label htmlFor="referral-link" className="sr-only">Your invite link</label>
                  <span className="flex min-w-0 flex-[1_1_260px] items-center gap-2 rounded-[12px] border border-[#D5DEFF] bg-[#F4F6FE] px-3.5 py-3">
                    <Link2 aria-hidden="true" className="size-4 shrink-0 text-[#0167F6]" />
                    <input
                      id="referral-link"
                      readOnly
                      value={link}
                      onFocus={(event) => event.target.select()}
                      className={`min-w-0 flex-1 bg-transparent text-[14.5px] font-medium outline-none ${INK}`}
                    />
                  </span>
                  <button type="button" onClick={copy} className={`${PRIMARY} h-12 px-5`}>
                    {copied ? <Check aria-hidden="true" className="size-4" /> : <Copy aria-hidden="true" className="size-4" />}
                    {copied ? 'Copied' : 'Copy link'}
                  </button>
                </div>
                <p role="status" className={`m-0 text-[14px] ${copyError ? 'font-medium text-[#B42318]' : 'sr-only'}`}>
                  {copyError ? 'Your browser blocked copying. Select the link and copy it yourself.' : copied ? 'Link copied.' : ''}
                </p>
                <div className="flex flex-wrap gap-2.5">
                  <a href={`https://wa.me/?text=${encodeURIComponent(message)}`} target="_blank" rel="noopener noreferrer" className={`${SECONDARY} h-11 px-4`}>
                    <MessageCircle aria-hidden="true" className="size-4" /> WhatsApp
                  </a>
                  <a href={`mailto:?subject=${encodeURIComponent('Join me on AlignGrad')}&body=${encodeURIComponent(message)}`} className={`${SECONDARY} h-11 px-4`}>
                    <Mail aria-hidden="true" className="size-4" /> Email
                  </a>
                  {canShare && (
                    <button type="button" onClick={share} className={`${SECONDARY} h-11 px-4`}>
                      <Share2 aria-hidden="true" className="size-4" /> More ways to share
                    </button>
                  )}
                </div>
              </>
            ) : (
              <div className="flex flex-wrap items-center justify-between gap-3 rounded-[12px] bg-[#FFF3E0] px-4 py-3.5">
                <span className="font-semibold text-[#8A3F06]">Add a username to your profile to get your invite link.</span>
                <button type="button" onClick={() => goToTab?.('profile')} className={`${SECONDARY} h-10 px-4`}>
                  Go to your profile
                </button>
              </div>
            )}
          </section>

          <section aria-labelledby="your-referrals" className={`${CARD} flex flex-col gap-4 p-5 sm:p-6`}>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 id="your-referrals" className="m-0 text-[18px]">
                <span className={`${HEADING_FONT} font-bold ${INK}`}>Your referrals</span>
              </h2>
              <span className="rounded-full bg-[#E8EEFF] px-2.5 py-1 text-[12.5px] font-semibold text-[#0167F6]">
                {referrals.length} {referrals.length === 1 ? 'friend' : 'friends'}
              </span>
            </div>

            {loading && !data ? (
              <div className={`flex flex-1 items-center justify-center gap-2 py-8 ${MUTED}`}>
                <Spinner /> Loading referrals…
              </div>
            ) : referrals.length === 0 ? (
              <div className="flex flex-1 flex-col items-center justify-center gap-2 rounded-[14px] border border-dashed border-[#C9D1E3] px-4 py-8 text-center">
                <span aria-hidden="true" className="flex size-12 items-center justify-center rounded-full bg-[#E8EEFF] text-[#0167F6]">
                  <Users className="size-6" />
                </span>
                <span className={`font-semibold ${INK}`}>No referrals yet</span>
                <span className={`max-w-[300px] text-[14px] ${MUTED}`}>
                  Share your link with friends — verified signups appear here with your wallet bonus.
                </span>
              </div>
            ) : (
              <ul className="m-0 flex max-h-[280px] list-none flex-col gap-2.5 overflow-y-auto p-0">
                {referrals.map((ref) => (
                  <li
                    key={ref.id}
                    className="flex items-center justify-between gap-3 rounded-[12px] border border-[#E6EAF2] bg-[#F8FAFC] px-3.5 py-3"
                  >
                    <div className="min-w-0">
                      <div className={`truncate text-[14.5px] font-semibold ${INK}`}>{ref.name}</div>
                      <div className={`text-[12.5px] ${MUTED}`}>
                        {ref.username ? `@${ref.username}` : ref.regNo || 'Verified member'}
                        {ref.joinedAt ? ` · ${formatLongDate(ref.joinedAt)}` : ''}
                      </div>
                    </div>
                    <div className="flex shrink-0 flex-col items-end gap-0.5">
                      <span className="rounded-full bg-[#E3F5EE] px-2.5 py-0.5 text-[12px] font-bold text-[#0B5E41] tabular-nums">
                        +{formatInr(ref.rewardPaise)}
                      </span>
                      <span className="text-[11px] font-medium text-[#0F7A55]">
                        {ref.status === 'CREDITED' ? 'Credited' : ref.status}
                      </span>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </div>

        <section aria-labelledby="wallet-activity" className={`${CARD} flex flex-col gap-4 p-5 sm:p-6`}>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 id="wallet-activity" className="m-0 text-[18px]">
                <span className={`${HEADING_FONT} font-bold ${INK}`}>Wallet activity</span>
              </h2>
              <span className={`text-[13.5px] ${MUTED}`}>Every referral reward, welcome bonus, and Student Pro checkout deduction.</span>
            </div>
            {!isPremium && walletBalancePaise > 0 && (
              <button type="button" onClick={() => setShowProDialog(true)} className={`${PRIMARY} h-10 px-4 text-[13.5px]`}>
                Apply {formatInr(walletBalancePaise)} on Student Pro
              </button>
            )}
          </div>

          {loading && !data ? (
            <div className={`flex items-center justify-center gap-2 py-6 ${MUTED}`}>
              <Spinner /> Loading wallet activity…
            </div>
          ) : transactions.length === 0 ? (
            <div className="rounded-[12px] border border-dashed border-[#D5DCE8] bg-[#F9FAFC] px-4 py-6 text-center text-[14px] text-[#5B6578]">
              Your wallet has no transactions yet. Invite a friend to earn your first bonus!
            </div>
          ) : (
            <ul className="m-0 flex list-none flex-col divide-y divide-[#EEF1F6] p-0">
              {transactions.map((tx) => {
                const isCredit = tx.direction === 'CREDIT';
                return (
                  <li key={tx.id} className="flex flex-wrap items-center justify-between gap-3 py-3">
                    <div className="flex items-center gap-3">
                      <span
                        aria-hidden="true"
                        className={`flex size-9 shrink-0 items-center justify-center rounded-full ${
                          isCredit ? 'bg-[#E3F5EE] text-[#0B5E41]' : 'bg-[#FFF1EB] text-[#B42318]'
                        }`}
                      >
                        {isCredit ? <ArrowDownLeft className="size-4" /> : <ArrowUpRight className="size-4" />}
                      </span>
                      <div>
                        <div className={`text-[14.5px] font-semibold ${INK}`}>{tx.description}</div>
                        <div className={`text-[12.5px] ${MUTED}`}>
                          {tx.createdAt ? formatLongDate(tx.createdAt) : ''} · Balance after: {formatInr(tx.balanceAfterPaise)}
                        </div>
                      </div>
                    </div>
                    <span
                      className={`text-[15px] font-bold tabular-nums ${
                        isCredit ? 'text-[#0B5E41]' : 'text-[#B42318]'
                      }`}
                    >
                      {isCredit ? '+' : '-'}{formatInr(tx.amountPaise)}
                    </span>
                  </li>
                );
              })}
            </ul>
          )}
        </section>

        <section aria-labelledby="how-it-works" className={`${CARD} flex flex-col gap-5 p-5 sm:p-6`}>
          <h2 id="how-it-works" className="m-0 text-[18px]">
            <span className={`${HEADING_FONT} font-bold ${INK}`}>How it works</span>
          </h2>
          <ol className="m-0 grid list-none gap-4 p-0 md:grid-cols-3">
            {steps.map((step, index) => (
              <li key={step.title} className="flex gap-3.5 rounded-[14px] bg-[#F7F8FD] p-4">
                <span aria-hidden="true" className="flex size-11 shrink-0 items-center justify-center rounded-[12px] bg-white text-[#0167F6] shadow-[0_1px_2px_rgba(14,27,61,0.06)]">
                  <step.icon className="size-5" />
                </span>
                <span className="flex flex-col gap-1">
                  <span className={`text-[13px] font-semibold uppercase tracking-[0.05em] ${MUTED}`}>Step {index + 1}</span>
                  <span className={`font-bold ${INK}`}>{step.title}</span>
                  <span className={`text-[14.5px] ${BODY}`}>{step.text}</span>
                </span>
              </li>
            ))}
          </ol>
        </section>
      </div>

      {showProDialog && (
        <StudentProDialog
          token={token}
          user={user}
          profile={profile}
          jobsCount={jobsCount}
          onUpgraded={() => {
            setShowProDialog(false);
            loadWallet({ silent: true });
            onPlanUpgraded?.();
          }}
          onClose={() => setShowProDialog(false)}
        />
      )}
    </div>
  );
}
