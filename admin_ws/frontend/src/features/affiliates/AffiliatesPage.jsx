import { useCallback, useMemo, useState } from 'react';
import {
  BadgeIndianRupee,
  CheckCircle2,
  Clock,
  Landmark,
  RefreshCw
} from 'lucide-react';
import { adminApi } from '../../api/adminApi.js';
import Button from '../../components/ui/Button.jsx';
import DataTable from '../../components/ui/DataTable.jsx';
import KpiCard from '../../components/ui/KpiCard.jsx';
import { LoadError } from '../../components/ui/Notice.jsx';
import PageHeader from '../../components/ui/PageHeader.jsx';
import Pager from '../../components/ui/Pager.jsx';
import { Panel } from '../../components/ui/Panel.jsx';
import Pill from '../../components/ui/Pill.jsx';
import SearchInput from '../../components/ui/SearchInput.jsx';
import { Loading } from '../../components/ui/States.jsx';
import Tabs from '../../components/ui/Tabs.jsx';
import useResource from '../../hooks/useResource.js';
import { paginate } from '../../utils/collections.js';
import { formatDateTime } from '../../utils/format.js';
import AffiliateReviewDrawer from './AffiliateReviewDrawer.jsx';
import WithdrawalReviewModal from './WithdrawalReviewModal.jsx';

const PAGE_SIZE = 10;

const AFF_STATUS = {
  PENDING: { label: 'Pending', tone: 'warn' },
  APPROVED: { label: 'Approved', tone: 'ok' },
  REJECTED: { label: 'Rejected', tone: 'bad' }
};

const WITHDRAW_STATUS = {
  PENDING: { label: 'Pending Payout', tone: 'warn' },
  PAID: { label: 'Paid', tone: 'ok' },
  REJECTED: { label: 'Rejected', tone: 'bad' }
};

function formatInr(paise) {
  return `₹${(Number(paise || 0) / 100).toLocaleString('en-IN')}`;
}

