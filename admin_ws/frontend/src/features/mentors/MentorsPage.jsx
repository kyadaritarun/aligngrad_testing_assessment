import { useCallback, useMemo, useState } from 'react';
import { Award, CheckCircle2, Clock, GraduationCap, RefreshCw, XCircle } from 'lucide-react';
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
import MentorReviewDrawer from './MentorReviewDrawer.jsx';

const PAGE_SIZE = 10;

const STATUS_META = {
  PENDING: { label: 'Pending Review', tone: 'warn' },
  APPROVED: { label: 'Verified Mentor', tone: 'ok' },
  REJECTED: { label: 'Rejected', tone: 'bad' }
};

export default function MentorsPage() {
  const fetcher = useCallback(() => adminApi.getMentors(), []);
  const { data, error, loading, reload } = useResource(fetcher);

  const [tab, setTab] = useState('PENDING');
  const [query, setQuery] = useState('');
  const [page, setPage] = useState(1);
  const [selectedMentor, setSelectedMentor] = useState(null);

  const mentors = useMemo(() => data?.mentors || [], [data]);
  const summary = data?.summary || {};

  const filtered = useMemo(() => {
    const needle = query.trim().toLowerCase();
    return mentors.filter((m) => {
      if (tab !== 'ALL' && m.verificationStatus !== tab) return false;
      if (!needle) return true;
      return [
        m.name,
        m.email,
        m.profession,
        m.organization,
        m.regNo,
        ...(m.skills || []),
        ...(m.mentorshipTopics || [])
      ].some((v) => String(v || '').toLowerCase().includes(needle));
    });
  }, [mentors, tab, query]);

  const info = paginate(filtered, page, PAGE_SIZE);

  const tabs = [
    { key: 'PENDING', label: 'Pending Review', count: summary.pendingCount || 0 },
    { key: 'APPROVED', label: 'Verified Mentors', count: summary.approvedCount || 0 },
    { key: 'REJECTED', label: 'Rejected', count: summary.rejectedCount || 0 },
    { key: 'ALL', label: 'All Mentors', count: summary.totalMentors || 0 }
  ];

  const columns = [
    {
      header: 'Mentor',
      render: (row) => (
        <div>
          <div className="font-semibold text-ink">{row.name}</div>
          <div className="text-xs text-muted">{row.email}</div>
        </div>
      )
    },
    {
      header: 'Profession & Exp',
      render: (row) => (
        <div className="text-xs">
          <div className="font-semibold text-ink">{row.profession}</div>
          <div className="text-muted">
            {row.organization ? `${row.organization} · ` : ''}
            {row.experienceYears || 0} yrs
          </div>
        </div>
      )
    },
    {
      header: 'Credentials',
      render: (row) => (
        <div className="text-xs text-muted">
          {(row.education || []).length} edu · {(row.certifications || []).length} certs ·{' '}
          {(row.mentorshipTopics || []).length} topics
        </div>
      )
    },
    {
      header: 'Mentees',
      render: (row) => (
        <div className="text-xs">
          <div className="font-semibold text-ink">
            {row.activeMenteesCount || 0}/{row.maxMentees || 5} active
          </div>
          <div className="text-muted">{row.pendingRequestsCount || 0} pending</div>
        </div>
      )
    },
    {
      header: 'Status',
      render: (row) => {
        const meta = STATUS_META[row.verificationStatus] || STATUS_META.PENDING;
        return <Pill tone={meta.tone}>{meta.label}</Pill>;
      }
    },
    {
      header: 'Action',
      align: 'right',
      render: (row) => (
        <Button
          size="sm"
          variant={row.verificationStatus === 'PENDING' ? 'primary' : 'default'}
          onClick={() => setSelectedMentor(row)}
        >
          {row.verificationStatus === 'PENDING' ? 'Review' : 'Inspect'}
        </Button>
      )
    }
  ];

  return (
    <div className="space-y-5">
      <PageHeader
        title="Mentors"
        subtitle="Verify mentor education, profession, experience, and certifications before they appear to students."
        actions={
          <Button variant="default" onClick={reload} disabled={loading}>
            <RefreshCw className={`size-4 ${loading ? 'animate-spin' : ''}`} />
            <span>Refresh</span>
          </Button>
        }
      />

      {error ? <LoadError what="Mentors" message={error} onRetry={reload} /> : null}

      <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 lg:grid-cols-4">
        <KpiCard label="Pending Review" value={summary.pendingCount || 0} icon={Clock} tone="warn" />
        <KpiCard label="Verified Mentors" value={summary.approvedCount || 0} icon={CheckCircle2} tone="ok" />
        <KpiCard label="Needs Update" value={summary.rejectedCount || 0} icon={XCircle} tone="bad" />
        <KpiCard label="Total Mentors" value={summary.totalMentors || 0} icon={GraduationCap} tone="accent" />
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
            label="Mentor verification tabs"
            className="border-b-0"
          />
          <div className="px-3 pb-3 sm:px-0 sm:pb-0">
            <SearchInput
              value={query}
              onChange={(val) => {
                setQuery(val);
                setPage(1);
              }}
              placeholder="Search mentor, profession, company, skill..."
            />
          </div>
        </div>

        {loading && !data ? (
          <Loading label="Loading mentors..." />
        ) : (
          <DataTable
            columns={columns}
            rows={info.rows}
            rowKey={(r) => r.id}
            onRowClick={(row) => setSelectedMentor(row)}
            caption="Mentor profiles"
            empty="No mentor profiles match this view."
          />
        )}

        <Pager info={info} onPage={setPage} />
      </Panel>

      <MentorReviewDrawer
        mentor={selectedMentor}
        onClose={() => setSelectedMentor(null)}
        onUpdated={(updated) => {
          if (updated) setSelectedMentor(updated);
          reload();
        }}
      />
    </div>
  );
}
