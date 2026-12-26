import { useState } from 'react';
import {
  BadgeCheck,
  Check,
  Copy,
  ExternalLink,
  Lock,
  LockOpen,
  Mail,
  MessageSquare,
  Phone,
  Send,
  Users,
  Video,
  X
} from 'lucide-react';
import MentorshipChatSurface from '../../Mentor/components/MentorshipChatSurface';

const STATUS_META = {
  ACCEPTED: {
    pill: 'bg-[#ECFDF5] border border-[#A7F3D0] text-[#047857]',
    dot: 'bg-[#059669]'
  },
  PENDING: {
    pill: 'bg-[#FEF3C7] border border-[#FDE68A] text-[#92400E]',
    dot: 'bg-[#D97706]'
  },
  DECLINED: {
    pill: 'bg-[#FEF2F2] border border-[#FECACA] text-[#991B1B]',
    dot: 'bg-[#DC2626]'
  },
  COMPLETED: {
    pill: 'bg-[#EFF6FF] border border-[#BFDBFE] text-[#1D4ED8]',
    dot: 'bg-[#0167F6]'
  },
  WITHDRAWN: {
    pill: 'bg-[#F1F5F9] border border-[#E2E8F0] text-[#475569]',
    dot: 'bg-[#64748B]'
  }
};

function initialsOf(name) {
  const parts = String(name || '')
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  if (parts.length >= 2) return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return 'M';
}

function formatCalendarDate(value) {
  if (!value) return '';
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return '';
  return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
}

function formatRelativeSent(value) {
  if (!value) return '';
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return '';
  const now = new Date();
  const startOfSent = new Date(d.getFullYear(), d.getMonth(), d.getDate());
  const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const diffDays = Math.round((startOfToday - startOfSent) / 86400000);
  if (diffDays <= 0) return 'today';
  if (diffDays === 1) return 'yesterday';
  return d.getFullYear() === now.getFullYear()
    ? d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' })
    : d.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
}

