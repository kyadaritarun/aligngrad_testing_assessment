import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  Check,
  CheckCircle2,
  Copy,
  GraduationCap,
  Mail,
  MessageSquare,
  Phone,
  Target,
  UserCheck,
  X,
  XCircle
} from 'lucide-react';
import { apiFetch } from '../../../services/apiClient';
import ProfileBadges from '../../../components/ProfileBadges';
import {
  ProfileCertificatesSection,
  ProfileExperienceSection,
  ProfileProjectsSection,
  ProfileSkillsSection
} from '../../Student/profile/VerifiedProfileSections';
import { monthRange } from '../../Student/profile/profileRules';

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

function MentorRequestDrawerPanel({ request, statusMetaMap, onClose, onOpenAction, onOpenChat }) {
  const panelRef = useRef(null);
  const closeRef = useRef(onClose);
  const [copiedEmail, setCopiedEmail] = useState(false);

  const baseStudent = request.student || {};
  const needsPublicFallback =
    baseStudent.projects === undefined && Boolean(baseStudent.publicProfile && baseStudent.username);
  const [fallbackState, setFallbackState] = useState({ username: '', done: false, profile: null });

  useEffect(() => {
    closeRef.current = onClose;
  });

  useEffect(() => {
    const opener = document.activeElement;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    panelRef.current?.focus();

    const onKeyDown = (event) => {
      if (event.key === 'Escape') closeRef.current?.();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', onKeyDown);
      opener?.focus?.();
    };
  }, []);

  useEffect(() => {
    if (!needsPublicFallback) return undefined;
    let cancelled = false;
    (async () => {
      let profile = null;
      try {
        const res = await apiFetch(`/student/public/${encodeURIComponent(baseStudent.username)}`);
        if (res.ok) profile = await res.json().catch(() => null);
      } catch {
        profile = null;
      }
      if (!cancelled) {
        setFallbackState({ username: baseStudent.username, done: true, profile });
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [needsPublicFallback, baseStudent.username]);

  const fallbackProfile =
    needsPublicFallback && fallbackState.username === baseStudent.username ? fallbackState.profile : null;
  const loadingFallback =
    needsPublicFallback && !(fallbackState.username === baseStudent.username && fallbackState.done);

  const s = fallbackProfile
    ? {
        ...fallbackProfile,
        ...baseStudent,
        bio: baseStudent.bio || fallbackProfile.bio,
        badges: baseStudent.badges || fallbackProfile.badges,
        education: baseStudent.education || fallbackProfile.education,
        skills: Array.isArray(baseStudent.skills) ? baseStudent.skills : fallbackProfile.skills,
        verifiedSkills:
          Array.isArray(baseStudent.verifiedSkills) && baseStudent.verifiedSkills.length > 0
            ? baseStudent.verifiedSkills
            : fallbackProfile.verifiedSkills,
        projects: baseStudent.projects ?? fallbackProfile.projects,
        experience: baseStudent.experience ?? fallbackProfile.experience,
        certificates: baseStudent.certificates ?? fallbackProfile.certificates
      }
    : baseStudent;

  const meta = statusMetaMap[request.status] || statusMetaMap.PENDING;
  const educationRows = Array.isArray(s.educationList) && s.educationList.length > 0
    ? s.educationList
    : s.education && (s.education.degree || s.education.institute)
      ? [s.education]
      : [];
  const skills = Array.isArray(s.skills) ? s.skills : [];
  const verifiedSkills = Array.isArray(s.verifiedSkills) ? s.verifiedSkills : [];
  const projects = Array.isArray(s.projects) ? s.projects : [];
  const experience = Array.isArray(s.experience) ? s.experience : [];
  const certificates = Array.isArray(s.certificates) ? s.certificates : [];

  const handleCopyEmail = async () => {
    if (!s.email) return;
    try {
      await navigator.clipboard.writeText(s.email);
      setCopiedEmail(true);
      setTimeout(() => setCopiedEmail(false), 1800);
    } catch {
      setCopiedEmail(false);
    }
  };

  return createPortal(
    <div className="fixed inset-0 z-50 flex justify-end">
      <div
        aria-hidden="true"
        onClick={onClose}
        className="fixed inset-0 bg-black/45 backdrop-blur-[1px] animate-backdrop-in"
      />

      <div
        ref={panelRef}
        role="dialog"
        aria-modal="true"
        aria-label={`Student mentorship request and verified profile for ${s.name || 'Candidate'}`}
        tabIndex={-1}
        className="relative z-10 flex h-full w-full sm:w-[min(760px,94vw)] flex-col overflow-hidden border-l border-[#E1E5F2] bg-white shadow-2xl animate-drawer-in focus:outline-none"
      >
        {/* Pinned Header */}
        <header className="flex shrink-0 items-center justify-between gap-3 border-b border-[#E1E5F2] bg-white px-5 py-4 sm:px-6">
          <div className="flex min-w-0 items-center gap-3.5">
            <div className="flex size-12 shrink-0 items-center justify-center overflow-hidden rounded-full border border-[#C7D8FF] bg-[#E8EEFF] text-sm font-bold text-[#0167F6]">
              {s.avatarUrl ? (
                <img src={s.avatarUrl} alt={s.name} className="size-full object-cover" />
              ) : (
                initialsOf(s.name)
              )}
            </div>
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="m-0 truncate text-base font-bold text-[#0E1B3D] sm:text-lg">
                  {s.name || 'Candidate'}
                </h2>
                <span className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-bold ${meta.pill}`}>
                  <span className={`size-1.5 rounded-full ${meta.dot}`} />
                  <span>{meta.label}</span>
                </span>
              </div>
              <div className="mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-[#475373]">
                {s.username ? (
                  <span className="font-semibold text-[#0167F6]">@{s.username}</span>
                ) : null}
                {s.regNo ? <span>· {s.regNo}</span> : null}
                <span>· Requested {formatDate(request.createdAt)}</span>
              </div>
            </div>
          </div>

          <div className="flex shrink-0 items-center gap-2">
            <button
              type="button"
              onClick={onClose}
              aria-label="Close drawer"
              className="flex size-9 shrink-0 cursor-pointer items-center justify-center rounded-xl border border-[#E1E5F2] text-[#475373] hover:bg-[#F4F6FE] hover:text-[#0E1B3D] transition-colors"
            >
              <X className="size-4" />
            </button>
          </div>
        </header>

        {/* Scrollable Body */}
        <div className="min-h-0 flex-1 space-y-4 overflow-y-auto bg-[#F4F6FE] p-5 custom-scrollbar sm:p-6">
          {/* Request Details Card */}
          <section className="space-y-4 rounded-[18px] border border-[#E1E5F2] bg-white p-5">
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
              <div className="flex items-center gap-2">
                <span className="font-semibold text-[#475373]">Topic:</span>
                <span className="rounded-lg border border-[#BFDBFE] bg-[#EFF6FF] px-2.5 py-1 font-bold text-[#1D4ED8]">
                  {request.topic}
                </span>
              </div>
              {request.respondedAt ? (
                <span className="text-[#64748B]">Updated {formatDate(request.respondedAt)}</span>
              ) : null}
            </div>

            <div className="min-w-0 space-y-1.5 rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-4">
              <div className="text-[11px] font-bold uppercase tracking-wider text-[#64748B]">
                Student Request Message
              </div>
              <p className="m-0 whitespace-pre-line wrap-anywhere text-sm leading-relaxed text-[#0E1B3D]">
                {request.message}
              </p>
            </div>

            {request.mentorResponseNote ? (
              <div className="min-w-0 space-y-1 rounded-xl border border-[#BFDBFE] bg-[#EFF6FF]/60 p-3.5">
                <div className="text-[11px] font-bold uppercase tracking-wider text-[#1D4ED8]">
                  Your Response Note
                </div>
                <p className="m-0 wrap-anywhere text-xs leading-relaxed text-[#334155]">
                  &ldquo;{request.mentorResponseNote}&rdquo;
                </p>
              </div>
            ) : null}

            {(s.email || s.phone) ? (
              <div className="flex flex-wrap items-center gap-3 rounded-xl border border-[#A7F3D0] bg-[#ECFDF5]/60 px-3.5 py-2.5 text-xs text-[#0E1B3D]">
                {s.email ? (
                  <div className="inline-flex min-w-0 items-center gap-1.5">
                    <Mail className="size-3.5 shrink-0 text-[#047857]" />
                    <span className="truncate font-mono">{s.email}</span>
                    <button
                      type="button"
                      onClick={handleCopyEmail}
                      aria-label="Copy student email"
                      className="inline-flex cursor-pointer items-center gap-1 rounded-md border border-[#A7DCC4] bg-white px-2 py-0.5 text-[11px] font-semibold text-[#0B5E41] hover:bg-[#E3F5EE]"
                    >
                      {copiedEmail ? <Check className="size-3" /> : <Copy className="size-3" />}
                      <span>{copiedEmail ? 'Copied' : 'Copy'}</span>
                    </button>
                  </div>
                ) : null}
                {s.phone ? (
                  <div className="inline-flex items-center gap-1.5">
                    <Phone className="size-3.5 shrink-0 text-[#047857]" />
                    <span className="font-mono">{s.phone}</span>
                  </div>
                ) : null}
              </div>
            ) : null}

            {s.goalTitles?.length > 0 ? (
              <div className="space-y-1.5">
                <div className="text-[11px] font-bold uppercase tracking-wider text-[#64748B]">
                  Career Goals
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {s.goalTitles.map((goal) => (
                    <span
                      key={goal}
                      className="inline-flex items-center gap-1 rounded-lg border border-[#E2E8F0] bg-[#F1F5F9] px-2.5 py-1 text-xs font-semibold text-[#334155]"
                    >
                      <Target className="size-3 shrink-0 text-[#0167F6]" />
                      <span>{goal}</span>
                    </span>
                  ))}
                </div>
              </div>
            ) : null}
          </section>

          {/* Verified Profile Overview Card (Badges, Education, Bio) */}
          <section aria-labelledby="mentor-drawer-overview" className="space-y-4 rounded-[18px] border border-[#E1E5F2] bg-white p-5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 id="mentor-drawer-overview" className="m-0 inline-flex items-center gap-2 text-[18px] font-bold text-[#0E1B3D]">
                <UserCheck aria-hidden="true" className="size-5 text-[#0167F6]" />
                <span>About Student</span>
              </h2>
              {s.username ? (
                <span className="text-xs font-semibold text-[#475373]">@{s.username}</span>
              ) : null}
            </div>

            <ProfileBadges badges={s.badges} />

            {s.bio ? (
              <p className="m-0 whitespace-pre-line break-words text-[14.5px] leading-relaxed text-[#1B2B55]">
                {s.bio}
              </p>
            ) : null}

            {educationRows.length > 0 ? (
              <div className="space-y-2 border-t border-[#E9EDF8] pt-3">
                <div className="text-[11px] font-bold uppercase tracking-wider text-[#64748B]">
                  Education
                </div>
                <div className="space-y-2">
                  {educationRows.map((edu, idx) => {
                    const heading = [edu.degree, edu.fieldOfStudy].filter(Boolean).join(' · ') || edu.eduType || 'Education';
                    const duration = monthRange(edu.startDate, edu.endDate, false);
                    return (
                      <div key={idx} className="flex items-start gap-2 text-[14px] text-[#1B2B55]">
                        <GraduationCap aria-hidden="true" className="mt-0.5 size-4 shrink-0 text-[#0167F6]" />
                        <div className="min-w-0">
                          <div className="font-semibold text-[#0E1B3D]">{heading}</div>
                          {(edu.institute || duration) ? (
                            <div className="text-[13px] text-[#475373]">
                              {[edu.institute, duration].filter(Boolean).join(' · ')}
                            </div>
                          ) : null}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            ) : s.educationSummary ? (
              <div className="flex items-center gap-2 border-t border-[#E9EDF8] pt-3 text-[14px] text-[#1B2B55]">
                <GraduationCap aria-hidden="true" className="size-4 shrink-0 text-[#0167F6]" />
                <span>{s.educationSummary}</span>
              </div>
            ) : null}

            {!s.bio && educationRows.length === 0 && !s.educationSummary ? (
              <p className="m-0 text-[14px] text-[#475373]">No bio or education details added yet.</p>
            ) : null}
          </section>

          {/* Verified Profile Sections (shared 1:1 with /u/:username) */}
          <ProfileSkillsSection
            skills={skills}
            verifiedSkills={verifiedSkills}
            id="mentor-drawer-skills"
            cardClassName="p-5"
            emptyMessage={loadingFallback ? 'Loading skills…' : 'No skills added yet.'}
          />
          <ProfileProjectsSection
            projects={projects}
            id="mentor-drawer-projects"
            cardClassName="p-5"
            showWhenEmpty
            emptyMessage={loadingFallback ? 'Loading projects…' : 'No projects added yet.'}
          />
          <ProfileExperienceSection
            experience={experience}
            id="mentor-drawer-experience"
            cardClassName="p-5"
            showWhenEmpty
            emptyMessage={loadingFallback ? 'Loading experience…' : 'No experience added yet.'}
          />
          <ProfileCertificatesSection
            certificates={certificates}
            generalId="mentor-drawer-certificates"
            institutionId="mentor-drawer-institution-certificates"
            cardClassName="p-5"
            showWhenEmpty
            emptyMessage={loadingFallback ? 'Loading certificates…' : 'No certificates added yet.'}
          />
        </div>

        {/* Pinned Footer Actions */}
        <footer className="flex shrink-0 flex-wrap items-center justify-end gap-2 border-t border-[#E1E5F2] bg-white px-5 py-3.5 sm:px-6">
          <button
            type="button"
            onClick={onClose}
            className="cursor-pointer rounded-xl border border-[#CBD5E1] bg-white px-4 py-2 text-xs font-bold text-[#0F172A] hover:bg-[#F8FAFC]"
          >
            Close
          </button>

          {request.status === 'PENDING' ? (
            <>
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onOpenAction(request, 'DECLINE');
                }}
                className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-[#FECACA] bg-white px-4 py-2 text-xs font-bold text-[#DC2626] hover:bg-[#FEF2F2]"
              >
                <XCircle className="size-3.5" />
                <span>Decline</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onOpenAction(request, 'ACCEPT');
                }}
                className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl bg-[#0167F6] px-4 py-2 text-xs font-bold text-white hover:bg-[#0052C8]"
              >
                <CheckCircle2 className="size-3.5" />
                <span>Accept Request</span>
              </button>
            </>
          ) : request.status === 'ACCEPTED' ? (
            <>
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onOpenAction(request, 'COMPLETE');
                }}
                className="cursor-pointer rounded-xl border border-[#CBD5E1] bg-white px-4 py-2 text-xs font-bold text-[#0F172A] hover:bg-[#F8FAFC]"
              >
                Mark Completed
              </button>
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onOpenChat(request);
                }}
                className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl bg-[#0167F6] px-4 py-2 text-xs font-bold text-white hover:bg-[#0052C8]"
              >
                <MessageSquare className="size-3.5" />
                <span>Message Mentee</span>
              </button>
            </>
          ) : request.status === 'COMPLETED' ? (
            <button
              type="button"
              onClick={() => {
                onClose();
                onOpenChat(request);
              }}
              className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl bg-[#0167F6] px-4 py-2 text-xs font-bold text-white hover:bg-[#0052C8]"
            >
              <MessageSquare className="size-3.5" />
              <span>View Chat History</span>
            </button>
          ) : null}
        </footer>
      </div>
    </div>,
    document.body
  );
}

export default function MentorRequestDrawer({ request, statusMetaMap, onClose, onOpenAction, onOpenChat }) {
  if (!request) return null;
  return (
    <MentorRequestDrawerPanel
      key={request.id}
      request={request}
      statusMetaMap={statusMetaMap}
      onClose={onClose}
      onOpenAction={onOpenAction}
      onOpenChat={onOpenChat}
    />
  );
}
