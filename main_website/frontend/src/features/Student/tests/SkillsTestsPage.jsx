import { useCallback, useEffect, useRef, useState } from 'react';
import { BadgeCheck, GraduationCap } from 'lucide-react';
import { apiFetch, userMessage } from '../../../services/apiClient';
import { analyzeSkillSearch, classifySkill, isKnownSkillOrKeyword } from '../../../utils/skillMatcher';
import { cleanSkill } from '../profile/profileRules';
import { BODY, CARD, HEADING_FONT, INK, LINK, MUTED, PAGE, PRIMARY, SECONDARY } from '../profile/profileTheme';
import { ComboInput, Dropdown, ErrorBanner, Spinner } from '../profile/ui';
import ProctoredResultView from './ProctoredResultView';
import TestRunner from './TestRunner';
import { PASS_MARK, SKILL_NAMES, TEST_MINUTES, formatShortDate, jobsLine, savedPercentOf, scoreOf, skillGaps, splitSkills, suggestedSkills, unlockFor } from './testsData';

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

function actionButtonClass({ wasTested = false, triesState, compact = false } = {}) {
  const size = compact ? 'h-8 px-3 text-[12.5px]' : 'h-9 px-3.5 text-[13.5px]';
  const base = `inline-flex ${size} shrink-0 cursor-pointer items-center justify-center whitespace-nowrap rounded-[9px] font-semibold transition-all focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0167F6] active:translate-y-px disabled:cursor-not-allowed disabled:opacity-55`;
  if (triesState === 'learnMore' || triesState === 'needsVideo') {
    return `${base} border border-[#C9D1E3] bg-[#F8FAFF] text-[#1B2B55] shadow-[0_1px_2px_rgba(14,27,61,0.06)] hover:border-[#6378F9] hover:bg-white hover:text-[#0E1B3D]`;
  }
  if (wasTested) {
    return `${base} border border-[#C9D1E3] bg-white text-[#0E1B3D] shadow-[0_1px_2px_rgba(14,27,61,0.08)] hover:border-[#0167F6] hover:bg-[#F4F6FE] hover:text-[#0167F6]`;
  }
  return `${base} border border-[#0167F6] bg-[#0167F6] text-white shadow-[0_4px_12px_-4px_rgba(1,103,246,0.75)] hover:border-[#0052C8] hover:bg-[#0052C8]`;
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
  questionCount = 10,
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
  const [newSkillError, setNewSkillError] = useState('');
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
  const totalQuestions = proctorEnabled && Number(questionCount) > 0 ? Number(questionCount) : 10;
  const passQuestions = Math.ceil((totalQuestions * (PASS_MARK * 10)) / 100);
  const exampleRight = Math.round((totalQuestions * 8) / 10);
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
      <div className="mx-auto flex w-full max-w-[1340px] flex-col gap-6">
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

        <div className="grid grid-cols-1 items-start gap-6 xl:grid-cols-[minmax(0,1fr)_316px]">
          <div className="flex min-w-0 flex-col gap-6">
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
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#EEF0F6] px-6 py-4">
                <div className="flex flex-col gap-0.5">
                  <h2 id="tested" className="m-0 text-[16px]">
                    <span className={`${HEADING_FONT} font-bold ${INK}`}>Skills with a test</span>
                  </h2>
                  {testable.length > 0 && (
                    <span className={`text-[13px] ${MUTED}`}>
                      {counts.verified} of {counts.all} verified · 70% (7/10) or higher to verify
                    </span>
                  )}
                </div>
                {testable.length > 0 && (
                  <div role="group" aria-label="Show" className="inline-flex flex-wrap gap-1 rounded-[12px] border border-[#E1E5F2] bg-[#F8FAFF] p-1">
                    {FILTERS.map((item) => {
                      const on = filter === item.id;
                      return (
                        <button
                          key={item.id}
                          type="button"
                          aria-pressed={on}
                          onClick={() => setFilter(item.id)}
                          className={`inline-flex h-8 items-center gap-1.5 rounded-[8px] px-3 text-[13px] font-semibold transition-all ${on ? 'bg-white text-[#0E1B3D] shadow-[0_1px_3px_rgba(14,27,61,0.12)]' : 'text-[#475373] hover:text-[#0E1B3D]'}`}
                        >
                          {item.label}
                          <span className={`rounded-full px-1.5 py-0.5 text-[11px] font-bold leading-none tabular-nums ${on ? 'bg-[#E8EEFF] text-[#0167F6]' : 'bg-[#EEF1F8] text-[#475373]'}`}>{counts[item.id]}</span>
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>
              {loading && (techSkills.length === 0 || proctorEnabled === null) ? (
                <div className={`flex items-center gap-2.5 px-6 py-6 ${BODY}`} role="status">
                  <Spinner className="size-5 text-[#0167F6]" /> Loading your skills…
                </div>
              ) : techSkillsError && testable.length === 0 ? (
                <div className="p-6">
                  <ErrorBanner message={techSkillsError} onRetry={onRetryTechSkills} />
                </div>
              ) : testable.length === 0 ? (
                <p className={`m-0 px-6 py-6 ${BODY}`}>
                  {skills.length === 0
                    ? 'No skills added in your profile yet. Add skills on Your Profile or pick one under “Test a new skill”.'
                    : 'None of your skills has a test yet. Pick one under “Test a new skill”.'}
                </p>
              ) : rows.length === 0 ? (
                <p className={`m-0 px-6 py-6 ${BODY}`}>No skills match this filter.</p>
              ) : (
                <>
                  {/* Desktop semantic table */}
                  <div className="hidden overflow-x-auto md:block">
                    <table className="w-full border-collapse text-left">
                      <thead>
                        <tr className={`border-b border-[#E6EAF5] bg-[#F8FAFF] text-[11.5px] font-bold uppercase tracking-[0.06em] ${MUTED}`}>
                          <th scope="col" className="py-3 pl-6 pr-3">Skill</th>
                          <th scope="col" className="px-3 py-3">Score</th>
                          <th scope="col" className="px-3 py-3 whitespace-nowrap">Tested</th>
                          <th scope="col" className="px-3 py-3 whitespace-nowrap">Jobs</th>
                          <th scope="col" className="px-3 py-3 text-center whitespace-nowrap">Result</th>
                          <th scope="col" className="py-3 pl-3 pr-6 text-right whitespace-nowrap">Action</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[#EEF0F6]">
                        {rows.map((skill) => {
                          const score = scoreOf(skill);
                          const wasTested = tested.includes(skill);
                          const isVerified = skill.verifiedRating > 0;
                          const jobStatus = jobsLine(skill.name, wasTested ? score : 0, jobs);
                          const hasNeed = jobStatus.includes('need');
                          const meetsBar = jobStatus.startsWith('Meets');
                          const actionBtnClass = actionButtonClass({ wasTested, triesState: skill?.tries?.state });
                          return (
                            <tr key={skill.name} className="transition-colors hover:bg-[#FAFBFD]">
                              <td className="py-3.5 pl-6 pr-3 align-middle">
                                <div className="flex items-center gap-2">
                                  <span className={`text-[14.5px] font-semibold leading-snug ${INK}`}>{skill.name}</span>
                                  {isVerified && (
                                    <BadgeCheck aria-label="Verified" className="size-4 shrink-0 text-[#0167F6]" />
                                  )}
                                </div>
                              </td>
                              <td className="px-3 py-3.5 align-middle">
                                {wasTested ? (
                                  <div className="flex items-center gap-2.5">
                                    <Bar
                                      score={score}
                                      tone={isVerified ? undefined : 'bg-[#E0782F]'}
                                      label={`${skill.name} ${score} out of 10`}
                                      className="w-24 shrink-0 lg:w-28"
                                    />
                                    <strong className={`shrink-0 text-[14px] font-bold tabular-nums ${INK}`}>{score}/10</strong>
                                  </div>
                                ) : (
                                  <span className="inline-flex items-center rounded-full bg-[#F1F4FA] px-2.5 py-0.5 text-[12px] font-medium text-[#64748B]">
                                    Not tested
                                  </span>
                                )}
                              </td>
                              <td className={`px-3 py-3.5 align-middle text-[13.5px] tabular-nums whitespace-nowrap ${skill.testedAt ? MUTED : 'text-[#94A3B8]'}`}>
                                {skill.testedAt ? formatShortDate(skill.testedAt) : '—'}
                              </td>
                              <td className="px-3 py-3.5 align-middle whitespace-nowrap">
                                <span
                                  className={`text-[13.5px] font-medium ${
                                    meetsBar
                                      ? 'text-[#0B5E41]'
                                      : hasNeed
                                        ? 'text-[#1B2B55]'
                                        : 'text-[#64748B]'
                                  }`}
                                >
                                  {jobStatus}
                                </span>
                              </td>
                              <td className="px-3 py-3.5 text-center align-middle whitespace-nowrap">
                                {skill.lastLaunchId ? (
                                  <button
                                    type="button"
                                    onClick={() => setResultLaunchId(skill.lastLaunchId)}
                                    className="inline-flex h-9 cursor-pointer items-center justify-center whitespace-nowrap rounded-[9px] border border-[#C9D1E3] bg-[#F4F6FE] px-3.5 text-[13.5px] font-semibold text-[#0B3FA8] shadow-[0_1px_2px_rgba(14,27,61,0.06)] transition-all hover:border-[#0167F6] hover:bg-[#E8EEFF] active:translate-y-px focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0167F6]"
                                  >
                                    View result
                                  </button>
                                ) : (
                                  <span className="text-[13.5px] text-[#CBD5E1]">—</span>
                                )}
                              </td>
                              <td className="py-3.5 pl-3 pr-6 text-right align-middle whitespace-nowrap">
                                <TestButton
                                  short
                                  name={skill.name}
                                  info={skill}
                                  onTest={() => open(skill.name)}
                                  goToTab={goToTab}
                                  label={skill.retakeAt ? `${skill.name} test opens again on ${formatShortDate(skill.retakeAt)}` : `${wasTested ? 'Retake' : 'Take'} ${skill.name} test`}
                                  className={actionBtnClass}
                                >
                                  {skill.retakeAt ? `Retake ${formatShortDate(skill.retakeAt)}` : wasTested ? 'Retake' : 'Take test'}
                                </TestButton>
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>

                  {/* Mobile stacked cards */}
                  <ul className="m-0 list-none divide-y divide-[#EEF0F6] p-0 md:hidden">
                    {rows.map((skill) => {
                      const score = scoreOf(skill);
                      const wasTested = tested.includes(skill);
                      const isVerified = skill.verifiedRating > 0;
                      return (
                        <li key={skill.name} className="flex flex-col gap-2.5 px-4 py-3.5">
                          <div className="flex items-center justify-between gap-2">
                            <span className={`flex min-w-0 items-center gap-1.5 text-[15px] font-semibold ${INK}`}>
                              <span className="truncate">{skill.name}</span>
                              {isVerified && <BadgeCheck aria-label="Verified" className="size-4 shrink-0 text-[#0167F6]" />}
                            </span>
                            <span className={`text-[12.5px] ${MUTED}`}>{skill.testedAt ? formatShortDate(skill.testedAt) : ''}</span>
                          </div>
                          <div className="flex items-center gap-2.5">
                            {wasTested ? (
                              <>
                                <Bar score={score} tone={isVerified ? undefined : 'bg-[#E0782F]'} label={`${skill.name} ${score} out of 10`} className="flex-1" />
                                <strong className={`shrink-0 tabular-nums ${INK}`}>{score}/10</strong>
                              </>
                            ) : (
                              <span className="inline-flex items-center rounded-full bg-[#F1F4FA] px-2.5 py-0.5 text-[12px] font-medium text-[#64748B]">Not tested</span>
                            )}
                          </div>
                          <div className="flex flex-wrap items-center justify-between gap-2 pt-0.5">
                            <span className={`text-[13.5px] ${MUTED}`}>{jobsLine(skill.name, wasTested ? score : 0, jobs)}</span>
                            <div className="flex items-center gap-2">
                              {skill.lastLaunchId && (
                                <button
                                  type="button"
                                  onClick={() => setResultLaunchId(skill.lastLaunchId)}
                                  className="inline-flex h-8 cursor-pointer items-center rounded-[9px] border border-[#C9D1E3] bg-[#F4F6FE] px-3 text-[12.5px] font-semibold text-[#0B3FA8] shadow-[0_1px_2px_rgba(14,27,61,0.06)] hover:border-[#0167F6] hover:bg-[#E8EEFF]"
                                >
                                  View result
                                </button>
                              )}
                              <TestButton
                                short
                                name={skill.name}
                                info={skill}
                                onTest={() => open(skill.name)}
                                goToTab={goToTab}
                                label={skill.retakeAt ? `${skill.name} test opens again on ${formatShortDate(skill.retakeAt)}` : `${wasTested ? 'Retake' : 'Take'} ${skill.name} test`}
                                className={actionButtonClass({ wasTested, triesState: skill?.tries?.state, compact: true })}
                              >
                                {skill.retakeAt ? `Retake ${formatShortDate(skill.retakeAt)}` : wasTested ? 'Retake' : 'Take test'}
                              </TestButton>
                            </div>
                          </div>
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
                  <span className={MUTED}>Soft &amp; non-technical skills (Communication, Sales &amp; Marketing, etc.) — rated 1 to 10. Showcase communication skills with your Profile Intro Video.</span>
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
                        <span className={`text-[12.5px] ${MUTED}`}>
                          {skill.soft
                            ? 'Soft skill · self-rated'
                            : skill.nonTechnical
                              ? 'Non-technical · self-rated'
                              : skill.technical
                                ? 'Test coming soon'
                                : 'Non-technical · self-rated'}
                        </span>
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

          <div className="flex min-w-0 flex-col gap-4">
            <section aria-labelledby="new-test" className={`${CARD} flex flex-col gap-3 p-5`}>
              <h2 id="new-test" className="m-0 text-[16px]">
                <span className={`${HEADING_FONT} font-bold ${INK}`}>Test a new skill</span>
              </h2>
              <div
                onKeyDown={async (event) => {
                  if (event.key === 'Enter' && !event.defaultPrevented && search.trim()) {
                    event.preventDefault();
                    const analyzed = analyzeSkillSearch(search.trim(), []);
                    if (analyzed.isJunk) {
                      setNewSkillError('Enter a real technical skill name (for example Java, SQL, Excel, or React).');
                      return;
                    }
                    if (analyzed.didYouMean) {
                      setNewSkillError(`“${analyzed.clean}” looks like a typo. Did you mean “${analyzed.didYouMean}”?`);
                      return;
                    }
                    const target = analyzed.exactMatch?.skill || analyzed.clean;
                    if (analyzed.exactMatch || isKnownSkillOrKeyword(target)) {
                      const cat = analyzed.exactMatch?.category || classifySkill(target);
                      if (cat !== 'technical') {
                        setNewSkillError(
                          `${target} is a ${cat === 'soft' ? 'soft skill' : 'non-technical skill'} — self-rate it in Your Profile or under Self-rated instead of taking a technical exam.`
                        );
                        return;
                      }
                      setNewSkillError('');
                      open(target);
                      setSearch('');
                      return;
                    }
                    if (token) {
                      try {
                        const res = await apiFetch('/student/skills/validate', {
                          method: 'POST',
                          token,
                          json: { skillName: target }
                        });
                        const data = await res.json().catch(() => null);
                        if (res.ok && data) {
                          if (!data.valid) {
                            setNewSkillError(data.reason || `“${target}” is not a recognized skill.`);
                            return;
                          }
                          if (data.category !== 'technical') {
                            setNewSkillError(
                              `${data.normalized || target} is a ${data.category === 'soft' ? 'soft skill' : 'non-technical skill'} — self-rate it in Your Profile or under Self-rated instead of taking a technical exam.`
                            );
                            return;
                          }
                          setNewSkillError('');
                          open(data.normalized || target);
                          setSearch('');
                          return;
                        }
                      } catch {
                        // Fall through to helpful prompt below if offline
                      }
                    }
                    setNewSkillError('Pick a recognized technical skill from suggestions or validate custom skills in Your Profile.');
                  }
                }}
              >
                <label htmlFor="new-skill" className="sr-only">
                  Search skills
                </label>
                <ComboInput
                  id="new-skill"
                  value={search}
                  onChange={(value) => {
                    setSearch(value);
                    setNewSkillError('');
                  }}
                  onPick={(name) => {
                    const target = cleanSkill(name).trim();
                    const cat = classifySkill(target);
                    if (cat !== 'technical') {
                      setNewSkillError(
                        `${target} is a ${cat === 'soft' ? 'soft skill' : 'non-technical skill'} — self-rate it in Your Profile or under Self-rated instead of taking a technical exam.`
                      );
                      return;
                    }
                    setNewSkillError('');
                    open(target);
                    setSearch('');
                  }}
                  suggestions={SKILL_NAMES}
                  clean={cleanSkill}
                  placeholder="e.g. React, Python, SQL"
                  maxLength={60}
                />
              </div>
              {newSkillError ? (
                <p role="alert" className="m-0 text-[13px] font-medium text-[#B42318]">
                  {newSkillError}
                </p>
              ) : null}
              {suggestions.length > 0 && (
                <>
                  <span className={MUTED}>Asked for in open jobs</span>
                  <ul className="m-0 flex list-none flex-col gap-2 p-0">
                    {suggestions.map((item) => (
                      <li key={item.name}>
                        <button type="button" onClick={() => open(item.name)} className="group flex w-full cursor-pointer items-center justify-between gap-2.5 rounded-[12px] border border-[#E1E5F2] bg-white px-3.5 py-3 text-left transition-colors hover:border-[#6378F9] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0167F6]">
                          <span className="flex flex-col">
                            <span className={`font-semibold ${INK}`}>{item.name}</span>
                            <span className={`text-[13.5px] ${MUTED}`}>
                              In {item.count} job{item.count === 1 ? '' : 's'}
                            </span>
                          </span>
                          <span className="inline-flex h-8 shrink-0 items-center rounded-[8px] bg-[#0167F6] px-3 text-[12.5px] font-semibold text-white shadow-[0_2px_6px_-2px_rgba(1,103,246,0.65)] transition-colors group-hover:bg-[#0052C8]">Take test</span>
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
                <li>{totalQuestions} multiple-choice questions per skill, some with code</li>
                <li>
                  {proctorEnabled
                    ? `Answer all ${totalQuestions} before submitting your proctored exam`
                    : `Answer all ${totalQuestions} within ${TEST_MINUTES} minutes to submit`}
                </li>
                <li>{exampleRight} right out of {totalQuestions} = a score of 8/10</li>
                <li>{passQuestions} or more right ({PASS_MARK * 10}% · {PASS_MARK}/10) marks the skill as verified</li>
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
