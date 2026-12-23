import { useState } from 'react';
import {
  BadgeCheck,
  Check,
  Copy,
  ExternalLink,
  Lock,
  LockOpen,
  Mail,
  Phone,
  Send,
  Users,
  Video,
  X
} from 'lucide-react';

const STATUS_META = {
  ACCEPTED: {
    pill: 'bg-[#EFF6FF] border border-[#BFDBFE] text-[#1D4ED8]',
    dot: 'bg-[#0167F6]'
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
    pill: 'bg-[#E8EEFF] border border-[#BFDBFE] text-[#0B3FA8]',
    dot: 'bg-[#0167F6]'
  },
  WITHDRAWN: {
    pill: 'bg-[#F1F5F9] border border-[#E2E8F0] text-[#475569]',
    dot: 'bg-[#64748B]'
  }
};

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
  totalCount,
  requestFilter,
  onResetFilter,
  onBrowseMentors,
  onWithdraw,
  onNotify
}) {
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

  if (totalCount === 0) {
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

  if (requests.length === 0) {
    return (
      <section className="rounded-2xl bg-white border border-[#E2E8F0] p-12 text-center space-y-3 shadow-2xs">
        <Users className="w-8 h-8 text-[#94A3B8] mx-auto" />
        <div className="text-base font-bold text-[#0F172A]">
          No {requestFilter === 'ACCEPTED' ? 'accepted' : 'pending'} mentorship requests
        </div>
        <p className="text-xs text-[#64748B]">Switch back to view all of your mentorship activity.</p>
        <button
          type="button"
          onClick={onResetFilter}
          className="px-4 py-2 rounded-xl border border-[#CBD5E1] bg-white hover:bg-[#F8FAFC] text-[#0F172A] text-xs font-bold cursor-pointer transition-colors"
        >
          Show All Requests
        </button>
      </section>
    );
  }

  return (
    <section className="space-y-4">
      {requests.map((reqRow) => {
        const mentor = reqRow.mentor || {};
        const meta = STATUS_META[reqRow.status] || STATUS_META.PENDING;
        const sentLabel = formatRelativeSent(reqRow.createdAt);
        const dateSuffix =
          reqRow.status === 'ACCEPTED' && reqRow.respondedAt
            ? `Accepted ${formatCalendarDate(reqRow.respondedAt)}`
            : reqRow.status === 'PENDING' && reqRow.createdAt
              ? `Requested ${formatCalendarDate(reqRow.createdAt)}`
              : reqRow.respondedAt
                ? `Updated ${formatCalendarDate(reqRow.respondedAt)}`
                : '';
        const firstName = (mentor.name || 'this mentor').split(' ')[0];

        return (
          <article
            key={reqRow.id}
            className="rounded-2xl bg-white border border-[#E2E8F0] p-5 sm:p-6 space-y-4 shadow-2xs"
          >
            {/* Top Mentor Row */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="flex items-center gap-3.5 min-w-0">
                <div className="w-11 h-11 rounded-full bg-[#E8EEFF] text-[#0167F6] font-bold flex items-center justify-center shrink-0 overflow-hidden border border-[#C7D8FF]">
                  {mentor.avatarUrl ? (
                    <img src={mentor.avatarUrl} alt={mentor.name} className="w-full h-full object-cover" />
                  ) : (
                    (mentor.name || 'M').charAt(0).toUpperCase()
                  )}
                </div>

                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <h3 className="text-sm sm:text-base font-bold text-[#0F172A] truncate">{mentor.name}</h3>
                    <BadgeCheck className="w-4 h-4 text-[#0167F6] shrink-0" aria-label="Verified mentor" />
                    <span
                      className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-bold tracking-wide uppercase ${meta.pill}`}
                    >
                      <span className={`w-1.5 h-1.5 rounded-full ${meta.dot}`} />
                      <span>{reqRow.status}</span>
                    </span>
                  </div>

                  <div className="text-xs text-[#475569] mt-0.5 flex flex-wrap items-center gap-x-1.5 gap-y-0.5">
                    <span>
                      {mentor.profession}
                      {mentor.organization ? ` · ${mentor.organization}` : ''}
                    </span>
                    <span>
                      · Topic: <strong className="font-semibold text-[#0F172A]">{reqRow.topic}</strong>
                    </span>
                    {dateSuffix ? <span>· {dateSuffix}</span> : null}
                  </div>
                </div>
              </div>

              {reqRow.status === 'ACCEPTED' ? (
                <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#F8FAFC] border border-[#E2E8F0] text-xs font-semibold text-[#334155] shrink-0 self-start sm:self-center">
                  <Video className="w-3.5 h-3.5 text-[#64748B]" />
                  <span>{mentor.sessionFormat || '1:1 Online'}</span>
                </span>
              ) : reqRow.status === 'PENDING' ? (
                <button
                  type="button"
                  onClick={() => onWithdraw(reqRow.id)}
                  className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl border border-[#E2E8F0] bg-white text-xs font-semibold text-[#334155] hover:bg-[#F8FAFC] hover:border-[#CBD5E1] cursor-pointer shrink-0 self-start sm:self-center transition-colors"
                >
                  <X className="w-3.5 h-3.5" />
                  <span>Withdraw request</span>
                </button>
              ) : null}
            </div>

            {/* Bottom 2-Column Request & Response/Contact Grid */}
            <div className="grid md:grid-cols-12 gap-4 items-stretch">
              <div className="md:col-span-5 rounded-xl bg-[#F8FAFC] border border-[#E2E8F0] p-4 flex flex-col gap-2">
                <div className="flex items-center justify-between gap-2 text-[11px]">
                  <span className="font-bold uppercase tracking-wider text-[#64748B]">YOUR REQUEST</span>
                  {sentLabel ? <span className="text-[#64748B] font-medium">Sent {sentLabel}</span> : null}
                </div>
                <p className="text-xs sm:text-[13px] text-[#334155] leading-relaxed whitespace-pre-line">
                  {reqRow.message}
                </p>
              </div>

              <div className="md:col-span-7">
                {reqRow.status === 'ACCEPTED' ? (
                  <div className="h-full rounded-xl bg-[#EFF6FF] border border-[#BFDBFE] p-4 flex flex-col justify-between gap-3">
                    <div className="space-y-1.5">
                      <div className="flex items-center gap-1.5 text-xs font-bold text-[#1D4ED8]">
                        <LockOpen className="w-3.5 h-3.5 shrink-0" />
                        <span>Direct Mentor Contact Unlocked</span>
                      </div>
                      {reqRow.mentorResponseNote ? (
                        <p className="text-xs sm:text-[13px] text-[#334155] leading-relaxed">
                          &ldquo;{reqRow.mentorResponseNote}&rdquo;
                        </p>
                      ) : null}
                    </div>

                    <div className="pt-3 border-t border-[#DBEAFE] flex flex-wrap items-center justify-between gap-3">
                      <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 min-w-0">
                        {mentor.email ? (
                          <span className="inline-flex items-center gap-1.5 text-xs font-medium text-[#0F172A] min-w-0">
                            <Mail className="w-3.5 h-3.5 text-[#64748B] shrink-0" />
                            <span className="truncate">{mentor.email}</span>
                          </span>
                        ) : null}
                        {mentor.phone ? (
                          <span className="inline-flex items-center gap-1.5 text-xs font-medium text-[#0F172A]">
                            <Phone className="w-3.5 h-3.5 text-[#64748B] shrink-0" />
                            <span>{mentor.phone}</span>
                          </span>
                        ) : null}
                        {mentor.linkedinUrl ? (
                          <a
                            href={mentor.linkedinUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1 text-xs font-semibold text-[#1D4ED8] hover:underline"
                          >
                            <ExternalLink className="w-3 h-3" />
                            <span>LinkedIn</span>
                          </a>
                        ) : null}
                      </div>

                      {mentor.email ? (
                        <div className="flex items-center gap-2 shrink-0">
                          <button
                            type="button"
                            onClick={() => handleCopyEmail(reqRow.id, mentor.email)}
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white border border-[#CBD5E1] text-xs font-semibold text-[#0F172A] hover:bg-[#F8FAFC] cursor-pointer transition-colors"
                          >
                            {copiedId === reqRow.id ? (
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
                            href={`mailto:${mentor.email}`}
                            className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-[#0167F6] hover:bg-[#0052C8] text-white text-xs font-bold transition-colors"
                          >
                            <Send className="w-3.5 h-3.5" />
                            <span>Email mentor</span>
                          </a>
                        </div>
                      ) : null}
                    </div>
                  </div>
                ) : reqRow.status === 'PENDING' ? (
                  <div className="h-full rounded-xl bg-[#F8FAFC] border border-[#E2E8F0] p-4 flex items-center gap-3">
                    <Lock className="w-4 h-4 text-[#64748B] shrink-0" />
                    <div>
                      <div className="text-xs sm:text-[13px] font-bold text-[#0F172A]">Awaiting mentor response</div>
                      <p className="text-xs text-[#64748B] mt-0.5">
                        Direct contact details unlock automatically as soon as {firstName} accepts your request.
                      </p>
                    </div>
                  </div>
                ) : reqRow.status === 'DECLINED' ? (
                  <div className="h-full rounded-xl bg-[#FEF2F2] border border-[#FECACA] p-4 flex flex-col justify-center gap-1 text-xs text-[#991B1B]">
                    <div className="font-bold">Request Declined</div>
                    <p>{reqRow.mentorResponseNote || 'This mentorship request was declined by the mentor.'}</p>
                  </div>
                ) : reqRow.status === 'COMPLETED' ? (
                  <div className="h-full rounded-xl bg-[#EFF6FF] border border-[#BFDBFE] p-4 flex flex-col justify-center gap-1 text-xs text-[#0B3FA8]">
                    <div className="font-bold">Mentorship Completed</div>
                    {reqRow.mentorResponseNote ? <p>{reqRow.mentorResponseNote}</p> : null}
                  </div>
                ) : (
                  <div className="h-full rounded-xl bg-[#F8FAFC] border border-[#E2E8F0] p-4 flex items-center text-xs text-[#475569]">
                    You withdrew this mentorship request.
                  </div>
                )}
              </div>
            </div>
          </article>
        );
      })}
    </section>
  );
}
