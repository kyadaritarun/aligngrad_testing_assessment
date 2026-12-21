import { useEffect, useState } from 'react';
import { Search } from 'lucide-react';
import { BODY, CARD, HEADING_FONT, INK, MUTED, PAGE, PRIMARY, SECONDARY, fieldClass } from '../profile/profileTheme';
import { ErrorBanner, Spinner } from '../profile/ui';
import { skillGaps } from '../tests/testsData';
import CourseCoverIllustration from './CourseCoverIllustration';
import CoursePlayer from './CoursePlayer';
import { request, teaches } from './learnData';

const same = (a, b) => a.toLowerCase() === b.toLowerCase();

const skillChip = (on) =>
  `inline-flex h-9 shrink-0 items-center rounded-full border px-3.5 text-[13.5px] font-semibold transition-colors ${
    on
      ? 'border-transparent bg-[linear-gradient(135deg,#0E1B3D_0%,#1E3A8A_60%,#5B3FD0_100%)] text-white'
      : 'border-[#C9D1E3] bg-white text-[#1B2B55] hover:border-[#6378F9]'
  }`;

const categoryPill = (on) =>
  `inline-flex h-9 shrink-0 items-center rounded-full border px-3.5 text-[13.5px] font-semibold transition-colors ${
    on
      ? 'border-[#0167F6] bg-[#0167F6] text-white shadow-[0_4px_12px_-4px_rgba(1,103,246,0.5)]'
      : 'border-[#C9D1E3] bg-white text-[#1B2B55] hover:border-[#6378F9]'
  }`;

/**
 * Candidate Learn page (design: editorial video course grid with topic covers,
 * category pills, skill-gap recommendations, search, and course player).
 */