export default function MentorshipRequestsSection({
  requests,
  allCount,
  acceptedCount,
  pendingCount,
  requestFilter,
  onChangeFilter,
  onResetFilter,
  onBrowseMentors,
  onWithdraw,
  onNotify,
  token,
  currentUserId,
  onMessagesRead
}) {
  const [selectedId, setSelectedId] = useState(null);
  const [copiedId, setCopiedId] = useState(null);

  const handleCopyEmail = async (reqId, email) => {
    if (!email) return;
    try {
      await navigator.clipboard.writeText(email);
      setCopiedId(reqId);
      setTimeout(() => {
        setCopiedId((prev) => (prev === reqId ? null : prev));
      }, 2000);
    } catch {
      onNotify?.(`Mentor email: ${email}`, 'info');
    }
  };

  if (allCount === 0) {
    return (
      <section className="rounded-2xl bg-white border border-[#E2E8F0] p-12 text-center space-y-3 shadow-2xs">
        <Users className="w-8 h-8 text-[#94A3B8] mx-auto" />
        <div className="text-base font-bold text-[#0F172A]">You haven&apos;t requested any mentors yet</div>
        <p className="text-xs text-[#64748B]">
          Explore verified mentors and send a mentorship request to connect with experienced professionals.
        </p>
        <button
          type="button"
          onClick={onBrowseMentors}
          className="px-4 py-2 rounded-xl bg-[#0167F6] hover:bg-[#0052C8] text-white text-xs font-bold cursor-pointer transition-colors"
        >
          Browse Mentors
        </button>
      </section>
    );
  }

  const selected =
    requests.find((r) => r.id === selectedId) ||
    requests.find((r) => r.status === 'ACCEPTED') ||
    requests[0] ||
    null;

  const selectedMentor = selected?.mentor || {};
  const selectedFirstName = (selectedMentor.name || 'this mentor').split(' ')[0];
  const selectedSentLabel = selected ? formatRelativeSent(selected.createdAt) : '';
  const canOpenChat = selected && (selected.status === 'ACCEPTED' || selected.status === 'COMPLETED');

  return (
    <div className="grid lg:grid-cols-12 gap-5 items-start">
      {/* Left Sidebar: Filter Bar + Selectable Mentor Cards + Details */}
      <div className="lg:col-span-4 min-w-0 space-y-4">
        {/* Segmented Filter Control */}
        <div className="rounded-full bg-white border border-[#E2E8F0] p-1 grid grid-cols-3 gap-1 shadow-2xs">
          {[
            { key: 'ALL', label: `All (${allCount})` },
            { key: 'ACCEPTED', label: `Accepted (${acceptedCount})` },
            { key: 'PENDING', label: `Pending (${pendingCount})` }
          ].map((opt) => (
            <button
              key={opt.key}
              type="button"
              onClick={() => onChangeFilter(opt.key)}
              className={`px-2 py-1.5 rounded-full text-xs text-center truncate cursor-pointer transition-colors ${
                requestFilter === opt.key
                  ? 'bg-[#0167F6] text-white font-bold shadow-2xs'
                  : 'text-[#475569] hover:text-[#0F172A] font-medium'
              }`}
            >
              {opt.label}
            </button>
          ))}
        </div>

        {requests.length === 0 ? (
          <div className="rounded-2xl bg-white border border-[#E2E8F0] p-6 text-center space-y-2.5 shadow-2xs">
            <Users className="w-6 h-6 text-[#94A3B8] mx-auto" />
            <div className="text-sm font-bold text-[#0F172A]">
              No {requestFilter === 'ACCEPTED' ? 'accepted' : 'pending'} requests
            </div>
            <p className="text-xs text-[#64748B]">Switch back to see all of your mentorship requests.</p>
            <button
              type="button"
              onClick={onResetFilter}
              className="px-3.5 py-1.5 rounded-xl border border-[#CBD5E1] bg-white hover:bg-[#F8FAFC] text-xs font-bold text-[#0F172A] cursor-pointer"
            >
              Show All
            </button>
          </div>
        ) : (
          <>
            {/* Mentor Selector List */}
            <div className="space-y-2.5">
              {requests.map((reqRow) => {
                const mentor = reqRow.mentor || {};
                const meta = STATUS_META[reqRow.status] || STATUS_META.PENDING;
                const isSelected = selected?.id === reqRow.id;
                const isAccepted = reqRow.status === 'ACCEPTED';
                const dateSuffix =
                  isAccepted && reqRow.respondedAt
                    ? `Accepted ${formatCalendarDate(reqRow.respondedAt)}`
                    : reqRow.status === 'PENDING' && reqRow.createdAt
                      ? `Requested ${formatCalendarDate(reqRow.createdAt)}`
                      : reqRow.respondedAt
                        ? `Updated ${formatCalendarDate(reqRow.respondedAt)}`
                        : '';

                return (
                  <button
                    key={reqRow.id}
                    type="button"
                    onClick={() => setSelectedId(reqRow.id)}
                    className={`w-full text-left rounded-2xl bg-white p-4 space-y-3 cursor-pointer transition-all ${
                      isSelected
                        ? 'border-2 border-[#0167F6] shadow-xs'
                        : 'border border-[#E2E8F0] hover:border-[#CBD5E1] shadow-2xs'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2.5">
                      <div className="flex items-center gap-3 min-w-0">
                        <div className="relative shrink-0">
                          <div className="w-10 h-10 rounded-full bg-[#E8EEFF] text-[#0167F6] text-xs font-bold flex items-center justify-center overflow-hidden border border-[#C7D8FF]">
                            {mentor.avatarUrl ? (
                              <img src={mentor.avatarUrl} alt={mentor.name} className="w-full h-full object-cover" />
                            ) : (
                              initialsOf(mentor.name)
                            )}
                          </div>
                          {isAccepted ? (
                            <span className="absolute bottom-0 right-0 w-2.5 h-2.5 rounded-full bg-emerald-500 ring-2 ring-white" />
                          ) : null}
                        </div>

                        <div className="min-w-0">
                          <div className="flex items-center gap-1">
                            <h3 className="text-sm font-bold text-[#0F172A] truncate">{mentor.name}</h3>
                            <BadgeCheck className="w-3.5 h-3.5 text-[#0167F6] shrink-0" aria-label="Verified mentor" />
                          </div>
                          <p className="text-xs text-[#64748B] truncate mt-0.5">
                            {mentor.profession || 'Mentor'} · {reqRow.topic}
                          </p>
                        </div>
                      </div>

                      <div className="flex flex-col items-end gap-1 shrink-0">
                        <span
                          className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[10px] font-bold tracking-wide uppercase ${meta.pill}`}
                        >
                          <span className={`w-1.5 h-1.5 rounded-full ${meta.dot}`} />
                          <span>{reqRow.status}</span>
                        </span>
                        {reqRow.unreadCount > 0 && !isSelected ? (
                          <span className="px-2 py-0.5 rounded-full bg-[#0167F6] text-white text-[10px] font-bold">
                            {reqRow.unreadCount} new
                          </span>
                        ) : null}
                      </div>
                    </div>

                    <div className="flex items-center justify-between gap-2 pt-2 border-t border-[#F1F5F9] text-[11px]">
                      <span className="text-[#64748B] truncate">{dateSuffix}</span>
                      {isAccepted ? (
                        <span className="inline-flex items-center gap-1 font-bold text-[#0167F6] shrink-0">
                          <Video className="w-3.5 h-3.5" />
                          <span>{mentor.sessionFormat || '1:1 Online'}</span>
                        </span>
                      ) : reqRow.status === 'COMPLETED' ? (
                        <span className="inline-flex items-center gap-1 font-semibold text-[#1D4ED8] shrink-0">
                          <MessageSquare className="w-3 h-3" />
                          <span>History</span>
                        </span>
                      ) : null}
                    </div>
                  </button>
                );
              })}
            </div>

            {/* Selected Mentor Details: Direct Contact / Status Card */}
            {selected ? (
              selected.status === 'ACCEPTED' ? (
                <div className="rounded-2xl bg-[#EFF6FF] border border-[#BFDBFE] p-4 space-y-3 shadow-2xs min-w-0 overflow-hidden">
                  <div className="flex items-center gap-1.5 text-xs font-bold text-[#1D4ED8]">
                    <LockOpen className="w-3.5 h-3.5 shrink-0" />
                    <span>Direct Mentor Contact Unlocked</span>
                  </div>

                  {selected.mentorResponseNote ? (
                    <p className="text-xs text-[#334155] leading-relaxed wrap-anywhere">
                      &ldquo;{selected.mentorResponseNote}&rdquo;
                    </p>
                  ) : null}

                  {selectedMentor.email ? (
                    <div className="rounded-xl bg-white border border-[#CBD5E1] px-3 py-2 flex items-center gap-2 text-xs text-[#0F172A] font-mono min-w-0">
                      <Mail className="w-3.5 h-3.5 text-[#64748B] shrink-0" />
                      <span className="truncate">{selectedMentor.email}</span>
                    </div>
                  ) : null}

                  {selectedMentor.phone || selectedMentor.linkedinUrl ? (
                    <div className="flex flex-wrap items-center gap-3 text-xs text-[#334155]">
                      {selectedMentor.phone ? (
                        <span className="inline-flex items-center gap-1.5 font-medium">
                          <Phone className="w-3.5 h-3.5 text-[#64748B]" />
                          <span>{selectedMentor.phone}</span>
                        </span>
                      ) : null}
                      {selectedMentor.linkedinUrl ? (
                        <a
                          href={selectedMentor.linkedinUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 font-semibold text-[#1D4ED8] hover:underline"
                        >
                          <ExternalLink className="w-3 h-3" />
                          <span>LinkedIn</span>
                        </a>
                      ) : null}
                    </div>
                  ) : null}

                  {selectedMentor.email ? (
                    <div className="grid grid-cols-2 gap-2 pt-0.5">
                      <button
                        type="button"
                        onClick={() => handleCopyEmail(selected.id, selectedMentor.email)}
                        className="inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl bg-white border border-[#CBD5E1] text-xs font-semibold text-[#0F172A] hover:bg-[#F8FAFC] cursor-pointer transition-colors"
                      >
                        {copiedId === selected.id ? (
                          <>
                            <Check className="w-3.5 h-3.5 text-[#0167F6]" />
                            <span>Copied</span>
                          </>
                        ) : (
                          <>
                            <Copy className="w-3.5 h-3.5 text-[#64748B]" />
                            <span>Copy email</span>
                          </>
                        )}
                      </button>

                      <a
                        href={`mailto:${selectedMentor.email}`}
                        className="inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl bg-white border border-[#CBD5E1] text-xs font-semibold text-[#0F172A] hover:bg-[#F8FAFC] transition-colors"
                      >
                        <Send className="w-3.5 h-3.5 text-[#64748B]" />
                        <span>Email mentor</span>
                      </a>
                    </div>
                  ) : null}
                </div>
              ) : selected.status === 'PENDING' ? (
                <div className="rounded-2xl bg-white border border-[#E2E8F0] p-4 space-y-3 shadow-2xs">
                  <div className="flex items-start gap-2.5">
                    <Lock className="w-4 h-4 text-[#64748B] shrink-0 mt-0.5" />
                    <div>
                      <div className="text-xs font-bold text-[#0F172A]">Awaiting mentor response</div>
                      <p className="text-xs text-[#64748B] mt-0.5 leading-relaxed">
                        Direct contact and 1:1 chat unlock automatically once {selectedFirstName} accepts your request.
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => onWithdraw(selected.id)}
                    className="w-full inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] hover:bg-[#F1F5F9] text-xs font-semibold text-[#334155] cursor-pointer transition-colors"
                  >
                    <X className="w-3.5 h-3.5" />
                    <span>Withdraw request</span>
                  </button>
                </div>
              ) : selected.status === 'DECLINED' ? (
                <div className="rounded-2xl bg-[#FEF2F2] border border-[#FECACA] p-4 space-y-1 text-xs text-[#991B1B] min-w-0 overflow-hidden">
                  <div className="font-bold">Request Declined</div>
                  <p className="wrap-anywhere">{selected.mentorResponseNote || 'This mentorship request was declined by the mentor.'}</p>
                </div>
              ) : selected.status === 'COMPLETED' ? (
                <div className="rounded-2xl bg-[#EFF6FF] border border-[#BFDBFE] p-4 space-y-1 text-xs text-[#0B3FA8] min-w-0 overflow-hidden">
                  <div className="font-bold">Mentorship Completed</div>
                  {selected.mentorResponseNote ? <p className="wrap-anywhere">{selected.mentorResponseNote}</p> : null}
                </div>
              ) : (
                <div className="rounded-2xl bg-white border border-[#E2E8F0] p-4 text-xs text-[#475569]">
                  You withdrew this mentorship request.
                </div>
              )
            ) : null}

            {/* Selected Request Note Card */}
            {selected ? (
              <div className="rounded-2xl bg-white border border-[#E2E8F0] p-4 space-y-2 shadow-2xs min-w-0 overflow-hidden">
                <div className="flex items-center justify-between gap-2 text-[11px]">
                  <span className="font-bold uppercase tracking-wider text-[#64748B]">YOUR REQUEST</span>
                  {selectedSentLabel ? <span className="text-[#64748B] font-medium">Sent {selectedSentLabel}</span> : null}
                </div>
                <p className="text-xs text-[#334155] leading-relaxed whitespace-pre-line wrap-anywhere">{selected.message}</p>
              </div>
            ) : null}
          </>
        )}
      </div>

      {/* Right Main Column: Live 1:1 Chat Workspace */}
      <div className="lg:col-span-8 min-w-0">
        {canOpenChat ? (
          <MentorshipChatSurface
            key={selected.id}
            request={selected}
            token={token}
            currentUserId={currentUserId}
            theme="student"
            variant="inline"
            onMessagesRead={onMessagesRead}
            className="h-[520px] lg:h-[600px]"
          />
        ) : (
          <div className="h-[360px] lg:h-[520px] rounded-2xl bg-white border border-[#E2E8F0] shadow-2xs flex flex-col items-center justify-center p-8 text-center space-y-3">
            <div className="w-12 h-12 rounded-2xl bg-[#EFF6FF] border border-[#BFDBFE] text-[#0167F6] flex items-center justify-center">
              <Lock className="w-5 h-5" />
            </div>
            <div className="text-base font-bold text-[#0F172A]">
              {selected ? '1:1 Chat unlocks once accepted' : 'Select a mentor request'}
            </div>
            <p className="text-xs text-[#64748B] max-w-sm leading-relaxed">
              {selected?.status === 'PENDING'
                ? `Your live chat with ${selectedFirstName} will open here automatically as soon as they accept your request.`
                : selected
                  ? 'Select an accepted or completed mentor on the left to view your 1:1 mentorship conversation.'
                  : 'Choose a mentorship request filter above to inspect details or message an active mentor.'}
            </p>
          </div>
        )}
      </div>
    </div>
  );
}
