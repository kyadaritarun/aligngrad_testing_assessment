import { useMemo, useState } from 'react';
import {
  BadgeCheck,
  CheckCircle2,
  ChevronDown,
  ExternalLink,
  Eye,
  Inbox,
  Mail,
  MessageSquare,
  Search,
  Target,
  Users,
  X,
  XCircle
} from 'lucide-react';

const STATUS_TABS = [
  { key: 'PENDING', label: 'Pending' },
  { key: 'ACCEPTED', label: 'Accepted' },
  { key: 'DECLINED', label: 'Declined' },
  { key: 'COMPLETED', label: 'Completed' },
  { key: 'ALL', label: 'All' }
];

const STATUS_META = {
  PENDING: { label: 'Pending', pill: 'bg-[#FEF3C7] text-[#92400E]', dot: 'bg-[#D97706]' },
  ACCEPTED: { label: 'Accepted', pill: 'bg-[#ECFDF5] text-[#047857]', dot: 'bg-[#059669]' },
  DECLINED: { label: 'Declined', pill: 'bg-[#FEF2F2] text-[#991B1B]', dot: 'bg-[#DC2626]' },
  COMPLETED: { label: 'Completed', pill: 'bg-[#EFF6FF] text-[#1D4ED8]', dot: 'bg-[#0167F6]' },
  WITHDRAWN: { label: 'Withdrawn', pill: 'bg-[#F1F5F9] text-[#475569]', dot: 'bg-[#64748B]' }
};

function initialsOf(name) {
  const parts = String(name || '')
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  if (parts.length >= 2) return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return 'S';
}

function formatDate(d) {
  if (!d) return '—';
  try {
    return new Date(d).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' });
  } catch {
    return '—';
  }
}

