import { useCallback, useEffect, useRef, useState } from 'react';
import { BadgeCheck, GraduationCap } from 'lucide-react';
import { apiFetch, userMessage } from '../../../services/apiClient';
import { cleanSkill } from '../profile/profileRules';
import { BODY, CARD, HEADING_FONT, INK, LINK, MUTED, PAGE, PRIMARY, SECONDARY } from '../profile/profileTheme';
import { ComboInput, Dropdown, ErrorBanner, Spinner } from '../profile/ui';
import ProctoredResultView from './ProctoredResultView';
import TestRunner from './TestRunner';
import { PASS_MARK, SKILL_NAMES, formatShortDate, jobsLine, savedPercentOf, scoreOf, skillGaps, splitSkills, suggestedSkills, unlockFor } from './testsData';

const RATINGS = Array.from({ length: 10 }, (_, i) => ({ value: String(i + 1), label: String(i + 1) }));
const FILTERS = [
  { id: 'all', label: 'All' },
  { id: 'verified', label: 'Verified' },
  { id: 'not', label: 'Not verified' }
];

const SectionTitle = ({ id, children }) => (
  <h2 id={id} className="m-0 text-[18px]">
    <span className={`${HEADING_FONT} font-bold ${INK}`}>{children}</span>
  </h2>
);

function Bar({ score, need, tone = 'bg-[linear-gradient(90deg,#0167F6,#6378F9)]', label, className = '' }) {
  return (
    <div role="img" aria-label={label} className={`relative h-2.5 shrink-0 rounded-full bg-[#E8EEFF] ${className}`}>
      <div className={`absolute inset-y-0 left-0 rounded-full ${tone}`} style={{ width: `${Math.min(100, score * 10)}%` }} />
      {need > 0 && <div aria-hidden="true" className="absolute -bottom-1 -top-1 w-0.5 rounded bg-[#0E1B3D]" style={{ left: `calc(${Math.min(100, need * 10)}% - 1px)` }} />}
    </div>
  );
}

/**
 * A skill's test button, by its tries (server: students/testTries.js): the test itself (`children`,
 * `onTest`), a video to watch on Courses to unlock the last try, or learn.aligngrad.com once the
 * tries are used. `short` keeps the text small for the skills table.
 */
function TestButton({ name, info, onTest, goToTab, label, className, short = false, children }) {
  const state = info?.tries?.state;
  if (state === 'learnMore' && info.learnUrl) {
    return (
      <a href={info.learnUrl} target="_blank" rel="noopener noreferrer" aria-label={`Learn more about ${name} on learn.aligngrad.com (opens in a new tab)`} className={className}>
        {short ? 'Learn more' : 'Learn more on learn.aligngrad.com'}
      </a>
    );
  }
  if (state === 'needsVideo') {
    const text = `Watch a ${name} video to unlock your last try`;
    return (
      <button type="button" onClick={() => goToTab?.('courses', { skill: name, unlock: true })} aria-label={text} className={className}>
        {short ? 'Watch a video' : text}
      </button>
    );
  }
  return (
    <button type="button" onClick={onTest} aria-label={label} className={className}>
      {children}
    </button>
  );
}

/**
 * Candidate Skills & tests (design: candidate_test_design/Web — skills and tests):
 * skills one test away from a job, tested skills with the jobs they meet, self-rated
 * skills (no test yet), tests to take next, and the test itself (TestRunner).
 * `focus` ({ skill, need, opens }) is a new object when another page starts a test.
 */
