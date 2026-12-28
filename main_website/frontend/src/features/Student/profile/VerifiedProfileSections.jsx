import { Award, BadgeCheck, Briefcase, Building2, Code2, ExternalLink, FolderGit2 } from 'lucide-react';
import { experienceTypeLabel, lines, monthRange, monthYear } from './profileRules';

const safeHref = (url) => (/^https?:\/\//i.test(String(url || '').trim()) ? String(url).trim() : null);

export function PublicProfileSection({ id, icon: Icon, title, subtitle, cardClassName = 'p-6 sm:p-8', children }) {
  return (
    <section aria-labelledby={id} className={`flex flex-col gap-4 rounded-[18px] border border-[#E1E5F2] bg-white ${cardClassName}`}>
      <div className="flex flex-col gap-0.5">
        <h2 id={id} className="m-0 inline-flex items-center gap-2 text-[18px] font-bold text-[#0E1B3D]">
          <Icon aria-hidden="true" className="size-5 text-[#0167F6]" /> {title}
        </h2>
        {subtitle && <p className="m-0 text-[13.5px] text-[#475373]">{subtitle}</p>}
      </div>
      <div className="flex flex-col divide-y divide-[#E9EDF8]">{children}</div>
    </section>
  );
}

function BulletDescription({ text }) {
  const items = lines(text);
  if (items.length === 0) return null;
  if (items.length === 1) {
    return <p className="m-0 break-words text-[14.5px] leading-relaxed text-[#1B2B55]">{items[0]}</p>;
  }
  return (
    <ul className="m-0 list-disc space-y-1 pl-5 text-[14.5px] leading-relaxed text-[#1B2B55]">
      {items.map((item, idx) => (
        <li key={idx} className="break-words">{item}</li>
      ))}
    </ul>
  );
}

function InstitutionStatusPill({ status }) {
  if (status === 'APPROVED') {
    return (
      <span className="inline-flex items-center gap-1 rounded-full bg-[#E3F5EE] px-2.5 py-0.5 text-[12px] font-bold text-[#0B5E41]">
        <BadgeCheck aria-hidden="true" className="size-3.5" /> Verified Institution Student
      </span>
    );
  }
  if (status === 'REJECTED') {
    return (
      <span className="inline-flex items-center gap-1 rounded-full bg-[#FFF0EE] px-2.5 py-0.5 text-[12px] font-bold text-[#B42318]">
        Verification rejected
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1 rounded-full bg-[#FEF4E6] px-2.5 py-0.5 text-[12px] font-bold text-[#9A5300]">
      Pending verification
    </span>
  );
}

function CertificateList({ items, isInstitution = false }) {
  return items.map((cert, index) => {
    const certUrl = safeHref(cert.link);
    const meta = [
      isInstitution ? cert.institutionName || cert.org : cert.org,
      monthYear(cert.startDate),
      cert.certNumber && `ID ${cert.certNumber}`
    ].filter(Boolean).join(' · ');

    return (
      <div key={index} className="flex flex-col gap-1.5 py-3.5 first:pt-0 last:pb-0">
        <div className="flex flex-wrap items-center gap-2">
          <h3 className="m-0 text-[15.5px] font-bold text-[#0E1B3D]">{cert.title}</h3>
          {isInstitution && (cert.institutionName || cert.org) && (
            <span className="inline-flex items-center gap-1 rounded-full bg-[#E8EEFF] px-2.5 py-0.5 text-[12px] font-bold text-[#0B3FA8]">
              <Building2 aria-hidden="true" className="size-3" /> {cert.institutionName || cert.org}
            </span>
          )}
          {isInstitution && <InstitutionStatusPill status={cert.verificationStatus} />}
        </div>
        {meta && <p className="m-0 text-[13.5px] text-[#475373]">{meta}</p>}
        {cert.description && (
          <p className="m-0 break-words text-[14.5px] leading-relaxed text-[#1B2B55]">{cert.description}</p>
        )}
        {certUrl && (
          <div className="mt-1">
            <a
              href={certUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 text-[13.5px] font-semibold text-[#0167F6] hover:underline"
            >
              <ExternalLink aria-hidden="true" className="size-3.5" /> View certificate
            </a>
          </div>
        )}
      </div>
    );
  });
}

export function ProfileSkillsSection({
  skills = [],
  verifiedSkills = [],
  id = 'public-skills',
  cardClassName = 'p-6 sm:p-8',
  emptyMessage = 'No skills added yet.'
}) {
  const normalizedVerified = (Array.isArray(verifiedSkills) ? verifiedSkills : []).map((sk) => ({
    name: sk.name,
    score: Number(sk.score ?? sk.rating) || 0
  }));
  const allSkills = Array.isArray(skills) && skills.length > 0
    ? skills
    : normalizedVerified.map((s) => ({ name: s.name, verifiedRating: s.score, verified: s.score >= 7 }));

  return (
    <section aria-labelledby={id} className={`flex flex-col gap-4 rounded-[18px] border border-[#E1E5F2] bg-white ${cardClassName}`}>
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h2 id={id} className="m-0 inline-flex items-center gap-2 text-[18px] font-bold text-[#0E1B3D]">
          <BadgeCheck aria-hidden="true" className="size-5 text-[#0167F6]" /> Skills &amp; AlignGrad assessments
        </h2>
        {allSkills.length > 0 && (
          <span className="text-[13px] font-semibold text-[#475373]">
            {allSkills.length} skill{allSkills.length === 1 ? '' : 's'}
          </span>
        )}
      </div>

      {allSkills.length === 0 ? (
        <p className="m-0 text-[14.5px] text-[#475373]">{emptyMessage}</p>
      ) : (
        <>
          {normalizedVerified.length > 0 && (
            <div className="flex flex-col gap-2.5">
              <span className="text-[13px] font-semibold text-[#475373]">Tested on AlignGrad</span>
              <ul className="m-0 flex list-none flex-col gap-3 p-0">
                {normalizedVerified.map((skill) => (
                  <li key={skill.name} className="flex items-center gap-3">
                    <span className="w-[130px] shrink-0 break-words font-semibold text-[#0E1B3D]">{skill.name}</span>
                    <span aria-hidden="true" className="h-2 flex-1 overflow-hidden rounded-full bg-[#E8EEFF]">
                      <span className="block h-full rounded-full bg-[#0167F6]" style={{ width: `${Math.min(100, skill.score * 10)}%` }} />
                    </span>
                    <span className="w-12 shrink-0 text-right font-bold tabular-nums text-[#0E1B3D]">{skill.score}/10</span>
                  </li>
                ))}
              </ul>
            </div>
          )}

          <div className={`flex flex-col gap-2.5 ${normalizedVerified.length > 0 ? 'border-t border-[#E9EDF8] pt-4' : ''}`}>
            {normalizedVerified.length > 0 && (
              <span className="text-[13px] font-semibold text-[#475373]">All student skills</span>
            )}
            <ul aria-label="Student skills" className="m-0 flex list-none flex-wrap gap-2 p-0">
              {allSkills.map((skill) => {
                const isVerified = Boolean(skill.verified || (skill.verifiedRating && skill.verifiedRating >= 7));
                const displayScore = skill.verifiedRating || skill.rating;
                const chipTone = isVerified
                  ? 'border-[#A7DCC4] bg-[#E3F5EE] text-[#0B5E41]'
                  : skill.verifiedRating
                    ? 'border-[#BFCDF5] bg-[#E8EEFF] text-[#0B3FA8]'
                    : 'border-[#D9E0F2] bg-[#F4F6FE] text-[#1B2B55]';
                return (
                  <li
                    key={skill.name}
                    className={`inline-flex items-center gap-1.5 rounded-[8px] border px-3 py-1.5 text-[13.5px] font-semibold ${chipTone}`}
                  >
                    {isVerified && <BadgeCheck aria-hidden="true" className="size-3.5 shrink-0" />}
                    <span>{skill.name}</span>
                    {displayScore ? (
                      <span className="text-[12px] font-bold tabular-nums opacity-80">
                        {displayScore}/10
                      </span>
                    ) : null}
                  </li>
                );
              })}
            </ul>
          </div>
        </>
      )}

      <p className="m-0 text-[13px] text-[#475373]">Scores verified by timed AlignGrad skill tests when 7/10 or higher.</p>
    </section>
  );
}

export function ProfileProjectsSection({
  projects = [],
  id = 'public-projects',
  cardClassName = 'p-6 sm:p-8',
  showWhenEmpty = false,
  emptyMessage = 'No projects added yet.'
}) {
  const hasItems = Array.isArray(projects) && projects.length > 0;
  if (!hasItems && !showWhenEmpty) return null;
  return (
    <PublicProfileSection id={id} icon={FolderGit2} title="Projects" cardClassName={cardClassName}>
      {!hasItems ? (
        <p className="m-0 text-[14.5px] text-[#475373]">{emptyMessage}</p>
      ) : projects.map((project, index) => {
        const codeHref = safeHref(project.codeUrl);
        const liveHref = safeHref(project.hostedUrl);
        const meta = [project.role, monthRange(project.startDate, project.endDate, project.currentlyWorking)].filter(Boolean).join(' · ');
        return (
          <div key={index} className="flex flex-col gap-2 py-3.5 first:pt-0 last:pb-0">
            <div>
              <h3 className="m-0 text-[15.5px] font-bold text-[#0E1B3D]">{project.title}</h3>
              {meta && <p className="m-0 mt-0.5 text-[13.5px] text-[#475373]">{meta}</p>}
            </div>
            <BulletDescription text={project.description} />
            {project.skills?.length > 0 && (
              <div className="flex flex-wrap gap-1.5">
                {project.skills.map((skill) => (
                  <span key={skill} className="rounded-[6px] bg-[#EFE8FB] px-2 py-0.5 text-[12.5px] font-semibold text-[#5B3FB0]">
                    {skill}
                  </span>
                ))}
              </div>
            )}
            {(codeHref || liveHref) && (
              <div className="mt-1 flex flex-wrap gap-4">
                {codeHref && (
                  <a href={codeHref} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1.5 text-[13.5px] font-semibold text-[#0167F6] hover:underline">
                    <Code2 aria-hidden="true" className="size-3.5" /> Code
                  </a>
                )}
                {liveHref && (
                  <a href={liveHref} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1.5 text-[13.5px] font-semibold text-[#0167F6] hover:underline">
                    <ExternalLink aria-hidden="true" className="size-3.5" /> Live
                  </a>
                )}
              </div>
            )}
          </div>
        );
      })}
    </PublicProfileSection>
  );
}

export function ProfileExperienceSection({
  experience = [],
  id = 'public-experience',
  cardClassName = 'p-6 sm:p-8',
  showWhenEmpty = false,
  emptyMessage = 'No experience added yet.'
}) {
  const hasItems = Array.isArray(experience) && experience.length > 0;
  if (!hasItems && !showWhenEmpty) return null;
  return (
    <PublicProfileSection id={id} icon={Briefcase} title="Experience" cardClassName={cardClassName}>
      {!hasItems ? (
        <p className="m-0 text-[14.5px] text-[#475373]">{emptyMessage}</p>
      ) : experience.map((exp, index) => {
        const heading = [exp.designation, exp.companyName].filter(Boolean).join(' · ');
        const meta = [
          experienceTypeLabel(exp.expType),
          monthRange(exp.startDate, exp.endDate, exp.currentlyWorking),
          exp.location,
          exp.domain
        ].filter(Boolean).join(' · ');
        return (
          <div key={index} className="flex flex-col gap-1.5 py-3.5 first:pt-0 last:pb-0">
            <div className="flex flex-wrap items-center gap-2">
              <h3 className="m-0 text-[15.5px] font-bold text-[#0E1B3D]">{heading}</h3>
              {exp.expType === 'Gig' && (
                <span className="inline-flex items-center gap-1 rounded-full bg-[#E3F5EE] px-2.5 py-0.5 text-[12px] font-bold text-[#0B5E41]">
                  Verified gig
                </span>
              )}
            </div>
            {meta && <p className="m-0 text-[13.5px] text-[#475373]">{meta}</p>}
            <BulletDescription text={exp.description} />
          </div>
        );
      })}
    </PublicProfileSection>
  );
}

export function ProfileCertificatesSection({
  certificates = [],
  generalId = 'public-certificates',
  institutionId = 'public-institution-certificates',
  cardClassName = 'p-6 sm:p-8',
  showWhenEmpty = false,
  emptyMessage = 'No certificates added yet.'
}) {
  const hasItems = Array.isArray(certificates) && certificates.length > 0;
  if (!hasItems && !showWhenEmpty) return null;
  if (!hasItems) {
    return (
      <PublicProfileSection id={generalId} icon={Award} title="Certificates" cardClassName={cardClassName}>
        <p className="m-0 text-[14.5px] text-[#475373]">{emptyMessage}</p>
      </PublicProfileSection>
    );
  }
  const generalCerts = certificates.filter((c) => c?.certType !== 'institution');
  const institutionCerts = certificates.filter((c) => c?.certType === 'institution');

  return (
    <>
      {generalCerts.length > 0 && (
        <PublicProfileSection id={generalId} icon={Award} title="Certificates" cardClassName={cardClassName}>
          <CertificateList items={generalCerts} />
        </PublicProfileSection>
      )}

      {institutionCerts.length > 0 && (
        <PublicProfileSection
          id={institutionId}
          icon={Building2}
          title="Institution Certificates"
          subtitle="Certificates from AlignGrad tie-up institutions"
          cardClassName={cardClassName}
        >
          <CertificateList items={institutionCerts} isInstitution />
        </PublicProfileSection>
      )}
    </>
  );
}
