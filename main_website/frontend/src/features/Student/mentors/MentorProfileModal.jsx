import React from 'react';
import {
  Award,
  BadgeCheck,
  Briefcase,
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

  return (
    <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4" onClick={onClose}>
      <div
        className="w-full max-w-3xl max-h-[90vh] overflow-y-auto rounded-3xl bg-white border border-[#E1E5F2] shadow-2xl p-6 sm:p-8 space-y-6 text-[#0F172A]"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Top Header */}
        <div className="flex items-start justify-between gap-4">
          <div className="flex items-start gap-4 min-w-0">
            <div className="w-16 h-16 rounded-2xl bg-[#E8EEFF] text-[#0167F6] font-bold text-xl flex items-center justify-center shrink-0 overflow-hidden border border-[#C7D8FF]">
              {mentor.avatarUrl ? (
                <img src={mentor.avatarUrl} alt={mentor.name} className="w-full h-full object-cover" />
              ) : (
                (mentor.name || 'M').charAt(0).toUpperCase()
              )}
            </div>
            <div className="min-w-0 space-y-1">
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="text-xl sm:text-2xl font-bold text-[#0F172A]">{mentor.name}</h2>
                <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-[#E8EEFF] text-[#0B3FA8]">
                  <BadgeCheck className="w-3.5 h-3.5 text-[#0167F6]" />
                  Verified Mentor
                </span>
              </div>
              <div className="text-sm font-semibold text-[#334155]">
                {mentor.profession}
                {mentor.organization ? ` at ${mentor.organization}` : ''}
              </div>
              {mentor.headline ? <p className="text-xs text-[#64748B]">{mentor.headline}</p> : null}
              <div className="flex flex-wrap items-center gap-3 text-xs text-[#475569] pt-1">
                <span className="inline-flex items-center gap-1">
                  <Briefcase className="w-3.5 h-3.5 text-[#0167F6]" />
                  {mentor.experienceYears} years experience
                </span>
                {mentor.location ? (
                  <span className="inline-flex items-center gap-1">
                    <MapPin className="w-3.5 h-3.5 text-[#64748B]" />
                    {mentor.location}
                  </span>
                ) : null}
                <span>
                  {mentor.availableSlots} / {mentor.maxMentees} mentee slots open · {mentor.sessionFormat}
                </span>
              </div>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-xl text-[#64748B] hover:bg-[#F1F5F9] cursor-pointer shrink-0"
            aria-label="Close mentor profile"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Mentorship Approach */}
        <section className="rounded-2xl bg-[#F8FAFC] border border-[#E2E8F0] p-4 sm:p-5 space-y-3">
          <div className="flex items-center gap-2 font-bold text-sm text-[#0F172A]">
            <Sparkles className="w-4 h-4 text-[#0167F6]" />
            <span>Mentorship Topics & Approach</span>
          </div>
          {mentor.mentorshipBio ? (
            <p className="text-sm text-[#334155] leading-relaxed whitespace-pre-line">{mentor.mentorshipBio}</p>
          ) : null}
          {mentor.mentorshipTopics?.length > 0 ? (
            <div className="flex flex-wrap gap-2">
              {mentor.mentorshipTopics.map((t) => (
                <span
                  key={t}
                  className="px-3 py-1 rounded-full bg-[#E8EEFF] text-[#0B3FA8] text-xs font-semibold"
                >
                  {t}
                </span>
              ))}
            </div>
          ) : null}
          {mentor.targetAudience?.length > 0 ? (
            <div className="text-xs text-[#475569]">
              <strong>Best suited for:</strong> {mentor.targetAudience.join(' · ')}
            </div>
          ) : null}
        </section>

        {/* Education */}
        {mentor.education?.length > 0 ? (
          <section className="space-y-3">
            <div className="flex items-center gap-2 font-bold text-sm text-[#0F172A]">
              <GraduationCap className="w-4 h-4 text-[#0167F6]" />
              <span>Education</span>
            </div>
            <div className="grid sm:grid-cols-2 gap-3">
              {mentor.education.map((edu, idx) => (
                <div key={idx} className="rounded-xl border border-[#E2E8F0] p-3.5 text-xs space-y-1">
                  <div className="font-bold text-sm text-[#0F172A]">
                    {edu.degree}
                    {edu.fieldOfStudy ? ` — ${edu.fieldOfStudy}` : ''}
                  </div>
                  <div className="text-[#475569]">{edu.institution}</div>
                  {(edu.startYear || edu.endYear) ? (
                    <div className="text-[#64748B]">
                      {[edu.startYear, edu.endYear].filter(Boolean).join(' – ')}
                    </div>
                  ) : null}
                </div>
              ))}
            </div>
          </section>
        ) : null}

        {/* Certifications */}
        {mentor.certifications?.length > 0 ? (
          <section className="space-y-3">
            <div className="flex items-center gap-2 font-bold text-sm text-[#0F172A]">
              <Award className="w-4 h-4 text-[#0167F6]" />
              <span>Certifications</span>
            </div>
            <div className="space-y-2">
              {mentor.certifications.map((cert, idx) => (
                <div
                  key={idx}
                  className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#E2E8F0] px-4 py-3 text-xs"
                >
                  <div>
                    <div className="font-bold text-sm text-[#0F172A]">{cert.title}</div>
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
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[#E8EEFF] text-[#0167F6] font-semibold hover:underline"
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
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[#E8EEFF] text-[#0167F6] font-semibold hover:underline"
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

        {/* Skills, Languages & Links */}
        <section className="flex flex-wrap items-center justify-between gap-4 border-t border-[#E2E8F0] pt-4 text-xs">
          <div className="space-y-2">
            {mentor.skills?.length > 0 ? (
              <div className="flex flex-wrap gap-1.5">
                {mentor.skills.map((s) => (
                  <span key={s} className="px-2.5 py-1 rounded-lg bg-[#F1F5F9] text-[#334155] font-semibold">
                    {s}
                  </span>
                ))}
              </div>
            ) : null}
            {mentor.languages?.length > 0 ? (
              <div className="text-[#64748B]">
                <Globe className="w-3.5 h-3.5 inline mr-1" />
                Speaks: <strong>{mentor.languages.join(', ')}</strong>
              </div>
            ) : null}
          </div>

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
        </section>

        {/* Bottom CTA */}
        <div className="flex flex-wrap items-center justify-end gap-3 border-t border-[#E2E8F0] pt-4">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2.5 rounded-xl border border-[#CBD5E1] text-xs font-semibold text-[#334155] cursor-pointer"
          >
            Close
          </button>

          {isAccepted ? (
            <span className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-[#DBEAFE] text-[#1D4ED8] text-xs font-bold">
              <CheckCircle2 className="w-4 h-4" />
              <span>Your Active Mentor</span>
            </span>
          ) : isPending ? (
            <span className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-[#FEF3C7] text-[#92400E] text-xs font-bold">
              <span>Request Pending Approval</span>
            </span>
          ) : (
            <button
              type="button"
              disabled={!mentor.acceptingRequests}
              onClick={() => onRequestMentor(mentor)}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#0167F6] hover:bg-[#0052C8] text-white text-xs font-bold disabled:opacity-50 cursor-pointer transition-colors"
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