export default function MentorRequestsView({
  requests = [],
  stats,
  requestFilter,
  onChangeFilter,
  onOpenAction,
  onOpenChat
}) {
  const [search, setSearch] = useState('');
  const [topicFilter, setTopicFilter] = useState('');
  const [inspectingReq, setInspectingReq] = useState(null);

  const countsByStatus = useMemo(() => {
    const map = { ALL: requests.length, PENDING: 0, ACCEPTED: 0, DECLINED: 0, COMPLETED: 0 };
    for (const r of requests) {
      if (map[r.status] !== undefined) map[r.status] += 1;
    }
    return map;
  }, [requests]);

  const topicOptions = useMemo(() => {
    const set = new Set();
    for (const r of requests) {
      if (r.topic) set.add(r.topic);
    }
    return [...set].sort((a, b) => a.localeCompare(b));
  }, [requests]);

  const visibleRequests = useMemo(() => {
    const needle = search.trim().toLowerCase();
    return requests.filter((r) => {
      if (requestFilter !== 'ALL' && r.status !== requestFilter) return false;
      if (topicFilter && r.topic !== topicFilter) return false;
      if (needle) {
        const hay = [
          r.student?.name,
          r.student?.regNo,
          r.student?.educationSummary,
          r.topic,
          r.message,
          ...(r.student?.goalTitles || []),
          ...(r.student?.verifiedSkills || []).map((s) => s.name)
        ]
          .filter(Boolean)
          .join(' ')
          .toLowerCase();
        if (!hay.includes(needle)) return false;
      }
      return true;
    });
  }, [requests, requestFilter, topicFilter, search]);

  const maxMentees = Number(stats?.maxMentees) || 5;
  const activeCount = Number(stats?.activeMenteesCount) || 0;
  const availableSlots = Math.max(0, Number(stats?.availableSlots ?? maxMentees - activeCount));

  return (
    <div className="space-y-5">
      {/* Underline Status Tabs + Slot Capacity Badge */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#E2E8F0] dark:border-outline-variant">
        <div className="flex flex-wrap items-center gap-5 sm:gap-6">
          {STATUS_TABS.map((t) => {
            const active = requestFilter === t.key;
            const count = countsByStatus[t.key] || 0;
            return (
              <button
                key={t.key}
                type="button"
                onClick={() => onChangeFilter(t.key)}
                className={`inline-flex items-center gap-2 pb-3 text-xs sm:text-sm font-bold border-b-2 -mb-px cursor-pointer transition-colors ${
                  active
                    ? 'border-[#0167F6] text-[#0F172A] dark:text-heading'
                    : 'border-transparent text-[#64748B] dark:text-slate-400 hover:text-[#0F172A]'
                }`}
              >
                <span>{t.label}</span>
                <span
                  className={`px-2 py-0.5 rounded-full text-[11px] font-bold leading-none ${
                    active ? 'bg-[#0167F6] text-white' : 'bg-[#E2E8F0] text-[#475569]'
                  }`}
                >
                  {count}
                </span>
              </button>
            );
          })}
        </div>

        <div
          className={`mb-2 inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold border ${
            availableSlots > 0
              ? 'bg-[#EFF6FF] border-[#BFDBFE] text-[#1D4ED8]'
              : 'bg-[#FEF3C7] border-[#FDE68A] text-[#92400E]'
          }`}
        >
          <Users className="w-3.5 h-3.5" />
          <span>
            {activeCount} / {maxMentees} slots filled · {availableSlots} open
          </span>
        </div>
      </div>

      {/* Unified Search & Topic Filter Toolbar */}
      <div className="rounded-2xl bg-white dark:bg-surface-container-lowest border border-[#E2E8F0] dark:border-outline-variant flex flex-col sm:flex-row divide-y sm:divide-y-0 sm:divide-x divide-[#E2E8F0] dark:divide-outline-variant overflow-hidden shadow-2xs">
        <div className="flex-1 flex items-center pl-4 pr-3">
          <Search className="w-4 h-4 text-[#64748B] shrink-0" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search by student name, topic, education, verified skill, or goal..."
            className="w-full bg-transparent px-3 py-2.5 text-sm text-[#0F172A] dark:text-on-surface placeholder:text-[#94A3B8] focus:outline-none"
          />
        </div>

        <div className="sm:w-56 relative flex items-center">
          <select
            value={topicFilter}
            onChange={(e) => setTopicFilter(e.target.value)}
            aria-label="Filter by mentorship topic"
            className="appearance-none w-full bg-transparent pl-4 pr-9 py-2.5 text-sm font-medium text-[#0F172A] dark:text-on-surface focus:outline-none cursor-pointer"
          >
            <option value="">All Mentorship Topics</option>
            {topicOptions.map((topic) => (
              <option key={topic} value={topic}>
                {topic}
              </option>
            ))}
          </select>
          <ChevronDown className="w-4 h-4 text-[#64748B] pointer-events-none absolute right-3" />
        </div>
      </div>

      {/* Clean Data Table or Empty State */}
      {visibleRequests.length === 0 ? (
        <section className="rounded-2xl bg-white dark:bg-surface-container-lowest border border-[#E2E8F0] dark:border-outline-variant p-12 text-center space-y-2.5 shadow-2xs">
          <Inbox className="w-8 h-8 text-[#94A3B8] mx-auto" />
          <div className="text-base font-bold text-[#0F172A] dark:text-heading">
            No {requestFilter === 'ALL' ? '' : `${requestFilter.toLowerCase()} `}mentorship requests
          </div>
          <p className="text-xs text-[#64748B] max-w-md mx-auto">
            {search || topicFilter
              ? 'No requests matched your search or topic filter.'
              : 'When students apply to connect with you, their requests, verified skills, and career goals appear here.'}
          </p>
          {(search || topicFilter || requestFilter !== 'ALL') ? (
            <div className="pt-2 flex justify-center gap-2">
              {search || topicFilter ? (
                <button
                  type="button"
                  onClick={() => {
                    setSearch('');
                    setTopicFilter('');
                  }}
                  className="h-9 px-3.5 rounded-xl border border-[#CBD5E1] bg-white hover:bg-[#F8FAFC] text-xs font-semibold text-[#0F172A] cursor-pointer"
                >
                  Clear Filters
                </button>
              ) : null}
              {requestFilter !== 'ALL' && countsByStatus.ALL > 0 ? (
                <button
                  type="button"
                  onClick={() => onChangeFilter('ALL')}
                  className="h-9 px-3.5 rounded-xl bg-[#0167F6] hover:bg-[#0052C8] text-white text-xs font-semibold cursor-pointer"
                >
                  Show All Requests ({countsByStatus.ALL})
                </button>
              ) : null}
            </div>
          ) : null}
        </section>
      ) : (
        <div className="rounded-2xl bg-white dark:bg-surface-container-lowest border border-[#E2E8F0] dark:border-outline-variant overflow-hidden shadow-2xs">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-[#F8FAFC] dark:bg-surface-container border-b border-[#E2E8F0] dark:border-outline-variant text-[11px] font-bold uppercase tracking-wider text-[#64748B] dark:text-slate-400">
                  <th className="py-3.5 pl-6 pr-4 font-bold">Student</th>
                  <th className="py-3.5 px-4 font-bold">Topic &amp; Message</th>
                  <th className="py-3.5 px-4 font-bold">Skills &amp; Goals</th>
                  <th className="py-3.5 px-4 font-bold">Status</th>
                  <th className="py-3.5 pl-4 pr-6 font-bold text-right">Action</th>
                </tr>
              </thead>

              <tbody className="divide-y divide-[#E2E8F0] dark:divide-outline-variant">
                {visibleRequests.map((reqRow) => {
                  const student = reqRow.student || {};
                  const meta = STATUS_META[reqRow.status] || STATUS_META.PENDING;
                  const tags = [
                    ...(student.goalTitles || []).map((g) => ({ type: 'goal', label: g })),
                    ...(student.verifiedSkills || []).map((sk) => ({ type: 'skill', label: `${sk.name} ${sk.rating}/10` }))
                  ];
                  const shownTags = tags.slice(0, 1);
                  const remainingTags = tags.length - shownTags.length;

                  return (
                    <tr
                      key={reqRow.id}
                      onClick={() => setInspectingReq(reqRow)}
                      className="hover:bg-[#F8FAFC]/90 dark:hover:bg-surface-container/50 transition-colors cursor-pointer group"
                    >
                      {/* Column 1: Student */}
                      <td className="py-4 pl-6 pr-4 align-middle">
                        <div className="flex items-center gap-3 min-w-[200px]">
                          <div className="w-10 h-10 rounded-full bg-[#E8EEFF] text-[#0167F6] text-xs font-bold flex items-center justify-center shrink-0 overflow-hidden border border-[#C7D8FF]">
                            {student.avatarUrl ? (
                              <img src={student.avatarUrl} alt={student.name} className="w-full h-full object-cover" />
                            ) : (
                              initialsOf(student.name)
                            )}
                          </div>
                          <div className="min-w-0">
                            <div className="flex items-center gap-1.5">
                              <span className="font-bold text-sm text-[#0F172A] dark:text-heading truncate max-w-[165px] group-hover:text-[#0167F6] transition-colors">
                                {student.name}
                              </span>
                              {student.publicProfile && student.username ? (
                                <a
                                  href={`/u/${encodeURIComponent(student.username)}`}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  onClick={(e) => e.stopPropagation()}
                                  title="View verified student profile"
                                  aria-label={`View verified profile of ${student.name}`}
                                  className="text-[#0167F6] hover:text-[#0052C8] shrink-0"
                                >
                                  <ExternalLink className="w-3.5 h-3.5" />
                                </a>
                              ) : null}
                            </div>
                            <p className="text-xs text-[#64748B] truncate max-w-[210px] mt-0.5">
                              {student.educationSummary || (student.regNo ? `ID ${student.regNo}` : 'Student')}
                            </p>
                            <p className="text-[11px] text-[#94A3B8] mt-0.5">
                              {student.regNo ? `${student.regNo} · ` : ''}
                              {formatDate(reqRow.createdAt)}
                            </p>
                          </div>
                        </div>
                      </td>

                      {/* Column 2: Topic & 1-line compact message preview */}
                      <td className="py-4 px-4 align-middle max-w-[250px]">
                        <div className="text-xs font-bold text-[#0F172A] dark:text-heading truncate">
                          {reqRow.topic}
                        </div>
                        <p className="text-xs text-[#64748B] truncate mt-1">
                          {reqRow.message}
                        </p>
                      </td>

                      {/* Column 3: Goals & Verified Skills (single horizontal line) */}
                      <td className="py-4 px-4 align-middle whitespace-nowrap">
                        {tags.length === 0 ? (
                          <span className="text-xs text-[#94A3B8]">—</span>
                        ) : (
                          <div className="inline-flex items-center gap-1.5">
                            {shownTags.map((tag) => (
                              <span
                                key={`${tag.type}-${tag.label}`}
                                className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border text-xs font-semibold max-w-[160px] truncate ${
                                  tag.type === 'skill'
                                    ? 'bg-[#ECFDF5] border-[#A7F3D0] text-[#047857]'
                                    : 'bg-[#F1F5F9] border-[#E2E8F0] text-[#334155]'
                                }`}
                              >
                                <span className="truncate">{tag.label}</span>
                              </span>
                            ))}
                            {remainingTags > 0 ? (
                              <span
                                title={tags.slice(1).map((t) => t.label).join(', ')}
                                className="px-2 py-1 rounded-lg bg-[#F8FAFC] border border-[#E2E8F0] text-[#64748B] text-xs font-semibold"
                              >
                                +{remainingTags}
                              </span>
                            ) : null}
                          </div>
                        )}
                      </td>

                      {/* Column 4: Status */}
                      <td className="py-4 px-4 align-middle whitespace-nowrap">
                        <span className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-bold ${meta.pill}`}>
                          <span className={`w-1.5 h-1.5 rounded-full ${meta.dot}`} />
                          <span>{meta.label}</span>
                        </span>
                      </td>

                      {/* Column 5: Actions */}
                      <td className="py-4 pl-4 pr-6 align-middle text-right whitespace-nowrap" onClick={(e) => e.stopPropagation()}>
                        <div className="inline-flex items-center justify-end gap-2">
                          <button
                            type="button"
                            onClick={() => setInspectingReq(reqRow)}
                            title="View full request details"
                            aria-label={`View request details from ${student.name}`}
                            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-[#CBD5E1] bg-white hover:bg-[#F8FAFC] text-xs font-bold text-[#0F172A] cursor-pointer transition-colors"
                          >
                            <Eye className="w-3.5 h-3.5 text-[#64748B]" />
                            <span>View</span>
                          </button>

                          {reqRow.status === 'PENDING' ? (
                            <>
                              <button
                                type="button"
                                onClick={() => onOpenAction(reqRow, 'DECLINE')}
                                className="inline-flex items-center gap-1 px-3 py-2 rounded-xl border border-[#FECACA] bg-white text-[#DC2626] hover:bg-[#FEF2F2] text-xs font-bold cursor-pointer transition-colors"
                              >
                                <XCircle className="w-3.5 h-3.5" />
                                <span>Decline</span>
                              </button>
                              <button
                                type="button"
                                onClick={() => onOpenAction(reqRow, 'ACCEPT')}
                                className="inline-flex items-center gap-1 px-3.5 py-2 rounded-xl bg-[#0167F6] hover:bg-[#0052C8] text-white text-xs font-bold cursor-pointer transition-colors"
                              >
                                <CheckCircle2 className="w-3.5 h-3.5" />
                                <span>Accept</span>
                              </button>
                            </>
                          ) : reqRow.status === 'ACCEPTED' ? (
                            <button
                              type="button"
                              onClick={() => onOpenChat(reqRow)}
                              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#0167F6] hover:bg-[#0052C8] text-white text-xs font-bold cursor-pointer transition-colors"
                            >
                              <MessageSquare className="w-3.5 h-3.5" />
                              <span>Message</span>
                              {reqRow.unreadCount > 0 ? (
                                <span className="px-1.5 py-0.5 rounded-full bg-white text-[#0167F6] text-[10px] font-extrabold leading-none">
                                  {reqRow.unreadCount}
                                </span>
                              ) : null}
                            </button>
                          ) : reqRow.status === 'COMPLETED' ? (
                            <button
                              type="button"
                              onClick={() => onOpenChat(reqRow)}
                              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-[#EFF6FF] border border-[#BFDBFE] text-[#1D4ED8] hover:bg-[#DBEAFE] text-xs font-bold cursor-pointer transition-colors"
                            >
                              <MessageSquare className="w-3.5 h-3.5" />
                              <span>History</span>
                            </button>
                          ) : null}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Full Request Detail Modal */}
      {inspectingReq ? (
        <div
          className="fixed inset-0 z-50 bg-black/45 backdrop-blur-[1px] flex items-center justify-center p-4"
          onClick={() => setInspectingReq(null)}
        >
          <div
            className="w-full max-w-xl rounded-2xl bg-white dark:bg-surface-container-lowest border border-[#E2E8F0] dark:border-outline-variant shadow-2xl overflow-hidden"
            onClick={(e) => e.stopPropagation()}
            role="dialog"
            aria-modal="true"
            aria-label="Student mentorship request details"
          >
            {(() => {
              const s = inspectingReq.student || {};
              const meta = STATUS_META[inspectingReq.status] || STATUS_META.PENDING;
              return (
                <>
                  {/* Modal Header */}
                  <div className="px-6 py-4 border-b border-[#E2E8F0] dark:border-outline-variant flex items-center justify-between gap-3">
                    <div className="flex items-center gap-3 min-w-0">
                      <div className="w-11 h-11 rounded-full bg-[#E8EEFF] text-[#0167F6] text-sm font-bold flex items-center justify-center shrink-0 overflow-hidden border border-[#C7D8FF]">
                        {s.avatarUrl ? (
                          <img src={s.avatarUrl} alt={s.name} className="w-full h-full object-cover" />
                        ) : (
                          initialsOf(s.name)
                        )}
                      </div>
                      <div className="min-w-0">
                        <div className="flex items-center gap-2 flex-wrap">
                          <h3 className="text-base font-bold text-[#0F172A] dark:text-heading truncate">{s.name}</h3>
                          <span className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-bold ${meta.pill}`}>
                            <span className={`w-1.5 h-1.5 rounded-full ${meta.dot}`} />
                            <span>{meta.label}</span>
                          </span>
                        </div>
                        <p className="text-xs text-[#64748B] truncate mt-0.5">
                          {s.educationSummary ? `${s.educationSummary} · ` : ''}
                          {s.regNo ? `${s.regNo} · ` : ''}Requested {formatDate(inspectingReq.createdAt)}
                        </p>
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={() => setInspectingReq(null)}
                      aria-label="Close request details"
                      className="w-8 h-8 rounded-lg border border-[#E2E8F0] flex items-center justify-center text-[#64748B] hover:text-[#0F172A] cursor-pointer shrink-0"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  </div>

                  {/* Modal Body */}
                  <div className="p-6 space-y-4 max-h-[70vh] overflow-y-auto">
                    <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                      <div className="flex items-center gap-2">
                        <span className="font-semibold text-[#64748B]">Topic:</span>
                        <span className="px-2.5 py-1 rounded-lg bg-[#EFF6FF] border border-[#BFDBFE] text-[#1D4ED8] font-bold">
                          {inspectingReq.topic}
                        </span>
                      </div>
                      {s.publicProfile && s.username ? (
                        <a
                          href={`/u/${encodeURIComponent(s.username)}`}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 font-bold text-[#0167F6] hover:underline"
                        >
                          <span>Verified Profile</span>
                          <ExternalLink className="w-3.5 h-3.5" />
                        </a>
                      ) : null}
                    </div>

                    <div className="rounded-xl bg-[#F8FAFC] dark:bg-background border border-[#E2E8F0] dark:border-outline-variant p-4 space-y-1.5 min-w-0">
                      <div className="text-[11px] font-bold uppercase tracking-wider text-[#64748B]">
                        Student Request Message
                      </div>
                      <p className="text-sm text-[#0F172A] dark:text-on-surface leading-relaxed whitespace-pre-line wrap-anywhere">
                        {inspectingReq.message}
                      </p>
                    </div>

                    {inspectingReq.mentorResponseNote ? (
                      <div className="rounded-xl bg-[#EFF6FF]/60 border border-[#BFDBFE] p-3.5 space-y-1 min-w-0">
                        <div className="text-[11px] font-bold uppercase tracking-wider text-[#1D4ED8]">
                          Your Response Note
                        </div>
                        <p className="text-xs text-[#334155] leading-relaxed wrap-anywhere">
                          &ldquo;{inspectingReq.mentorResponseNote}&rdquo;
                        </p>
                      </div>
                    ) : null}

                    {s.email ? (
                      <div className="flex items-center gap-2 text-xs text-[#0F172A] dark:text-on-surface">
                        <Mail className="w-3.5 h-3.5 text-[#64748B] shrink-0" />
                        <span className="font-mono">{s.email}</span>
                      </div>
                    ) : null}

                    {(s.goalTitles?.length || 0) > 0 || (s.verifiedSkills?.length || 0) > 0 ? (
                      <div className="space-y-2.5 pt-1">
                        {s.goalTitles?.length > 0 ? (
                          <div className="space-y-1.5">
                            <div className="text-[11px] font-bold uppercase tracking-wider text-[#64748B]">
                              Career Goals
                            </div>
                            <div className="flex flex-wrap gap-1.5">
                              {s.goalTitles.map((g) => (
                                <span
                                  key={g}
                                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[#F1F5F9] border border-[#E2E8F0] text-[#334155] text-xs font-semibold"
                                >
                                  <Target className="w-3 h-3 text-[#0167F6]" />
                                  <span>{g}</span>
                                </span>
                              ))}
                            </div>
                          </div>
                        ) : null}

                        {s.verifiedSkills?.length > 0 ? (
                          <div className="space-y-1.5">
                            <div className="text-[11px] font-bold uppercase tracking-wider text-[#64748B]">
                              Verified Skills
                            </div>
                            <div className="flex flex-wrap gap-1.5">
                              {s.verifiedSkills.map((sk) => (
                                <span
                                  key={sk.name}
                                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[#ECFDF5] border border-[#A7F3D0] text-[#047857] text-xs font-semibold"
                                >
                                  <BadgeCheck className="w-3.5 h-3.5" />
                                  <span>
                                    {sk.name} · {sk.rating}/10
                                  </span>
                                </span>
                              ))}
                            </div>
                          </div>
                        ) : null}
                      </div>
                    ) : null}
                  </div>

                  {/* Modal Footer */}
                  <div className="px-6 py-4 border-t border-[#E2E8F0] dark:border-outline-variant bg-[#F8FAFC] dark:bg-background flex flex-wrap items-center justify-end gap-2">
                    <button
                      type="button"
                      onClick={() => setInspectingReq(null)}
                      className="px-4 py-2 rounded-xl border border-[#CBD5E1] bg-white text-xs font-bold text-[#0F172A] hover:bg-[#F8FAFC] cursor-pointer"
                    >
                      Close
                    </button>

                    {inspectingReq.status === 'PENDING' ? (
                      <>
                        <button
                          type="button"
                          onClick={() => {
                            const target = inspectingReq;
                            setInspectingReq(null);
                            onOpenAction(target, 'DECLINE');
                          }}
                          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl border border-[#FECACA] bg-white text-[#DC2626] hover:bg-[#FEF2F2] text-xs font-bold cursor-pointer"
                        >
                          <XCircle className="w-3.5 h-3.5" />
                          <span>Decline</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            const target = inspectingReq;
                            setInspectingReq(null);
                            onOpenAction(target, 'ACCEPT');
                          }}
                          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#0167F6] hover:bg-[#0052C8] text-white text-xs font-bold cursor-pointer"
                        >
                          <CheckCircle2 className="w-3.5 h-3.5" />
                          <span>Accept Request</span>
                        </button>
                      </>
                    ) : inspectingReq.status === 'ACCEPTED' ? (
                      <>
                        <button
                          type="button"
                          onClick={() => {
                            const target = inspectingReq;
                            setInspectingReq(null);
                            onOpenAction(target, 'COMPLETE');
                          }}
                          className="px-4 py-2 rounded-xl border border-[#CBD5E1] bg-white text-xs font-bold text-[#0F172A] hover:bg-[#F8FAFC] cursor-pointer"
                        >
                          Mark Completed
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            const target = inspectingReq;
                            setInspectingReq(null);
                            onOpenChat(target);
                          }}
                          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#0167F6] hover:bg-[#0052C8] text-white text-xs font-bold cursor-pointer"
                        >
                          <MessageSquare className="w-3.5 h-3.5" />
                          <span>Message Mentee</span>
                        </button>
                      </>
                    ) : inspectingReq.status === 'COMPLETED' ? (
                      <button
                        type="button"
                        onClick={() => {
                          const target = inspectingReq;
                          setInspectingReq(null);
                          onOpenChat(target);
                        }}
                        className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#0167F6] hover:bg-[#0052C8] text-white text-xs font-bold cursor-pointer"
                      >
                        <MessageSquare className="w-3.5 h-3.5" />
                        <span>View Chat History</span>
                      </button>
                    ) : null}
                  </div>
                </>
              );
            })()}
          </div>
        </div>
      ) : null}
    </div>
  );
}
