import {
  Award,
  BadgeCheck,
  CheckCircle2,
  ExternalLink,
  Globe,
  GraduationCap,
  MapPin,
  Sparkles,
  UserPlus,
  X
} from 'lucide-react';

export default function MentorProfileModal({ mentor, onClose, onRequestMentor }) {
  if (!mentor) return null;

  const isAccepted = mentor.myRequestStatus === 'ACCEPTED';
  const isPending = mentor.myRequestStatus === 'PENDING';
  const formatSubtitle =
    mentor.sessionFormat === '1:1 Online' ? '1:1 Video Sessions' : mentor.sessionFormat || '';
  const hasSkills = Array.isArray(mentor.skills) && mentor.skills.length > 0;
  const hasLinks = Boolean(mentor.linkedinUrl || mentor.portfolioUrl);

  return (
    <div
      className="fixed inset-0 z-50 bg-black/45 backdrop-blur-xs flex items-center justify-center p-4"
      onClick={onClose}
    >
      <div
        className="w-full max-w-2xl max-h-[90vh] overflow-y-auto rounded-2xl bg-white border border-[#E2E8F0] shadow-2xl p-6 sm:p-7 space-y-5 text-[#0F172A]"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Top Header */}
        <div className="flex items-start justify-between gap-4">
          <div className="flex items-center gap-3.5 min-w-0">
            <div className="w-14 h-14 rounded-full bg-[#E8EEFF] text-[#0167F6] font-bold text-lg flex items-center justify-center shrink-0 overflow-hidden border border-[#C7D8FF]">
              {mentor.avatarUrl ? (
                <img src={mentor.avatarUrl} alt={mentor.name} className="w-full h-full object-cover" />
              ) : (
                (mentor.name || 'M').charAt(0).toUpperCase()
              )}
            </div>
            <div className="min-w-0 space-y-0.5">
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="text-lg sm:text-xl font-bold text-[#0F172A]">{mentor.name}</h2>
                <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-[#EFF6FF] border border-[#BFDBFE] text-[#1D4ED8]">
                  <BadgeCheck className="w-3.5 h-3.5 text-[#0167F6]" />
                  <span>Verified Mentor</span>
                </span>
              </div>
              <div className="text-sm font-medium text-[#475569]">
                {mentor.profession}
                {mentor.organization ? ` · ${mentor.organization}` : ''}
              </div>
              {mentor.location ? (
                <div className="inline-flex items-center gap-1 text-xs text-[#64748B]">
                  <MapPin className="w-3 h-3 shrink-0" />
                  <span>{mentor.location}</span>
                </div>
              ) : null}
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-[#64748B] hover:bg-[#F1F5F9] cursor-pointer shrink-0 transition-colors"
            aria-label="Close mentor profile"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* 3-Column Overview Strip */}
        <div className="border-y border-[#E2E8F0] py-4 grid grid-cols-3 gap-4">
          <div>
            <div className="text-[10px] font-bold uppercase tracking-wider text-[#64748B]">EXPERIENCE</div>
            <div className="text-sm font-bold text-[#0F172A] mt-0.5">{mentor.experienceYears} years</div>
          </div>
          <div>
            <div className="text-[10px] font-bold uppercase tracking-wider text-[#64748B]">MENTEE SLOTS</div>
            <div className="text-sm font-bold text-[#0167F6] mt-0.5">
              {mentor.availableSlots} / {mentor.maxMentees} open
            </div>
          </div>
          <div>
            <div className="text-[10px] font-bold uppercase tracking-wider text-[#64748B]">FORMAT</div>
            <div className="text-sm font-bold text-[#0F172A] mt-0.5">{mentor.sessionFormat}</div>
          </div>
        </div>

        {/* Mentorship Topics & Approach */}
        <section className="space-y-3">
          <div className="flex items-center gap-2 text-[11px] font-bold uppercase tracking-wider text-[#334155]">
            <Sparkles className="w-3.5 h-3.5 text-[#0167F6]" />
            <span>Mentorship Topics &amp; Approach</span>
          </div>

          {(mentor.mentorshipBio || mentor.headline) ? (
            <p className="text-sm text-[#334155] leading-relaxed whitespace-pre-line">
              {mentor.mentorshipBio || mentor.headline}
            </p>
          ) : null}

          {mentor.mentorshipTopics?.length > 0 ? (
            <div className="flex flex-wrap gap-2">
              {mentor.mentorshipTopics.map((t) => (
                <span
                  key={t}
                  className="px-3 py-1 rounded-lg bg-[#F8FAFC] border border-[#E2E8F0] text-xs font-semibold text-[#0F172A]"
                >
                  {t}
                </span>
              ))}
            </div>
          ) : null}

          {mentor.targetAudience?.length > 0 ? (
            <div className="text-xs text-[#475569]">
              <strong className="font-semibold text-[#0F172A]">Best suited for:</strong>{' '}
              {mentor.targetAudience.join(' · ')}
            </div>
          ) : null}
        </section>

        {/* Education & Languages Two-Card Row */}
        {(mentor.education?.length > 0 || mentor.languages?.length > 0) ? (
          <section className="grid sm:grid-cols-2 gap-3.5">
            {mentor.education?.length > 0 ? (
              <div className="rounded-xl bg-[#F8FAFC] border border-[#E2E8F0] p-4 flex items-start gap-3">
                <GraduationCap className="w-4 h-4 text-[#0167F6] shrink-0 mt-0.5" />
                <div className="min-w-0 flex-1 space-y-2">
                  <div className="text-[10px] font-bold uppercase tracking-wider text-[#64748B]">EDUCATION</div>
                  {mentor.education.map((edu, idx) => (
                    <div key={idx} className="space-y-0.5">
                      <div className="text-xs font-bold text-[#0F172A]">
                        {edu.degree}
                        {edu.fieldOfStudy ? ` — ${edu.fieldOfStudy}` : ''}
                      </div>
                      <div className="text-xs text-[#475569]">
                        {edu.institution}
                        {(edu.startYear || edu.endYear)
                          ? ` (${[edu.startYear, edu.endYear].filter(Boolean).join(' – ')})`
                          : ''}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            ) : null}

            {mentor.languages?.length > 0 ? (
              <div className="rounded-xl bg-[#F8FAFC] border border-[#E2E8F0] p-4 flex items-start gap-3">
                <Globe className="w-4 h-4 text-[#475569] shrink-0 mt-0.5" />
                <div className="min-w-0 flex-1 space-y-0.5">
                  <div className="text-[10px] font-bold uppercase tracking-wider text-[#64748B]">LANGUAGES</div>
                  <div className="text-xs font-bold text-[#0F172A]">{mentor.languages.join(', ')}</div>
                  {formatSubtitle ? <div className="text-xs text-[#475569]">{formatSubtitle}</div> : null}
                </div>
              </div>
            ) : null}
          </section>
        ) : null}

        {/* Certifications */}
        {mentor.certifications?.length > 0 ? (
          <section className="space-y-2.5">
            <div className="flex items-center gap-2 text-[11px] font-bold uppercase tracking-wider text-[#334155]">
              <Award className="w-3.5 h-3.5 text-[#0167F6]" />
              <span>Certifications</span>
            </div>
            <div className="space-y-2">
              {mentor.certifications.map((cert, idx) => (
                <div
                  key={idx}
                  className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-[#F8FAFC] border border-[#E2E8F0] px-4 py-3 text-xs"
                >
                  <div>
                    <div className="font-bold text-[#0F172A]">{cert.title}</div>
                    <div className="text-[#475569]">
                      {cert.issuer}
                      {cert.year ? ` · ${cert.year}` : ''}
                      {cert.credentialId ? ` · ID: ${cert.credentialId}` : ''}
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    {cert.credentialUrl ? (
                      <a
                        href={cert.credentialUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[#EFF6FF] border border-[#BFDBFE] text-[#1D4ED8] font-semibold hover:underline"
                      >
                        <span>Credential</span>
                        <ExternalLink className="w-3 h-3" />
                      </a>
                    ) : null}
                    {cert.attachmentUrl ? (
                      <a
                        href={cert.attachmentUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[#EFF6FF] border border-[#BFDBFE] text-[#1D4ED8] font-semibold hover:underline"
                      >
                        <span>Certificate File</span>
                        <ExternalLink className="w-3 h-3" />
                      </a>
                    ) : null}
                  </div>
                </div>
              ))}
            </div>
          </section>
        ) : null}

        {/* Skills & External Links */}
        {(hasSkills || hasLinks) ? (
          <section className="flex flex-wrap items-center justify-between gap-3 border-t border-[#E2E8F0] pt-4 text-xs">
            {hasSkills ? (
              <div className="flex flex-wrap gap-1.5">
                {mentor.skills.map((s) => (
                  <span key={s} className="px-2.5 py-1 rounded-lg bg-[#F1F5F9] text-[#334155] font-semibold">
                    {s}
                  </span>
                ))}
              </div>
            ) : <div />}

            {hasLinks ? (
              <div className="flex items-center gap-2">
                {mentor.linkedinUrl ? (
                  <a
                    href={mentor.linkedinUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl border border-[#CBD5E1] font-semibold text-[#0F172A] hover:bg-[#F8FAFC]"
                  >
                    <span>LinkedIn</span>
                    <ExternalLink className="w-3.5 h-3.5" />
                  </a>
                ) : null}
                {mentor.portfolioUrl ? (
                  <a
                    href={mentor.portfolioUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl border border-[#CBD5E1] font-semibold text-[#0F172A] hover:bg-[#F8FAFC]"
                  >
                    <span>Portfolio</span>
                    <ExternalLink className="w-3.5 h-3.5" />
                  </a>
                ) : null}
              </div>
            ) : null}
          </section>
        ) : null}

        {/* Bottom CTA */}
        <div className="flex flex-wrap items-center justify-end gap-2.5 pt-1">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded-xl border border-[#CBD5E1] bg-white text-xs font-semibold text-[#0F172A] hover:bg-[#F8FAFC] cursor-pointer transition-colors"
          >
            Close
          </button>

          {isAccepted ? (
            <span className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#EFF6FF] border border-[#BFDBFE] text-[#1D4ED8] text-xs font-bold">
              <CheckCircle2 className="w-4 h-4" />
              <span>Your Active Mentor</span>
            </span>
          ) : isPending ? (
            <span className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#FEF3C7] border border-[#FDE68A] text-[#92400E] text-xs font-bold">
              <span>Request Pending Approval</span>
            </span>
          ) : (
            <button
              type="button"
              disabled={!mentor.acceptingRequests}
              onClick={() => onRequestMentor(mentor)}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-[#0167F6] hover:bg-[#0052C8] text-white text-xs font-bold disabled:opacity-50 cursor-pointer transition-colors"
            >
              <UserPlus className="w-4 h-4" />
              <span>{mentor.acceptingRequests ? 'Make My Mentor / Request' : 'Slots Full Right Now'}</span>
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