export default function SkillsTestsPage({
  profile,
  techSkills = [],
  proctorEnabled = null,
  techSkillsError = '',
  onRetryTechSkills,
  loading,
  jobs = [],
  token,
  focus,
  onClearFocus,
  sidebarExpanded,
  onFinished,
  onSaveSkills,
  onOpenJob,
  goToTab,
  onNotify,
  onRedirect
}) {
  const [test, setTest] = useState(proctorEnabled === false && focus?.skill ? focus : null);
  const [handledFocus, setHandledFocus] = useState(proctorEnabled === false ? focus : null);
  const [resultLaunchId, setResultLaunchId] = useState(() => {
    try {
      return new URLSearchParams(window.location.search).get('launchId') || '';
    } catch {
      return '';
    }
  });
  const [launchingSkill, setLaunchingSkill] = useState('');
  const [launchError, setLaunchError] = useState('');
  const [launchLock, setLaunchLock] = useState(null);
  const [filter, setFilter] = useState('all');
  const [search, setSearch] = useState('');
  const [saving, setSaving] = useState('');
  const [saveError, setSaveError] = useState('');

  const launchingRef = useRef(false);
  const focusTriggeredRef = useRef(null);
  const callbacksRef = useRef({ onNotify, onRedirect, onClearFocus });

  useEffect(() => {
    callbacksRef.current = { onNotify, onRedirect, onClearFocus };
  });

  if (proctorEnabled === false && focus && (focus !== handledFocus || (focus.skill && !handledFocus))) {
    setHandledFocus(focus);
    if (focus.skill) setTest(focus);
  }

  useEffect(() => {
    try {
      const params = new URLSearchParams(window.location.search);
      if (params.has('launchId')) {
        params.delete('launchId');
        const nextQuery = params.toString();
        window.history.replaceState({}, '', `${window.location.pathname}${nextQuery ? `?${nextQuery}` : ''}`);
      }
    } catch {
      // Ignore history/URL clean failures
    }
  }, []);

  const launchProctoredTest = useCallback(async (skillName) => {
    if (!skillName || launchingRef.current) return;
    launchingRef.current = true;
    setLaunchingSkill(skillName);
    setLaunchError('');
    setLaunchLock(null);
    try {
      const res = await apiFetch('/student/tests/proctored/launch', {
        method: 'POST',
        token,
        json: { skillName }
      });
      const data = await res.json().catch(() => null);
      if (!res.ok) {
        if (data?.state === 'needsVideo' || data?.state === 'learnMore') {
          setLaunchLock({ skill: skillName, state: data.state, message: data.error, learnUrl: data.learnUrl });
        } else if (res.status === 429) {
          const retryAfterSec = Number(res.headers?.get?.('Retry-After'));
          const waitHint = Number.isFinite(retryAfterSec) && retryAfterSec > 0
            ? ` Please wait ${retryAfterSec >= 60 ? `${Math.ceil(retryAfterSec / 60)} min` : `${retryAfterSec}s`} and try again.`
            : '';
          setLaunchError(`${data?.error || 'Too many requests.'}${data?.retakeAt ? '' : waitHint}`);
        } else {
          setLaunchError(data?.error || 'Could not start proctored skill assessment.');
        }
        launchingRef.current = false;
        setLaunchingSkill('');
        return;
      }
      if (data?.launchUrl) {
        callbacksRef.current.onNotify?.(`Opening Proctor Assessment for ${data.skillName || skillName}…`, 'success');
        if (typeof callbacksRef.current.onRedirect === 'function') {
          callbacksRef.current.onRedirect(data.launchUrl);
        } else {
          window.location.assign(data.launchUrl);
        }
        return;
      }
      setLaunchError('Assessment launch URL was not returned by server.');
      launchingRef.current = false;
      setLaunchingSkill('');
    } catch (err) {
      setLaunchError(userMessage(err, 'Could not connect to start the assessment.'));
      launchingRef.current = false;
      setLaunchingSkill('');
    }
  }, [token]);

  useEffect(() => {
    if (proctorEnabled === null || !focus?.skill) return;
    if (focusTriggeredRef.current === focus) return;
    focusTriggeredRef.current = focus;
    callbacksRef.current.onClearFocus?.();
    if (proctorEnabled === true) {
      const skillToStart = focus.skill;
      const timer = window.setTimeout(() => {
        void launchProctoredTest(skillToStart);
      }, 0);
      return () => window.clearTimeout(timer);
    }
  }, [proctorEnabled, focus, launchProctoredTest]);

  const skills = profile?.skills || [];
  const { testable, selfRated } = splitSkills(skills, techSkills, Boolean(proctorEnabled));
  const gaps = skillGaps(jobs, skills);
  const suggestions = suggestedSkills(jobs, skills);
  const tested = testable.filter((skill) => skill.testedAt || skill.verifiedRating > 0 || savedPercentOf(skill) !== null);
  const counts = { all: testable.length, verified: testable.filter((skill) => skill.verifiedRating > 0).length };
  counts.not = counts.all - counts.verified;
  const rows = testable
    .filter((skill) => filter === 'all' || (filter === 'verified') === skill.verifiedRating > 0)
    .sort((a, b) => scoreOf(b) - scoreOf(a) || a.name.localeCompare(b.name));

  const open = (skill, extra = {}) => {
    if (proctorEnabled) {
      if (!launchingSkill) void launchProctoredTest(skill);
      return;
    }
    const unlock = unlockFor(skill, jobs);
    setTest({ skill, need: extra.need ?? unlock?.need ?? 0, opens: extra.opens ?? unlock?.opens ?? '' });
  };
  const current = test ? skills.find((skill) => skill.name.toLowerCase() === test.skill.toLowerCase()) : null;
  const currentInfo = test ? techSkills.find((skill) => skill.name.toLowerCase() === test.skill.toLowerCase()) : null;
  // A skill's test info from the server: retakeAt (set only while it's waiting; SKILL_TEST_RETAKE_DAYS),
  // tries { state, used, max } and learnUrl.
  const infoOf = (name) => techSkills.find((skill) => skill.name.toLowerCase() === name.toLowerCase()) || null;
  const retakeAtOf = (name) => infoOf(name)?.retakeAt || null;

  const saveRating = async (name, value) => {
    setSaving(name);
    setSaveError('');
    const result = await onSaveSkills(skills.map((skill) => (skill.name === name ? { ...skill, rating: Number(value) } : skill)));
    setSaving('');
    if (result?.ok) onNotify?.(`${name} saved as ${value}/10.`, 'success');
    else setSaveError(result?.error || 'Your rating couldn’t be saved. Try again.');
  };

  return (
    <div className={PAGE}>
      <div className="mx-auto flex w-full max-w-[1240px] flex-col gap-6">
        <header className="flex flex-col gap-1">
          <h1 className="m-0 text-[28px] leading-tight">
            <span className={`${HEADING_FONT} font-bold ${INK}`}>Skills &amp; tests</span>
          </h1>
          <p className={`m-0 text-[15.5px] ${MUTED}`}>
            {proctorEnabled
              ? 'These proctored scores & percentages are what recruiters see. Verified skills score 70% (7/10) or higher.'
              : 'These scores are what recruiters see. Each test is 10 questions; your score is how many you get right.'}
          </p>
        </header>

        {launchingSkill ? (
          <div role="status" className="flex items-center gap-3 rounded-[14px] border border-[#BFD5FF] bg-[#EEF4FF] px-4 py-3 text-[14.5px] font-semibold text-[#0B3FA8]">
            <Spinner className="size-5 text-[#0167F6]" />
            <span>Connecting to Proctor Assessment for <strong>{launchingSkill}</strong>…</span>
          </div>
        ) : null}

        {launchError ? (
          <ErrorBanner message={launchError} onRetry={() => setLaunchError('')} />
        ) : null}

        {launchLock ? (
          <div role="status" className="flex flex-wrap items-center justify-between gap-3 rounded-[14px] border border-[#FED7AA] bg-[#FFF8F1] px-4 py-3">
            <span className="text-[14.5px] font-semibold text-[#8A3F06]">{launchLock.message}</span>
            {launchLock.state === 'needsVideo' ? (
              <button
                type="button"
                onClick={() => goToTab?.('courses', { skill: launchLock.skill, unlock: true })}
                className={`${PRIMARY} h-9 px-4 text-[13.5px]!`}
              >
                Go to Courses
              </button>
            ) : launchLock.learnUrl ? (
              <a
                href={launchLock.learnUrl}
                target="_blank"
                rel="noopener noreferrer"
                className={`${PRIMARY} h-9 px-4 text-[13.5px]!`}
              >
                Learn more on learn.aligngrad.com
              </a>
            ) : null}
          </div>
        ) : null}

        <div className="flex flex-wrap items-start gap-6">
          <div className="flex min-w-0 flex-[999_1_600px] flex-col gap-6">
            {gaps.length > 0 && (
              <section aria-labelledby="raise" className="flex flex-col gap-3">
                <SectionTitle id="raise">Raise these to unlock jobs</SectionTitle>
                <div className="grid gap-3 sm:grid-cols-[repeat(auto-fit,minmax(280px,1fr))]">
                  {gaps.map((gap) => (
                    <article key={gap.name} className="flex flex-col gap-3 rounded-[16px] border border-[#FED7AA] bg-white p-[18px] shadow-[0_8px_24px_-20px_rgba(154,52,18,0.6)]">
                      <div className="flex items-start justify-between gap-2.5">
                        <span className="flex min-w-0 flex-col">
                          <span className={`text-[17px] font-bold ${INK}`}>{gap.name}</span>
                          <span className={BODY}>
                            Opens {gap.opens}
                            {gap.more > 0 && ` and ${gap.more} more`}
                          </span>
                        </span>
                        <span className="shrink-0 text-[16px] font-bold tabular-nums text-[#9A3412]">
                          {gap.score || '—'} → {gap.need}
                        </span>
                      </div>
                      <Bar score={gap.score} need={gap.need} tone="bg-[#E0782F]" label={`${gap.name}: ${gap.score} out of 10, ${gap.need} needed`} />
                      <div className="flex gap-2">
                        <TestButton name={gap.name} info={infoOf(gap.name)} onTest={() => open(gap.name, { need: gap.need, opens: gap.opens })} goToTab={goToTab} className={`${PRIMARY} h-10 flex-1`}>
                          {retakeAtOf(gap.name) ? `Retake on ${formatShortDate(retakeAtOf(gap.name))}` : gap.score > 0 ? 'Retake test' : 'Take test'}
                        </TestButton>
                        <button type="button" onClick={() => goToTab?.('courses', { skill: gap.name })} className={`${SECONDARY} h-10 flex-1`}>
                          Learn first
                        </button>
                      </div>
                    </article>
                  ))}
                </div>
              </section>
            )}

            <section aria-labelledby="tested" className={`${CARD} overflow-hidden`}>
              <div className="flex flex-wrap items-center justify-between gap-3 px-5 pb-3 pt-[18px]">
                <h2 id="tested" className="m-0 text-[16px]">
                  <span className={`${HEADING_FONT} font-bold ${INK}`}>Skills with a test</span>
                </h2>
                {testable.length > 0 && (
                  <div role="group" aria-label="Show" className="flex flex-wrap gap-1.5">
                    {FILTERS.map((item) => {
                      const on = filter === item.id;
                      return (
                        <button key={item.id} type="button" aria-pressed={on} onClick={() => setFilter(item.id)} className={`inline-flex h-8 items-center gap-1.5 rounded-full border px-3 text-[13.5px] font-semibold ${on ? 'border-transparent bg-[linear-gradient(135deg,#0E1B3D_0%,#1E3A8A_60%,#5B3FD0_100%)] text-white' : 'border-[#C9D1E3] bg-white text-[#1B2B55] hover:border-[#6378F9]'}`}>
                          {item.label}
                          <span className={`rounded-full px-1.5 text-[11.5px] font-bold ${on ? 'bg-white/20' : 'bg-[#E8EEFF] text-[#0B3FA8]'}`}>{counts[item.id]}</span>
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>
              {loading && (techSkills.length === 0 || proctorEnabled === null) ? (
                <div className={`flex items-center gap-2.5 border-t border-[#EEF0F6] px-5 py-6 ${BODY}`} role="status">
                  <Spinner className="size-5 text-[#0167F6]" /> Loading your skills…
                </div>
              ) : techSkillsError && testable.length === 0 ? (
                <div className="border-t border-[#EEF0F6] p-5">
                  <ErrorBanner message={techSkillsError} onRetry={onRetryTechSkills} />
                </div>
              ) : testable.length === 0 ? (
                <p className={`m-0 border-t border-[#EEF0F6] px-5 py-5 ${BODY}`}>
                  {skills.length === 0
                    ? 'No skills added in your profile yet. Add skills on Your Profile or pick one under “Test a new skill”.'
                    : 'None of your skills has a test yet. Pick one under “Test a new skill”.'}
                </p>
              ) : rows.length === 0 ? (
                <p className={`m-0 border-t border-[#EEF0F6] px-5 py-5 ${BODY}`}>No skills here.</p>
              ) : (
                <>
                  <div aria-hidden="true" className={`hidden grid-cols-[1.1fr_2.1fr_0.8fr_1.5fr_1fr] gap-3 border-t border-[#EEF0F6] px-5 py-2.5 text-[12px] font-bold uppercase tracking-[0.05em] md:grid ${MUTED}`}>
                    <span>Skill</span>
                    <span>Score</span>
                    <span>Tested</span>
                    <span>Jobs</span>
                    <span />
                  </div>
                  <ul className="m-0 list-none p-0">
                    {rows.map((skill) => {
                      const score = scoreOf(skill);
                      const savedPct = savedPercentOf(skill);
                      const wasTested = tested.includes(skill);
                      return (
                        <li key={skill.name} className="grid grid-cols-[1fr_auto] items-center gap-x-3 gap-y-1.5 border-t border-[#EEF0F6] px-5 py-3.5 md:grid-cols-[1.1fr_2.1fr_0.8fr_1.5fr_1fr]">
                          <span className={`flex min-w-0 items-center gap-1.5 text-[15px] font-semibold ${INK}`}>
                            <span className="truncate">{skill.name}</span>
                            {skill.verifiedRating > 0 && <BadgeCheck aria-label="Verified" className="size-4 shrink-0 text-[#0167F6]" />}
                          </span>
                          <span className="order-last col-span-2 flex items-center gap-2.5 md:order-none md:col-span-1">
                            {wasTested ? (
                              <>
                                <Bar score={score} tone={skill.verifiedRating > 0 ? undefined : 'bg-[#E0782F]'} label={`${skill.name} ${score} out of 10${savedPct !== null ? `, ${savedPct} percent` : ''}`} className="flex-1" />
                                <strong className={`shrink-0 tabular-nums ${INK}`}>{score}/10</strong>
                                {savedPct !== null && (
                                  <span className={`shrink-0 rounded-full px-2 py-0.5 text-[12px] font-bold tabular-nums ${skill.verifiedRating > 0 ? 'bg-[#E3F5EE] text-[#0B5E41]' : 'bg-[#FFF3E0] text-[#8A3F06]'}`}>
                                    {savedPct}%
                                  </span>
                                )}
                              </>
                            ) : (
                              <span className={MUTED}>Not tested yet</span>
                            )}
                          </span>
                          <span className={`hidden md:block ${MUTED}`}>{skill.testedAt ? formatShortDate(skill.testedAt) : '—'}</span>
                          <span className={`order-last col-span-2 text-[14px] md:order-none md:col-span-1 md:text-[15px] ${BODY}`}>{jobsLine(skill.name, wasTested ? score : 0, jobs)}</span>
                          <span className="flex items-center justify-end gap-3 justify-self-end">
                            {skill.lastLaunchId ? (
                              <button
                                type="button"
                                onClick={() => setResultLaunchId(skill.lastLaunchId)}
                                className="text-[13.5px] font-semibold text-[#1B2B55] underline decoration-[#C9D1E3] underline-offset-4 hover:text-[#0167F6]"
                              >
                                Result
                              </button>
                            ) : null}
                            <TestButton short name={skill.name} info={skill} onTest={() => open(skill.name)} goToTab={goToTab} label={skill.retakeAt ? `${skill.name} test opens again on ${formatShortDate(skill.retakeAt)}` : `${wasTested ? 'Retake' : 'Take'} ${skill.name} test`} className={`${LINK} text-[15px]`}>
                              {skill.retakeAt ? `Retake on ${formatShortDate(skill.retakeAt)}` : wasTested ? 'Retake' : 'Take test'}
                            </TestButton>
                          </span>
                        </li>
                      );
                    })}
                  </ul>
                </>
              )}
            </section>

            {selfRated.length > 0 && (
              <section aria-labelledby="self" className={`${CARD} flex flex-col gap-3.5 p-5`}>
                <div className="flex flex-col gap-0.5">
                  <h2 id="self" className="m-0 text-[16px]">
                    <span className={`${HEADING_FONT} font-bold ${INK}`}>Self-rated</span>
                  </h2>
                  <span className={MUTED}>No test for these yet. Recruiters see them marked “self-rated”.</span>
                  {profile?.skillsLockedUntil && (
                    <span className="text-[14px] font-semibold text-[#8A3F06]">You can change these ratings again on {formatShortDate(profile.skillsLockedUntil)}.</span>
                  )}
                </div>
                {saveError && (
                  <p role="alert" className="m-0 text-[14px] font-medium text-[#B42318]">
                    {saveError}
                  </p>
                )}
                <ul className="m-0 flex list-none flex-wrap gap-2.5 p-0">
                  {selfRated.map((skill) => (
                    <li key={skill.name} className="flex items-center gap-3 rounded-[12px] border border-dashed border-[#9AA6C8] bg-[#FBFCFF] px-3.5 py-2.5">
                      <span className="flex flex-col">
                        <span className={`font-semibold ${INK}`}>{skill.name}</span>
                        <span className={`text-[12.5px] ${MUTED}`}>{skill.technical ? 'Test coming soon' : 'No test for this skill'}</span>
                      </span>
                      <span className="flex items-center gap-1.5">
                        <Dropdown id={`self-${skill.name}`} ariaLabel={`Your rating for ${skill.name}`} size="sm" value={String(skill.rating || 1)} onChange={(value) => saveRating(skill.name, value)} options={RATINGS} disabled={Boolean(saving) || Boolean(profile?.skillsLockedUntil)} className="w-[68px]" />
                        <span className={MUTED}>/10</span>
                      </span>
                    </li>
                  ))}
                </ul>
              </section>
            )}
          </div>

          <div className="flex min-w-0 flex-[1_1_320px] flex-col gap-4">
            <section aria-labelledby="new-test" className={`${CARD} flex flex-col gap-3 p-5`}>
              <h2 id="new-test" className="m-0 text-[16px]">
                <span className={`${HEADING_FONT} font-bold ${INK}`}>Test a new skill</span>
              </h2>
              <div
                onKeyDown={(event) => {
                  if (event.key === 'Enter' && !event.defaultPrevented && search.trim()) {
                    event.preventDefault();
                    open(search.trim());
                    setSearch('');
                  }
                }}
              >
                <label htmlFor="new-skill" className="sr-only">
                  Search skills
                </label>
                <ComboInput
                  id="new-skill"
                  value={search}
                  onChange={setSearch}
                  onPick={(name) => {
                    open(name);
                    setSearch('');
                  }}
                  suggestions={SKILL_NAMES}
                  clean={cleanSkill}
                  placeholder="e.g. Tableau, React, Tally"
                  maxLength={60}
                />
              </div>
              {suggestions.length > 0 && (
                <>
                  <span className={MUTED}>Asked for in open jobs</span>
                  <ul className="m-0 flex list-none flex-col gap-2 p-0">
                    {suggestions.map((item) => (
                      <li key={item.name}>
                        <button type="button" onClick={() => open(item.name)} className="flex w-full items-center justify-between gap-2.5 rounded-[12px] border border-[#E1E5F2] bg-white px-3.5 py-3 text-left hover:border-[#6378F9] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0167F6]">
                          <span className="flex flex-col">
                            <span className={`font-semibold ${INK}`}>{item.name}</span>
                            <span className={`text-[13.5px] ${MUTED}`}>
                              In {item.count} job{item.count === 1 ? '' : 's'}
                            </span>
                          </span>
                          <span className="font-semibold text-[#0167F6]">Take test</span>
                        </button>
                      </li>
                    ))}
                  </ul>
                </>
              )}
            </section>

            <section aria-labelledby="how" className={`${CARD} flex flex-col gap-2.5 p-5`}>
              <h2 id="how" className="m-0 text-[16px]">
                <span className={`${HEADING_FONT} font-bold ${INK}`}>How scores work</span>
              </h2>
              <ul className={`m-0 flex list-disc flex-col gap-1.5 pl-[18px] ${BODY}`}>
                <li>10 multiple-choice questions per skill, some with code</li>
                <li>Answer all 10 within 30 minutes to submit</li>
                <li>8 right answers = a score of 8/10</li>
                <li>{PASS_MARK} or more right marks the skill as verified</li>
                <li>A retake replaces your old score</li>
                <li>Each job sets the score it needs for every skill</li>
              </ul>
              <button type="button" onClick={() => goToTab?.('courses')} className={`${LINK} mt-1 inline-flex items-center gap-1.5 self-start`}>
                <GraduationCap aria-hidden="true" className="size-4" /> Learn before a test
              </button>
            </section>
          </div>
        </div>
      </div>

      {resultLaunchId && (
        <ProctoredResultView
          launchId={resultLaunchId}
          token={token}
          jobs={jobs}
          onClose={() => setResultLaunchId('')}
          onRetake={(skillName) => {
            setResultLaunchId('');
            open(skillName);
          }}
          onSynced={() => {
            void onFinished?.();
          }}
          onOpenJob={(job) => {
            setResultLaunchId('');
            onOpenJob?.(job);
          }}
          goToTab={(tab, options) => {
            setResultLaunchId('');
            goToTab?.(tab, options);
          }}
        />
      )}

      {proctorEnabled === false && test && (
        <TestRunner
          key={test.skill}
          test={test}
          previous={currentInfo?.testedAt || currentInfo?.verifiedRating > 0 ? scoreOf(current || currentInfo) : 0}
          testedAt={currentInfo?.testedAt || null}
          retakeAt={currentInfo?.retakeAt || null}
          retakeDays={currentInfo?.retakeDays ?? techSkills[0]?.retakeDays ?? 0}
          tries={currentInfo?.tries || null}
          learnUrl={currentInfo?.learnUrl || ''}
          token={token}
          jobs={jobs}
          sidebarExpanded={sidebarExpanded}
          onClose={() => setTest(null)}
          onFinished={onFinished}
          onOpenJob={(job) => {
            setTest(null);
            onOpenJob?.(job);
          }}
          goToTab={(tab, options) => {
            setTest(null);
            goToTab?.(tab, options);
          }}
        />
      )}
    </div>
  );
}