export default function LearnPage({ profile, jobs = [], token, focus, onTakeTest }) {
  const [courses, setCourses] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [search, setSearch] = useState('');
  const [category, setCategory] = useState('All');
  const [skill, setSkill] = useState(focus?.skill || '');
  const [handledFocus, setHandledFocus] = useState(focus);
  const [openId, setOpenId] = useState(null);

  if (focus !== handledFocus) {
    setHandledFocus(focus);
    setSkill(focus?.skill || '');
    setOpenId(null);
  }

  const load = async () => {
    setLoading(true);
    const { data, error: failed } = await request('/courses', { token }, 'The courses couldn’t be loaded. Try again.');
    setError(failed || '');
    if (data) setCourses(data.courses || []);
    setLoading(false);
  };

  useEffect(() => {
    const timer = setTimeout(load, 0);
    return () => clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const gaps = skillGaps(jobs, profile?.skills || []);
  const pills = skill && !gaps.some((gap) => same(gap.name, skill)) ? [{ name: skill }, ...gaps] : gaps;
  const active = pills.find((pill) => same(pill.name, skill)) || pills[0] || null;
  const categories = ['All', ...new Set(courses.map((course) => course.category).filter(Boolean))];
  const query = search.trim().toLowerCase();
  const shown = courses
    .filter((course) => category === 'All' || course.category === category)
    .filter((course) => !query || [course.title, course.description, course.category, ...(course.tags || [])].join(' ').toLowerCase().includes(query))
    .map((course) => ({ ...course, picked: Boolean(active) && teaches(course, active.name) }))
    .sort((a, b) => b.picked - a.picked);
  const noneForSkill = active && courses.length > 0 && !courses.some((course) => teaches(course, active.name));

  const openCourse = (id) => {
    setOpenId(id);
    window.scrollTo({ top: 0 });
  };

  if (openId) return <CoursePlayer courseId={openId} token={token} onBack={() => openCourse(null)} />;

  return (
    <div className={PAGE}>
      <div className="mx-auto flex w-full max-w-[1240px] flex-col gap-6">
        <header className="flex flex-wrap items-end justify-between gap-4">
          <div className="flex flex-col gap-1">
            <h1 className="m-0 text-[28px] leading-tight">
              <span className={`${HEADING_FONT} font-bold ${INK}`}>Learn</span>
            </h1>
            <p className={`m-0 text-[15px] ${MUTED}`}>
              {pills.length
                ? 'Courses picked for the skills you need to raise. Retake the test when you’re ready.'
                : 'Video courses on AlignGrad. Learn at your own pace.'}
            </p>
          </div>

          {courses.length > 0 && (
            <label className="relative w-full sm:w-72">
              <span className="sr-only">Search courses</span>
              <Search aria-hidden="true" className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-[#475373]" />
              <input
                type="search"
                value={search}
                onChange={(event) => setSearch(event.target.value)}
                placeholder="Search courses"
                className={fieldClass(false, 'h-10 bg-white pl-9 shadow-[0_1px_2px_rgba(14,27,61,0.04)]')}
              />
            </label>
          )}
        </header>

        {pills.length > 0 && (
          <div role="group" aria-label="Skill" className="flex flex-wrap gap-2">
            {pills.map((pill) => (
              <button key={pill.name} type="button" aria-pressed={pill === active} onClick={() => setSkill(pill.name)} className={skillChip(pill === active)}>
                {pill.name}
                {pill.need > 0 && ` · ${pill.score || '—'} → ${pill.need}`}
              </button>
            ))}
          </div>
        )}

        {active?.need > 0 && (
          <div className="flex flex-wrap items-center justify-between gap-4 rounded-[14px] border border-[#FED7AA] bg-[#FFF1E8] px-5 py-[18px]">
            <span className="flex min-w-0 flex-col">
              <span className="text-[16px] font-bold text-[#9A3412]">
                {active.name} {active.score || '—'} → {active.need}
              </span>
              <span className={BODY}>
                Reaching {active.need} opens {active.opens}
                {active.more > 0 && ` and ${active.more} more`}.
              </span>
            </span>
            <button
              type="button"
              onClick={() => onTakeTest?.({ skillName: active.name, need: active.need, opens: active.opens })}
              className="inline-flex h-10 items-center rounded-[10px] border border-[#FED7AA] bg-white px-4 font-semibold text-[#9A3412] hover:border-[#9A3412]"
            >
              Ready? {active.score > 0 ? 'Retake' : 'Take'} the {active.name} test
            </button>
          </div>
        )}

        {focus?.unlock && focus.skill && (
          <p role="status" className="m-0 rounded-[12px] bg-[#FFF3E0] px-4 py-3 font-semibold text-[#8A3F06]">
            Watch one full {focus.skill} video to unlock your last {focus.skill} test.
          </p>
        )}

        <section aria-labelledby="videos" className="flex flex-col gap-5">
          <div className="flex flex-wrap items-end justify-between gap-3 border-b border-[#E1E5F2] pb-3.5">
            <div className="flex flex-col gap-0.5">
              <h2 id="videos" className="m-0 text-[18px] leading-snug">
                <span className={`${HEADING_FONT} font-bold ${INK}`}>Video lessons</span>
              </h2>
              <span className={`text-[13.5px] ${MUTED}`}>On AlignGrad, at your own pace</span>
            </div>

            {categories.length > 2 && (
              <div role="group" aria-label="Category" className="flex flex-wrap gap-2">
                {categories.map((item) => (
                  <button
                    key={item}
                    type="button"
                    aria-pressed={category === item}
                    onClick={() => setCategory(item)}
                    className={categoryPill(category === item)}
                  >
                    {item === 'All' ? 'All courses' : item}
                  </button>
                ))}
              </div>
            )}
          </div>

          {noneForSkill && <p className={`m-0 ${BODY}`}>There’s no course for {active.name} yet.</p>}

          {loading ? (
            <div className={`flex items-center gap-2 ${MUTED}`}>
              <Spinner /> Loading courses…
            </div>
          ) : error ? (
            <div className="flex flex-col items-start gap-3">
              <ErrorBanner message={error} />
              <button type="button" onClick={load} className={`${SECONDARY} h-10 px-4`}>
                Try again
              </button>
            </div>
          ) : courses.length === 0 ? (
            <p className={`m-0 ${CARD} px-5 py-4 ${BODY}`}>No courses have been published yet.</p>
          ) : shown.length === 0 ? (
            <p className={`m-0 ${BODY}`}>No courses match your search.</p>
          ) : (
            <div className="grid grid-cols-1 gap-5 md:grid-cols-2 lg:grid-cols-3">
              {shown.map((course) => (
                <article
                  key={course.id}
                  className={`${CARD} group flex flex-col gap-3.5 p-4 transition-all duration-200 hover:border-[#6378F9] hover:shadow-[0_14px_30px_-18px_rgba(1,103,246,0.3)]`}
                >
                  <button
                    type="button"
                    onClick={() => openCourse(course.id)}
                    aria-label={`Open ${course.title}`}
                    className="block w-full cursor-pointer rounded-[12px] border-0 bg-transparent p-0 text-left focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0167F6]"
                  >
                    <CourseCoverIllustration course={course} pickedLabel={course.picked ? active.name : ''} />
                  </button>

                  <div className="flex flex-1 flex-col gap-2">
                    <h3 className="m-0 text-[16.5px] leading-snug">
                      <span className={`${HEADING_FONT} font-bold ${INK}`}>{course.title}</span>
                    </h3>
                    <p className={`m-0 line-clamp-3 text-[13.5px] leading-relaxed ${MUTED}`}>{course.description}</p>
                    {course.tags?.length > 0 && (
                      <ul aria-label="Skills" className="m-0 mt-1 flex list-none flex-wrap gap-1.5 p-0">
                        {course.tags.slice(0, 3).map((tag) => (
                          <li key={tag} className="rounded-full bg-[#E8EEFF] px-2.5 py-0.5 text-[12px] font-semibold text-[#0B3FA8]">
                            {tag}
                          </li>
                        ))}
                        {course.tags.length > 3 && <li className={`px-1 py-0.5 text-[12px] font-semibold ${MUTED}`}>+{course.tags.length - 3}</li>}
                      </ul>
                    )}
                  </div>

                  <div className="mt-auto flex items-center justify-between gap-3 border-t border-[#EEF0F6] pt-3.5">
                    <span className={`text-[13.5px] font-medium ${MUTED}`}>
                      {course.lessonCount} lesson{course.lessonCount === 1 ? '' : 's'}
                    </span>
                    <button type="button" onClick={() => openCourse(course.id)} className={`${PRIMARY} h-9 px-4 text-[13.5px]`}>
                      Start learning
                    </button>
                  </div>
                </article>
              ))}
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