export default function AffiliatesPage() {
  const fetchAll = useCallback(async () => {
    const [affRes, withRes] = await Promise.all([
      adminApi.getAffiliates(),
      adminApi.getAffiliateWithdrawals()
    ]);
    return {
      affiliates: affRes.affiliates || [],
      summary: affRes.summary || {},
      withdrawals: withRes.withdrawals || []
    };
  }, []);

  const { data, error, loading, reload } = useResource(fetchAll);

  const [tab, setTab] = useState('PENDING');
  const [query, setQuery] = useState('');
  const [page, setPage] = useState(1);
  const [openAffiliateId, setOpenAffiliateId] = useState(null);
  const [activeWithdrawal, setActiveWithdrawal] = useState(null);

  const affiliates = useMemo(() => data?.affiliates || [], [data]);
  const withdrawals = useMemo(() => data?.withdrawals || [], [data]);
  const summary = data?.summary || {};

  const filteredAffiliates = useMemo(() => {
    if (tab === 'WITHDRAWALS') return [];
    const needle = query.trim().toLowerCase();
    return affiliates.filter((a) => {
      if (tab !== 'ALL' && a.status !== tab) return false;
      if (!needle) return true;
      return [a.name, a.email, a.phone, a.affiliateCode, a.panNumber].some((v) =>
        String(v || '').toLowerCase().includes(needle)
      );
    });
  }, [affiliates, tab, query]);

  const filteredWithdrawals = useMemo(() => {
    if (tab !== 'WITHDRAWALS') return [];
    const needle = query.trim().toLowerCase();
    return withdrawals.filter((w) => {
      if (!needle) return true;
      return [
        w.affiliateName,
        w.affiliateEmail,
        w.affiliateCode,
        w.utrReference,
        w.bankSnapshot?.bankName,
        w.bankSnapshot?.bankIfsc
      ].some((v) => String(v || '').toLowerCase().includes(needle));
    });
  }, [withdrawals, tab, query]);

  const activeList = tab === 'WITHDRAWALS' ? filteredWithdrawals : filteredAffiliates;
  const paged = paginate(activeList, page, PAGE_SIZE);

  const tabs = [
    { key: 'PENDING', label: 'Pending KYC', count: summary.pendingCount || 0 },
    { key: 'APPROVED', label: 'Approved Partners', count: summary.approvedCount || 0 },
    { key: 'WITHDRAWALS', label: 'Withdrawal Requests', count: summary.pendingWithdrawalsCount || 0 },
    { key: 'REJECTED', label: 'Rejected', count: summary.rejectedCount || 0 },
    { key: 'ALL', label: 'All Affiliates', count: summary.totalAffiliates || 0 }
  ];

  const affiliateColumns = [
    {
      header: 'Partner',
      render: (row) => (
        <div>
          <div className="font-semibold text-ink">{row.name}</div>
          <div className="text-xs text-muted">{row.email}</div>
        </div>
      )
    },
    {
      header: 'Code / Bank',
      render: (row) => (
        <div className="text-xs">
          {row.affiliateCode ? (
            <div className="font-mono font-bold text-ink">{row.affiliateCode}</div>
          ) : (
            <div className="text-muted">Not assigned yet</div>
          )}
          <div className="text-muted">
            {row.bankName} ({row.bankAccountMasked})
          </div>
        </div>
      )
    },
    {
      header: 'KYC',
      render: (row) => (
        <div className="text-xs">
          <div className="font-mono">PAN: {row.panNumber}</div>
          <div className="text-muted">
            Aadhaar: XXXX-{row.aadhaarLast4 || '—'} • +{row.otherDocsCount || 0} files
          </div>
        </div>
      )
    },
    {
      header: 'Referrals & Earnings',
      render: (row) => (
        <div className="text-xs">
          <div className="font-semibold text-ink">{formatInr(row.totalEarnedPaise)} earned</div>
          <div className="text-muted">
            {row.signupsCount || 0} signups • Avail {formatInr(row.availableBalancePaise)}
          </div>
        </div>
      )
    },
    {
      header: 'Status',
      render: (row) => {
        const meta = AFF_STATUS[row.status] || AFF_STATUS.PENDING;
        return <Pill tone={meta.tone}>{meta.label}</Pill>;
      }
    },
    {
      header: 'Action',
      align: 'right',
      render: (row) => (
        <Button
          size="sm"
          variant={row.status === 'PENDING' ? 'primary' : 'default'}
          onClick={() => setOpenAffiliateId(row.id)}
        >
          {row.status === 'PENDING' ? 'Review KYC' : 'Inspect'}
        </Button>
      )
    }
  ];

  const withdrawalColumns = [
    {
      header: 'Partner',
      render: (row) => (
        <div>
          <div className="font-semibold text-ink">{row.affiliateName}</div>
          <div className="text-xs text-muted">
            {row.affiliateCode ? `${row.affiliateCode} • ` : ''}
            {row.affiliateEmail}
          </div>
        </div>
      )
    },
    {
      header: 'Bank Details',
      render: (row) => {
        const bank = row.bankSnapshot || {};
        return (
          <div className="text-xs">
            <div className="font-semibold text-ink">
              {bank.bankAccountHolder || '—'} ({bank.bankName || '—'})
            </div>
            <div className="font-mono text-muted">
              A/C {bank.bankAccountNumber || '—'} • {bank.bankIfsc || '—'}
            </div>
          </div>
        );
      }
    },
    {
      header: 'Amount',
      render: (row) => <span className="font-bold text-ink">{formatInr(row.amountPaise)}</span>
    },
    {
      header: 'Requested',
      render: (row) => <span className="text-xs text-muted">{formatDateTime(row.requestedAt)}</span>
    },
    {
      header: 'Status / UTR',
      render: (row) => {
        const meta = WITHDRAW_STATUS[row.status] || WITHDRAW_STATUS.PENDING;
        return (
          <div className="space-y-1">
            <Pill tone={meta.tone}>{meta.label}</Pill>
            {row.utrReference ? (
              <div className="font-mono text-[11px] text-muted">UTR: {row.utrReference}</div>
            ) : null}
          </div>
        );
      }
    },
    {
      header: 'Action',
      align: 'right',
      render: (row) =>
        row.status === 'PENDING' ? (
          <Button size="sm" variant="primary" onClick={() => setActiveWithdrawal(row)}>
            Pay / Review
          </Button>
        ) : (
          <span className="text-xs text-muted">Processed</span>
        )
    }
  ];

  return (
    <div className="space-y-5">
      <PageHeader
        title="Affiliate Program"
        subtitle="Review partner KYC documents, approve affiliate links, and settle bank payout withdrawals."
        actions={
          <Button variant="default" onClick={reload} disabled={loading}>
            <RefreshCw className={`size-4 ${loading ? 'animate-spin' : ''}`} />
            <span>Refresh</span>
          </Button>
        }
      />

      {error ? <LoadError what="Affiliate Program" message={error} onRetry={reload} /> : null}

      <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 lg:grid-cols-4">
        <KpiCard
          label="Pending Applications"
          value={summary.pendingCount || 0}
          hint="Awaiting KYC verification"
          icon={Clock}
          tone="warn"
        />
        <KpiCard
          label="Approved Partners"
          value={summary.approvedCount || 0}
          hint={`${summary.totalAffiliates || 0} total applicants`}
          icon={CheckCircle2}
          tone="ok"
        />
        <KpiCard
          label="Pending Payouts"
          value={formatInr(summary.pendingWithdrawalsPaise)}
          hint={`${summary.pendingWithdrawalsCount || 0} open withdrawal requests`}
          icon={Landmark}
          tone="info"
        />
        <KpiCard
          label="Total Commissions"
          value={formatInr(summary.totalEarnedPaise)}
          hint={`Withdrawn: ${formatInr(summary.totalWithdrawnPaise)}`}
          icon={BadgeIndianRupee}
          tone="accent"
        />
      </div>

      <Panel>
        <div className="flex flex-col justify-between gap-3 border-b border-line pr-4 sm:flex-row sm:items-center">
          <Tabs
            tabs={tabs}
            value={tab}
            onChange={(next) => {
              setTab(next);
              setPage(1);
            }}
            label="Affiliate views"
            className="border-b-0"
          />
          <div className="px-3 pb-3 sm:px-0 sm:pb-0">
            <SearchInput
              value={query}
              onChange={(val) => {
                setQuery(val);
                setPage(1);
              }}
              placeholder={
                tab === 'WITHDRAWALS' ? 'Search partner, bank, UTR...' : 'Search partner, email, code, PAN...'
              }
            />
          </div>
        </div>

        {loading && !data ? (
          <Loading label="Loading Affiliate Program..." />
        ) : tab === 'WITHDRAWALS' ? (
          <DataTable
            columns={withdrawalColumns}
            rows={paged.rows}
            rowKey={(r) => r.id}
            caption="Affiliate withdrawal requests"
            empty="No withdrawal requests match the current filter."
          />
        ) : (
          <DataTable
            columns={affiliateColumns}
            rows={paged.rows}
            rowKey={(r) => r.id}
            onRowClick={(row) => setOpenAffiliateId(row.id)}
            caption="Affiliate partner applications"
            empty="No affiliate applications found."
          />
        )}

        <Pager info={paged} onPage={setPage} />
      </Panel>

      <AffiliateReviewDrawer
        affiliateId={openAffiliateId}
        onClose={() => setOpenAffiliateId(null)}
        onUpdated={reload}
      />

      <WithdrawalReviewModal
        withdrawal={activeWithdrawal}
        onClose={() => setActiveWithdrawal(null)}
        onUpdated={reload}
      />
    </div>
  );
}
