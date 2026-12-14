import { useState } from 'react';
import { RefreshCw, ShieldCheck, Sparkles } from 'lucide-react';
import PaymentModal from '../../../components/PaymentModal';
import { ACCOUNT_PAGE, CARD, MUTED, PAGE_TITLE, PRIMARY_BUTTON, SECONDARY_BUTTON } from '../components/accountStyles';
import PaymentsHistoryCard from './components/PaymentsHistoryCard';
import UpgradePlanModal from './components/UpgradePlanModal';
import UsageOverview from './components/UsageOverview';
import useBilling from './useBilling';

const isQuotaJob = (job) => job?.opportunityType !== 'GIG'; // same rule the server counts with

function BillingSkeleton() {
  return (
    <div role="status" aria-label="Loading your billing details" className="flex flex-col gap-6 animate-pulse">
      <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
        {[0, 1, 2].map((i) => (
          <div key={i} className={`${CARD} flex h-56 flex-col justify-between p-5`}>
            <div className="flex items-center gap-3">
              <div className="size-10 rounded-[10px] bg-[#E4E6EA]" />
              <div className="flex flex-col gap-2">
                <div className="h-3.5 w-28 rounded bg-[#E4E6EA]" />
                <div className="h-2.5 w-20 rounded bg-[#EEF0F3]" />
              </div>
            </div>
            <div className="h-8 w-24 rounded bg-[#E4E6EA]" />
            <div className="h-2 w-full rounded-full bg-[#EEF0F3]" />
          </div>
        ))}
      </div>
      <div className={`${CARD} h-48 p-6`} />
    </div>
  );
}

/**
 * Plan & billing: recruiter job credits, view/download allowances, active plans,
 * server-priced Razorpay plans grid, and completed payment history.
 */
export default function BillingPage({ token, user, jobs, setAlertConfig, onRefresh }) {
  const { loading, error, status, payments, reload } = useBilling(token);
  const [buying, setBuying] = useState(null); // the plan whose checkout is open
  const [upgradeOpen, setUpgradeOpen] = useState(false);
  const notify = (message, type = 'info') => setAlertConfig({ message, type });

  const quotaJobs = (Array.isArray(jobs) ? jobs : [])
    .filter(isQuotaJob)
    .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
  const offers = Array.isArray(status?.offers) ? status.offers : [];
  const currentPlans = Array.isArray(status?.currentPlans) ? status.currentPlans : [];
  const activePlanLabel = currentPlans.length > 0 ? currentPlans.map((p) => p.label).join(', ') : 'Free Tier';

  return (
    <div className={ACCOUNT_PAGE}>
      <div className="mx-auto flex max-w-[1160px] flex-col gap-6">
        <header className="flex flex-wrap items-start justify-between gap-4">
          <div className="flex flex-col gap-1">
            <h1 className={PAGE_TITLE}>
              <span className="font-bold">Plan &amp; billing</span>
            </h1>
            <p className={`m-0 text-[15px] ${MUTED}`}>
              Manage your job credits, candidate profile allowances, and Razorpay plan upgrades.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            {status?.quotaInfo && (
              <span className="inline-flex items-center gap-1.5 rounded-full border border-[#BFE0D8] bg-[#E3F1EE] px-3 py-1.5 text-xs font-semibold text-[#023836]">
                <ShieldCheck className="size-3.5 text-[#0F7A55]" aria-hidden="true" />
                Active: {activePlanLabel}
              </span>
            )}
            <button
              type="button"
              onClick={reload}
              disabled={loading}
              className={`${SECONDARY_BUTTON} h-9 px-3 text-xs`}
            >
              <RefreshCw className={`size-3.5 ${loading ? 'animate-spin' : ''}`} aria-hidden="true" />
              Refresh
            </button>
            {status?.quotaInfo && (
              <button
                type="button"
                onClick={() => setUpgradeOpen(true)}
                className={`${PRIMARY_BUTTON} h-9 px-3.5 text-xs`}
              >
                <Sparkles className="size-3.5" aria-hidden="true" />
                Upgrade plan
              </button>
            )}
          </div>
        </header>

        {error ? (
          <div role="alert" className={`${CARD} flex flex-col items-start gap-3 px-6 py-[22px]`}>
            <span className="font-semibold text-[#B91C1C]">We couldn’t load your billing details.</span>
            <span className={MUTED}>{error}</span>
            <button type="button" onClick={reload} disabled={loading} className={`${SECONDARY_BUTTON} h-10 px-3.5`}>
              {loading ? 'Retrying…' : 'Try again'}
            </button>
          </div>
        ) : loading && !status ? (
          <BillingSkeleton />
        ) : !status?.quotaInfo ? (
          <div role="alert" className={`${CARD} px-6 py-[22px] text-[#B91C1C]`}>
            The server did not return job credits for this account.
          </div>
        ) : (
          <>
            <UsageOverview
              quota={status.quotaInfo}
              jobs={quotaJobs}
              allowance={status.profileAllowance}
              plans={currentPlans}
            />
            <PaymentsHistoryCard payments={payments} />
          </>
        )}
      </div>

      <UpgradePlanModal
        open={upgradeOpen}
        onClose={() => setUpgradeOpen(false)}
        offers={offers}
        onSelectPlan={setBuying}
      />

      {buying && (
        <PaymentModal
          isOpen
          onClose={() => setBuying(null)}
          planType={buying.planType}
          offer={buying}
          token={token}
          user={user}
          onSuccess={(result) => {
            notify(
              result?.alreadyProcessed
                ? 'This payment was already added to your account.'
                : buying.jobCredits > 0
                  ? `${buying.label}: ${buying.jobCredits} job credits added.`
                  : `${buying.label} is active.`,
              'success'
            );
            reload();
            onRefresh({ silent: true });
          }}
          onFailure={(err) => notify(err?.message || 'Payment failed', 'error')}
        />
      )}
    </div>
  );
}
