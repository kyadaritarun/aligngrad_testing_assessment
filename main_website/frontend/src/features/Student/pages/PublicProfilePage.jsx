import { useEffect, useState } from 'react';
import { GraduationCap } from 'lucide-react';
import { apiFetch, userMessage } from '../../../services/apiClient';
import { CANDIDATE_URL } from '../../../config';
import ProfileBadges from '../../../components/ProfileBadges';
import {
  ProfileCertificatesSection,
  ProfileExperienceSection,
  ProfileProjectsSection,
  ProfileSkillsSection
} from '../profile/VerifiedProfileSections';

const NOT_AVAILABLE = 'This profile isn’t available. The student may have turned sharing off.';

/**
 * /u/<username>: a student's shareable verified profile (sheet case 9), public. Only what the
 * server sends for it (GET /student/public/:username): name, photo, latest education, bio,
 * badges, skills + passed skill tests, projects, experience, and certificates / institution certificates.
 */
export default function PublicProfilePage() {
  const [username] = useState(() => decodeURIComponent(window.location.pathname.replace(/^\/u\//, '').split('/')[0] || ''));
  const [state, setState] = useState({ status: 'loading', profile: null, error: '' });

  useEffect(() => {
    let cancelled = false;
    (async () => {
      let next;
      try {
        const res = await apiFetch(`/student/public/${encodeURIComponent(username)}`);
        const body = await res.json().catch(() => ({}));
        next = res.ok ? { status: 'ready', profile: body, error: '' } : { status: 'error', profile: null, error: res.status === 404 ? NOT_AVAILABLE : body.error || NOT_AVAILABLE };
      } catch (err) {
        next = { status: 'error', profile: null, error: userMessage(err, 'This profile couldn’t be loaded. Try again in a moment.') };
      }
      if (!cancelled) setState(next);
    })();
    return () => {
      cancelled = true;
    };
  }, [username]);

  const { status, profile } = state;
  const education = profile?.education;
  const verifiedSkills = Array.isArray(profile?.verifiedSkills) ? profile.verifiedSkills : [];
  const skills = Array.isArray(profile?.skills) ? profile.skills : [];
  const projects = Array.isArray(profile?.projects) ? profile.projects : [];
  const experience = Array.isArray(profile?.experience) ? profile.experience : [];
  const certificates = Array.isArray(profile?.certificates) ? profile.certificates : [];

  return (
    <main className="min-h-screen bg-[#F4F6FE] px-4 py-10">
      <div className="mx-auto flex w-full max-w-[720px] flex-col gap-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <a
            href={CANDIDATE_URL || '/'}
            aria-label="AlignGrad home"
            className="inline-flex items-center gap-2.5 rounded-[8px] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0167F6]"
          >
            <img src="/a_g_logo.webp" alt="AlignGrad" className="h-8 w-auto" />
            <span className="text-[14px] font-semibold tracking-tight text-[#475373]">· Verified profile</span>
          </a>
        </div>

        {status === 'loading' && <p className="m-0 text-[15px] text-[#475373]">Loading the profile…</p>}
        {status === 'error' && <p className="m-0 rounded-[14px] bg-white px-5 py-4 text-[15px] text-[#475373]">{state.error}</p>}

        {status === 'ready' && (
          <>
            <section className="flex flex-col gap-4 rounded-[18px] border border-[#E1E5F2] bg-white p-6 sm:p-8">
              <div className="flex flex-wrap items-center gap-4">
                <span aria-hidden="true" className="flex size-[72px] shrink-0 items-center justify-center overflow-hidden rounded-full bg-[#E8EEFF] text-[28px] font-bold text-[#0167F6]">
                  {profile.profilePic ? <img src={profile.profilePic} alt="" className="size-full object-cover" /> : (profile.name || '?').charAt(0).toUpperCase()}
                </span>
                <span className="flex min-w-0 flex-col gap-0.5">
                  <h1 className="m-0 break-words text-[24px] font-bold leading-tight text-[#0E1B3D]">{profile.name}</h1>
                  <span className="text-[14px] font-semibold text-[#0167F6]">@{profile.username}</span>
                  {education && (education.degree || education.institute) && (
                    <span className="inline-flex items-center gap-1.5 text-[14.5px] text-[#1B2B55]">
                      <GraduationCap aria-hidden="true" className="size-4" />
                      {[education.degree, education.institute].filter(Boolean).join(', ')}
                    </span>
                  )}
                </span>
              </div>
              <ProfileBadges badges={profile.badges} />
              {profile.bio && <p className="m-0 whitespace-pre-line break-words text-[15px] text-[#1B2B55]">{profile.bio}</p>}
            </section>

            <ProfileSkillsSection skills={skills} verifiedSkills={verifiedSkills} />
            <ProfileProjectsSection projects={projects} />
            <ProfileExperienceSection experience={experience} />
            <ProfileCertificatesSection certificates={certificates} />
          </>
        )}
      </div>
    </main>
  );
}
