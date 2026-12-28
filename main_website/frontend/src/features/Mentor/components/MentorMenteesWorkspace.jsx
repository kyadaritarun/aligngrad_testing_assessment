import { useMemo, useState } from 'react';
import {
  BadgeCheck,
  Check,
  CheckCircle2,
  Copy,
  ExternalLink,
  Lock,
  Mail,
  MessageSquare,
  Phone,
  Users,
  XCircle
} from 'lucide-react';
import MentorshipChatSurface from './MentorshipChatSurface';

const STATUS_BADGE = {
  ACCEPTED: 'bg-[#ECFDF5] text-[#047857] border-[#A7F3D0]',
  PENDING: 'bg-[#FEF3C7] text-[#92400E] border-[#FDE68A]',
  COMPLETED: 'bg-[#EFF6FF] text-[#1D4ED8] border-[#BFDBFE]',
  DECLINED: 'bg-[#FEF2F2] text-[#991B1B] border-[#FECACA]',
  WITHDRAWN: 'bg-[#F1F5F9] text-[#475569] border-[#E2E8F0]'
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

function formatShortDate(value) {
  if (!value) return '—';
  try {
    return new Date(value).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' });
  } catch {
    return '—';
  }
}

function formatShortTime(value) {
  if (!value) return '';
  try {
    return new Date(value).toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' });
  } catch {
    return '';
  }
}

function messagePreviewOf(reqRow) {
  if (reqRow?.lastMessage?.text) return reqRow.lastMessage.text;
  if (reqRow?.lastMessage?.fileUrl) return 'Shared an attachment';
  return reqRow?.message || '';
}

/**
 * 3-column Active Mentees & Requests workspace:
 * Left: filterable list + message previews; Center: 1:1 live chat (or review actions);
 * Right: Mentee profile, contact details with Copy button, career goals, and notes.
 */
export default function MentorMenteesWorkspace({
  requests = [],
  token,
  currentUserId,
  onOpenAction,
  onMessagesRead,
  onNotify
}) {
  const [statusFilter, setStatusFilter] = useState('ACCEPTED');
  const [selectedId, setSelectedId] = useState(null);
  const [copiedId, setCopiedId] = useState(null);

  const visibleRequests = useMemo(
    () => requests.filter((r) => r.status === 'ACCEPTED' || r.status === 'PENDING' || r.status === 'COMPLETED'),
    [requests]
  );

  const acceptedCount = useMemo(() => visibleRequests.filter((r) => r.status === 'ACCEPTED').length, [visibleRequests]);
  const pendingCount = useMemo(() => visibleRequests.filter((r) => r.status === 'PENDING').length, [visibleRequests]);
  const completedCount = useMemo(() => visibleRequests.filter((r) => r.status === 'COMPLETED').length, [visibleRequests]);

  const filteredRequests = useMemo(
    () => visibleRequests.filter((r) => r.status === statusFilter),
    [visibleRequests, statusFilter]
  );

  const selected =
    filteredRequests.find((r) => r.id === selectedId) ||
    filteredRequests[0] ||
    null;

  const handleCopyEmail = async (reqId, email) => {
    if (!email) return;
    try {
      await navigator.clipboard.writeText(email);
      setCopiedId(reqId);
      setTimeout(() => {
        setCopiedId((prev) => (prev === reqId ? null : prev));
      }, 2000);
    } catch {
      onNotify?.(`Student email: ${email}`);
    }
  };

  if (visibleRequests.length === 0) {
    return (
      <section className="rounded-2xl bg-surface-container-lowest border border-outline-variant p-10 text-center space-y-2">
        <Users className="w-8 h-8 text-slate-400 mx-auto" />
        <h2 className="text-base font-bold text-heading">No Active Mentees Yet</h2>
        <p className="text-xs sm:text-sm text-slate-500">
          When you accept incoming student mentorship requests, you can chat 1:1 and track mentees here.
        </p>
      </section>
    );
  }

  const student = selected?.student || {};
  const isSelectedChatOpen = selected && (selected.status === 'ACCEPTED' || selected.status === 'COMPLETED');

  return (
    <section className="lg:flex-1 lg:min-h-0 rounded-2xl bg-white dark:bg-surface-container-lowest border border-[#E2E8F0] dark:border-outline-variant shadow-2xs overflow-hidden grid lg:grid-cols-12 divide-y lg:divide-y-0 lg:divide-x divide-[#E2E8F0] dark:divide-outline-variant">
      {/* Column 1: Mentees & Requests List */}
      <aside className="lg:col-span-3 min-w-0 flex flex-col lg:h-full lg:min-h-0 bg-white dark:bg-surface-container-lowest">
        <div className="p-4 border-b border-[#E2E8F0] dark:border-outline-variant space-y-3 shrink-0">
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-sm font-bold text-[#0F172A] dark:text-heading">Mentees &amp; Requests</h2>
            <span className="text-xs font-medium text-[#64748B]">{visibleRequests.length} total</span>
          </div>

          <div className="flex flex-nowrap items-center gap-1 overflow-x-auto [scrollbar-width:none]">
            {[
              { key: 'ACCEPTED', label: `Accepted (${acceptedCount})` },
              { key: 'PENDING', label: `Pending (${pendingCount})` },
              { key: 'COMPLETED', label: `Completed (${completedCount})` }
            ].map((opt) => (
              <button
                key={opt.key}
                type="button"
                onClick={() => setStatusFilter(opt.key)}
                className={`flex-1 whitespace-nowrap px-2 py-1 rounded-full text-[11px] text-center cursor-pointer transition-colors ${
                  statusFilter === opt.key
                    ? 'bg-[#0167F6] text-white font-bold shadow-2xs'
                    : 'bg-[#F1F5F9] dark:bg-background text-[#475569] dark:text-slate-300 hover:bg-[#E2E8F0] font-semibold'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>

        {filteredRequests.length === 0 ? (
          <div className="p-6 text-center space-y-2 flex-1 flex flex-col items-center justify-center">
            <Users className="w-6 h-6 text-[#94A3B8]" />
            <p className="text-xs font-semibold text-[#0F172A] dark:text-on-surface">
              No {statusFilter.toLowerCase()} mentees
            </p>
            <p className="text-[11px] text-[#64748B]">Switch status filters above to view other requests.</p>
          </div>
        ) : (
          <div className="flex-1 overflow-y-auto divide-y divide-[#F1F5F9] dark:divide-outline-variant">
            {filteredRequests.map((reqRow) => {
              const s = reqRow.student || {};
              const isSelected = selected?.id === reqRow.id;
              const isAccepted = reqRow.status === 'ACCEPTED';
              const preview = messagePreviewOf(reqRow);
              const timestamp = formatShortTime(reqRow.lastMessage?.createdAt || reqRow.createdAt);

              return (
                <button
                  key={reqRow.id}
                  type="button"
                  onClick={() => setSelectedId(reqRow.id)}
                  className={`w-full text-left p-4 space-y-2.5 cursor-pointer transition-colors ${
                    isSelected
                      ? 'border-l-[3px] border-l-[#0167F6] bg-[#F8FAFC] dark:bg-surface-container'
                      : 'border-l-[3px] border-l-transparent hover:bg-[#F8FAFC]/60 dark:hover:bg-surface-container/50'
                  }`}
                >
                  <div className="flex items-start gap-2.5">
                    <div className="relative shrink-0">
                      <div className="w-9 h-9 rounded-full bg-[#E8EEFF] text-[#0167F6] text-xs font-bold flex items-center justify-center overflow-hidden border border-[#C7D8FF]">
                        {s.avatarUrl ? (
                          <img src={s.avatarUrl} alt={s.name} className="w-full h-full object-cover" />
                        ) : (
                          initialsOf(s.name)
                        )}
                      </div>
                      {isAccepted ? (
                        <span className="absolute bottom-0 right-0 w-2.5 h-2.5 rounded-full bg-emerald-500 ring-2 ring-white" />
                      ) : null}
                    </div>

                    <div className="min-w-0 flex-1">
                      <div className="flex items-start justify-between gap-2">
                        <span className="text-sm font-bold text-[#0F172A] dark:text-heading leading-snug line-clamp-2">
                          {s.name}
                        </span>
                        <span
                          className={`px-2 py-0.5 rounded-full text-[10px] font-bold uppercase border shrink-0 ${
                            STATUS_BADGE[reqRow.status] || STATUS_BADGE.PENDING
                          }`}
                        >
                          {reqRow.status}
                        </span>
                      </div>
                      <p className="text-xs text-[#64748B] truncate mt-0.5">{reqRow.topic}</p>
                    </div>
                  </div>

                  {preview ? (
                    <p className="text-xs text-[#475569] dark:text-slate-300 truncate">{preview}</p>
                  ) : null}

                  <div className="flex items-center justify-between gap-2 text-[11px] text-[#64748B]">
                    <span className="truncate">Requested {formatShortDate(reqRow.createdAt)}</span>
                    <div className="flex items-center gap-1.5 shrink-0">
                      {reqRow.unreadCount > 0 && !isSelected ? (
                        <span className="px-1.5 py-0.5 rounded-full bg-[#0167F6] text-white text-[10px] font-bold leading-none">
                          {reqRow.unreadCount}
                        </span>
                      ) : null}
                      {timestamp ? <span>{timestamp}</span> : null}
                    </div>
                  </div>
                </button>
              );
            })}
          </div>
        )}
      </aside>

      {/* Column 2: 1:1 Chat Workspace or Pending Decision */}
      <div className="lg:col-span-6 flex flex-col min-w-0 h-[520px] lg:h-full lg:min-h-0">
        {!selected ? (
          <div className="flex-1 flex flex-col items-center justify-center p-8 text-center space-y-2">
            <MessageSquare className="w-8 h-8 text-[#94A3B8]" />
            <p className="text-sm font-bold text-[#0F172A] dark:text-heading">Select a mentee to open chat</p>
            <p className="text-xs text-[#64748B] max-w-xs">
              Pick an accepted or completed mentee from the left column to message them 1:1.
            </p>
          </div>
        ) : isSelectedChatOpen ? (
          <MentorshipChatSurface
            key={selected.id}
            request={selected}
            token={token}
            currentUserId={currentUserId}
            theme="mentor"
            variant="panel"
            compactHeader
            headerActions={
              selected.status === 'ACCEPTED' ? (
                <button
                  type="button"
                  onClick={() => onOpenAction?.(selected, 'COMPLETE')}
                  className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full border border-[#CBD5E1] dark:border-outline-variant bg-white dark:bg-background hover:bg-[#F8FAFC] text-xs font-semibold text-[#0F172A] dark:text-on-surface cursor-pointer transition-colors"
                >
                  <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
                  <span>Mark Completed</span>
                </button>
              ) : null
            }
            onMessagesRead={onMessagesRead}
            className="h-full"
          />
        ) : (
          <div className="flex-1 flex flex-col justify-between p-6 bg-white dark:bg-background">
            <div className="space-y-4">
              <div className="flex items-start justify-between gap-3 border-b border-[#E2E8F0] pb-4">
                <div>
                  <h2 className="text-base font-bold text-[#0F172A] dark:text-heading">{student.name}</h2>
                  <p className="text-xs text-[#64748B] mt-0.5">
                    {student.educationSummary ? `${student.educationSummary} · ` : ''}Topic: {selected.topic}
                  </p>
                </div>
                <span className={`px-2.5 py-0.5 rounded-full text-[11px] font-bold uppercase border ${STATUS_BADGE.PENDING}`}>
                  PENDING
                </span>
              </div>

              <div className="rounded-xl bg-[#F8FAFC] border border-[#E2E8F0] p-4 space-y-2 min-w-0">
                <div className="text-[11px] font-bold uppercase tracking-wider text-[#64748B]">Student Request Message</div>
                <p className="text-sm text-[#0F172A] whitespace-pre-line leading-relaxed wrap-anywhere">{selected.message}</p>
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 pt-4 border-t border-[#E2E8F0]">
              <div className="flex items-center gap-1.5 text-xs text-[#64748B]">
                <Lock className="w-3.5 h-3.5" />
                <span>Accept this request to unlock direct contact details and 1:1 chat.</span>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => onOpenAction?.(selected, 'DECLINE')}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl border border-red-500/40 text-red-600 hover:bg-red-500/10 text-xs font-semibold cursor-pointer"
                >
                  <XCircle className="w-3.5 h-3.5" />
                  <span>Decline</span>
                </button>
                <button
                  type="button"
                  onClick={() => onOpenAction?.(selected, 'ACCEPT')}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#0167F6] hover:bg-[#0052C8] text-white text-xs font-semibold cursor-pointer"
                >
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  <span>Accept Request</span>
                </button>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Column 3: Mentee Profile Details */}
      <aside className="lg:col-span-3 min-w-0 lg:h-full lg:min-h-0 overflow-y-auto bg-white dark:bg-surface-container-lowest p-4 space-y-3.5">
        {!selected ? (
          <div className="text-xs text-[#64748B]">Select a mentee to inspect profile details.</div>
        ) : (
          <>
            {/* MENTEE PROFILE */}
            <div className="space-y-1 pb-3 border-b border-[#F1F5F9] dark:border-outline-variant">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[11px] font-bold uppercase tracking-wider text-[#64748B]">MENTEE PROFILE</span>
                {student.publicProfile && student.username ? (
                  <a
                    href={`/u/${encodeURIComponent(student.username)}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 text-xs font-bold text-[#0167F6] hover:underline shrink-0"
                  >
                    <span>View Profile</span>
                    <ExternalLink className="w-3 h-3" />
                  </a>
                ) : null}
              </div>
              <div className="text-base font-bold text-[#0F172A] dark:text-heading">{student.name}</div>
              {student.educationSummary ? (
                <div className="text-xs text-[#64748B]">{student.educationSummary}</div>
              ) : null}
            </div>

            {/* CONTACT */}
            <div className="space-y-2 pb-3 border-b border-[#F1F5F9] dark:border-outline-variant">
              <div className="text-[11px] font-bold uppercase tracking-wider text-[#64748B]">CONTACT</div>
              {selected.status === 'PENDING' ? (
                <p className="text-xs text-[#64748B]">Contact details unlock after accepting.</p>
              ) : (
                <div className="space-y-2 text-xs text-[#0F172A] dark:text-on-surface">
                  <div className="flex items-center justify-between gap-2 min-w-0">
                    <div className="flex items-center gap-2 min-w-0">
                      <Mail className="w-3.5 h-3.5 text-[#64748B] shrink-0" />
                      <span className="truncate font-mono text-[12px]">{student.email || '—'}</span>
                    </div>
                    {student.email ? (
                      <button
                        type="button"
                        onClick={() => handleCopyEmail(selected.id, student.email)}
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-[#E2E8F0] dark:border-outline-variant bg-white dark:bg-background hover:bg-[#F8FAFC] text-[11px] font-semibold text-[#0F172A] dark:text-on-surface cursor-pointer shrink-0"
                      >
                        {copiedId === selected.id ? (
                          <>
                            <Check className="w-3 h-3 text-[#0167F6]" />
                            <span>Copied</span>
                          </>
                        ) : (
                          <>
                            <Copy className="w-3 h-3 text-[#64748B]" />
                            <span>Copy</span>
                          </>
                        )}
                      </button>
                    ) : null}
                  </div>

                  {student.phone ? (
                    <div className="flex items-center gap-2">
                      <Phone className="w-3.5 h-3.5 text-[#64748B] shrink-0" />
                      <span className="font-mono text-[12px]">{student.phone}</span>
                    </div>
                  ) : null}
                </div>
              )}
            </div>

            {/* CAREER GOALS */}
            {student.goalTitles?.length > 0 ? (
              <div className="space-y-2 pb-3 border-b border-[#F1F5F9] dark:border-outline-variant">
                <div className="text-[11px] font-bold uppercase tracking-wider text-[#64748B]">CAREER GOALS</div>
                <div className="flex flex-wrap gap-1.5">
                  {student.goalTitles.map((goal) => (
                    <span
                      key={goal}
                      className="px-3 py-1 rounded-full bg-[#E8EEFF] text-[#1D4ED8] text-xs font-semibold"
                    >
                      {goal}
                    </span>
                  ))}
                </div>
              </div>
            ) : null}

            {/* VERIFIED SKILLS */}
            {student.verifiedSkills?.length > 0 ? (
              <div className="space-y-2 pb-3 border-b border-[#F1F5F9] dark:border-outline-variant">
                <div className="text-[11px] font-bold uppercase tracking-wider text-[#64748B]">VERIFIED SKILLS</div>
                <div className="flex flex-wrap gap-1.5">
                  {student.verifiedSkills.slice(0, 6).map((sk) => (
                    <span
                      key={sk.name}
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-[#ECFDF5] text-[#047857] text-[11px] font-semibold"
                    >
                      <BadgeCheck className="w-3 h-3 shrink-0" />
                      <span>
                        {sk.name} · {sk.rating}/10
                      </span>
                    </span>
                  ))}
                </div>
              </div>
            ) : null}

            {/* REQUEST NOTE */}
            <div className={`space-y-1.5 min-w-0 ${selected.mentorResponseNote ? 'pb-3 border-b border-[#F1F5F9] dark:border-outline-variant' : ''}`}>
              <div className="flex items-center justify-between gap-2 text-[11px]">
                <span className="font-bold uppercase tracking-wider text-[#64748B]">REQUEST NOTE</span>
                <span className="text-[#64748B]">{formatShortDate(selected.createdAt)}</span>
              </div>
              <p className="text-xs text-[#334155] dark:text-slate-300 leading-relaxed whitespace-pre-line wrap-anywhere">
                {selected.message}
              </p>
            </div>

            {/* ACCEPTANCE / RESPONSE NOTE */}
            {selected.mentorResponseNote ? (
              <div className="space-y-1.5 min-w-0">
                <div className="text-[11px] font-bold uppercase tracking-wider text-[#64748B]">
                  {selected.status === 'COMPLETED' ? 'COMPLETION NOTE' : 'YOUR ACCEPTANCE NOTE'}
                </div>
                <p className="text-xs text-[#334155] dark:text-slate-300 leading-relaxed whitespace-pre-line wrap-anywhere">
                  &ldquo;{selected.mentorResponseNote}&rdquo;
                </p>
              </div>
            ) : null}
          </>
        )}
      </aside>
    </section>
  );
}
