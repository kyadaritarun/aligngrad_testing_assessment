import { useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Award,
  BadgeCheck,
  CalendarCheck,
  ChevronDown,
  Lock,
  ShieldCheck,
  SlidersHorizontal,
  Sparkles,
  UserCheck
} from 'lucide-react';
import ThemeToggle from '../../../components/ui/ThemeToggle';

function navigateSpa(path) {
  window.history.pushState({}, '', path);
  window.dispatchEvent(new PopStateEvent('popstate'));
}

const TOPIC_EXAMPLES = [
  {
    topic: 'Career Roadmap',
    audience: 'Final-year B.Tech / MCA students & Career switchers',
    example:
      '“I verified React (8/10) and SQL (7/10) on AlignGrad and want guidance prioritizing backend skills vs. cloud certifications over the next 8 weeks.”'
  },
  {
    topic: 'System Design',
    audience: 'SDE-1 / Final-year backend applicants',
    example:
      '“I built a rate-limited API project in Node.js + PostgreSQL and need feedback on caching boundaries, indexing, and scaling trade-offs.”'
  },
  {
    topic: 'Mock Technical Interviews',
    audience: 'Candidates preparing for technical interview rounds',
    example:
      '“Looking for a 45-minute realistic technical mock covering core problem solving, API design walkthroughs, and concise explanation clarity.”'
  },
  {
    topic: 'Resume & Portfolio Review',
    audience: 'Freshers preparing verified AlignGrad profiles',
    example:
      '“Want direct critique on which verified skills and demo projects to spotlight at the top of my portfolio for product startups.”'
  },
  {
    topic: 'Project Architecture',
    audience: 'Builders shipping full-stack capstone projects',
    example:
      '“Need clean architectural feedback on modular service structure, error handling, and database schema migrations in my repository.”'
  }
];

export default function MentorLandingPage({ theme, toggleTheme }) {
  const [activeTopicIdx, setActiveTopicIdx] = useState(0);
  const [openFaq, setOpenFaq] = useState(0);

  const selectedTopic = TOPIC_EXAMPLES[activeTopicIdx] || TOPIC_EXAMPLES[0];

  const capabilities = [
    {
      icon: Sparkles,
      title: 'Skill-Verified Context First',
      desc: 'Inspect each student’s AlignGrad verified skill test scores, education summary, and career goals before ever saying yes.'
    },
    {
      icon: Lock,
      title: 'Contact Hidden Until Accept',
      desc: 'Your email, phone, and LinkedIn never sit open on a public scrape list—they unlock only when you accept a request.'
    },
    {
      icon: SlidersHorizontal,
      title: 'Hard Mentee Slot Caps',
      desc: 'Set your exact maximum active mentee count (`maxMentees`) and toggle acceptingRequests off anytime work gets hectic.'
    },
    {
      icon: Award,
      title: 'Credentials Spotlighted',
      desc: 'Highlight degrees, organizations, years of industry experience, mentorship topics, and verified certificates cleanly.'
    }
  ];

  const timeline = [
    {
      step: '01',
      title: 'Verify email via 6-digit OTP & build your profile',
      desc: 'Enter your education, organization, experience, mentorship topics, session format, and optional certificates at /mentor/signup.'
    },
    {
      step: '02',
      title: 'Admin team verifies your mentor credentials',
      desc: 'Our review desk checks authenticity and approves your profile before listing you to students across the directory.'
    },
    {
      step: '03',
      title: 'Eligible students discover you by skill & career goal',
      desc: 'Only candidates with 70%+ completed profiles can browse mentors, filter by experience/topic, or match their career goals.'
    },
    {
      step: '04',
      title: 'Accept requests in your dashboard & guide 1:1',
      desc: 'Accepting a request sends a notification + email to the student and reveals direct email, phone, or LinkedIn contact details.'
    }
  ];

  const faqs = [
    {
      q: 'Who is eligible to apply as an AlignGrad Mentor?',
      a: 'Experienced software engineers, engineering managers, architects, educators, and senior hiring specialists with verifiable education, domain experience, and practical industry background.'
    },
    {
      q: 'How do I know candidates are serious before accepting?',
      a: 'Only students who have completed General Info and reached at least 70% profile completion unlock Find Mentors. Each mentorship request shows their written objective, topic, and verified skill ratings.'
    },
    {
      q: 'Is my email or phone number exposed to all students?',
      a: 'No. Directory browsing shows only your name, profession, organization, topics, education, languages, certifications, and slot availability. Direct contact unlocks exclusively for requests you mark Accepted.'
    },
    {
      q: 'What happens when my active mentee slots fill up?',
      a: 'Once your accepted mentees reach your configured maxMentees count, your directory listing automatically shows Full and disables incoming requests until a slot frees up or you raise your cap.'
    },
    {
      q: 'How will I know when a student sends a request?',
      a: 'You receive both an instant real-time notification badge inside your Mentor Dashboard (with notification bell alerts) and an email alert summarizing the student and their chosen topic.'
    }
  ];

  return (
    <div className="min-h-screen w-full bg-[#F9F8F6] text-[#0F172A] font-sans antialiased">
      {/* Top Bar */}
      <header className="sticky top-0 z-30 border-b border-[#E4E6EA] bg-[#F9F8F6]/90 backdrop-blur-md">
        <div className="mx-auto flex h-20 max-w-6xl items-center justify-between gap-4 px-4 sm:px-8">
          <div className="flex items-center gap-3.5">
            <a
              href="/"
              onClick={(e) => {
                e.preventDefault();
                navigateSpa('/');
              }}
              className="flex items-center gap-2"
            >
              <img
                alt="AlignGrad Logo"
                className="h-10 w-auto object-contain sm:h-11"
                src={theme === 'dark' ? '/a_g_logo_dark.webp' : '/a_g_logo.webp'}
              />
            </a>
            <span className="hidden rounded-[6px] border border-[#BFE0D8] bg-[#E3F1EE] px-2.5 py-0.5 text-[11px] font-bold uppercase tracking-wider text-[#023836] sm:inline-flex">
              Mentor Portal
            </span>
          </div>

          <nav className="hidden items-center gap-6 text-xs font-semibold text-[#475569] md:flex">
            <a href="#mentor-benefits" className="hover:text-[#023836] transition-colors">
              Why mentor
            </a>
            <a href="#mentor-topics" className="hover:text-[#023836] transition-colors">
              Topics
            </a>
            <a href="#mentor-flow" className="hover:text-[#023836] transition-colors">
              How it works
            </a>
            <a href="#mentor-faq" className="hover:text-[#023836] transition-colors">
              FAQs
            </a>
          </nav>

          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={() => navigateSpa('/')}
              className="hidden items-center gap-1 rounded-[8px] border border-[#D5D9E0] bg-white px-3 py-2 text-xs font-semibold text-[#334155] hover:bg-[#F4F8F6] cursor-pointer sm:inline-flex"
            >
              <ArrowLeft className="h-3.5 w-3.5 text-[#0F7A55]" />
              <span>Home</span>
            </button>
            <button
              type="button"
              onClick={() => navigateSpa('/mentor/login')}
              className="rounded-[8px] border border-[#D5D9E0] bg-white px-3.5 py-2 text-xs font-semibold text-[#023836] hover:bg-[#F4F8F6] cursor-pointer transition-colors"
            >
              Sign in
            </button>
            <button
              type="button"
              onClick={() => navigateSpa('/mentor/signup')}
              className="rounded-[8px] bg-[#023836] px-4 py-2 text-xs font-semibold text-white hover:bg-[#0F7A55] cursor-pointer transition-colors"
            >
              Become a Mentor
            </button>
            <ThemeToggle theme={theme} toggleTheme={toggleTheme} />
          </div>
        </div>
      </header>

      {/* Editorial Asymmetric Hero */}
      <section className="border-b border-[#E4E6EA] bg-white">
        <div className="mx-auto grid max-w-6xl items-center gap-10 px-4 py-12 sm:px-8 sm:py-16 lg:grid-cols-12">
          <div className="space-y-6 lg:col-span-6">
            <div className="inline-flex items-center gap-2 rounded-[6px] border border-[#BFE0D8] bg-[#E3F1EE] px-3 py-1 text-[11px] font-bold uppercase tracking-wider text-[#023836]">
              <span className="h-1.5 w-1.5 rounded-full bg-[#0F7A55]" />
              <span>Verified Industry Mentors</span>
            </div>

            <h1 className="text-3xl font-bold leading-[1.12] tracking-tight text-[#0F172A] sm:text-5xl">
              Turn Your Experience Into Someone’s{' '}
              <span className="text-[#0F7A55]">First Break.</span>
            </h1>

            <p className="max-w-xl text-sm leading-relaxed text-[#475569] sm:text-base">
              Guide motivated, skill-verified students toward engineering and product careers—with verified test context upfront and direct contact protected until you say yes.
            </p>

            <div className="flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={() => navigateSpa('/mentor/signup')}
                className="inline-flex items-center gap-2 rounded-[10px] bg-[#023836] px-6 py-3 text-sm font-semibold text-white hover:bg-[#0F7A55] cursor-pointer transition-colors shadow-xs"
              >
                <span>Apply as Mentor</span>
                <ArrowRight className="h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={() => navigateSpa('/mentor/login')}
                className="inline-flex items-center gap-2 rounded-[10px] border border-[#D5D9E0] bg-white px-5 py-3 text-sm font-semibold text-[#023836] hover:bg-[#F4F8F6] cursor-pointer transition-colors"
              >
                <span>Mentor Sign in</span>
              </button>
            </div>

            {/* Crisp Proof Strip */}
            <div className="grid grid-cols-3 divide-x divide-[#E4E6EA] border-t border-[#EEF0F3] pt-5">
              <div className="pr-3">
                <div className="text-sm font-bold text-[#023836]">1:1 Sessions</div>
                <div className="mt-0.5 text-xs text-[#64748B]">Online or flexible</div>
              </div>
              <div className="px-3">
                <div className="text-sm font-bold text-[#023836]">Admin Vetted</div>
                <div className="mt-0.5 text-xs text-[#64748B]">OTP + credential check</div>
              </div>
              <div className="pl-3">
                <div className="text-sm font-bold text-[#023836]">Consent First</div>
                <div className="mt-0.5 text-xs text-[#64748B]">Contact locked till accept</div>
              </div>
            </div>
          </div>

          {/* Right Studio Photo + Flush Dark Pine Editorial Strip */}
          <div className="lg:col-span-6">
            <div className="overflow-hidden rounded-2xl border border-[#E4E6EA] bg-white shadow-lg">
              <img
                src="/mentor_hero_session.jpg"
                alt="Senior engineer mentoring a recent graduate over laptop"
                className="h-[280px] w-full object-cover object-top sm:h-[330px]"
              />
              <div className="grid grid-cols-1 divide-y divide-white/10 bg-[#023836] px-5 py-4 text-white sm:grid-cols-3 sm:divide-x sm:divide-y-0">
                <div className="pb-3 sm:pb-0 sm:pr-4">
                  <div className="flex items-center gap-1.5 text-xs font-bold text-emerald-200">
                    <ShieldCheck className="h-3.5 w-3.5 shrink-0 text-emerald-300" />
                    <span>Verified Skills</span>
                  </div>
                  <p className="mt-0.5 text-[11px] text-emerald-100/80">See test scores first</p>
                </div>
                <div className="py-3 sm:px-4 sm:py-0">
                  <div className="flex items-center gap-1.5 text-xs font-bold text-emerald-200">
                    <Lock className="h-3.5 w-3.5 shrink-0 text-emerald-300" />
                    <span>Private Contact</span>
                  </div>
                  <p className="mt-0.5 text-[11px] text-emerald-100/80">Unlocks on Accept</p>
                </div>
                <div className="pt-3 sm:pl-4 sm:pt-0">
                  <div className="flex items-center gap-1.5 text-xs font-bold text-emerald-200">
                    <SlidersHorizontal className="h-3.5 w-3.5 shrink-0 text-emerald-300" />
                    <span>Your Capacity</span>
                  </div>
                  <p className="mt-0.5 text-[11px] text-emerald-100/80">Cap active mentees</p>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      <main className="mx-auto max-w-6xl space-y-16 px-4 py-14 sm:px-8 sm:py-16">
        {/* Asymmetric Left-Intro + 2x2 Bento Features */}
        <section id="mentor-benefits" className="grid gap-8 lg:grid-cols-12">
          <div className="space-y-4 lg:col-span-4">
            <span className="inline-block text-[11px] font-bold uppercase tracking-widest text-[#0F7A55]">
              Why Mentor Here
            </span>
            <h2 className="text-2xl font-bold leading-snug text-[#0F172A] sm:text-3xl">
              Built Around Your Time, Not Noise.
            </h2>
            <p className="text-sm leading-relaxed text-[#475569]">
              Instead of unfiltered cold messages, AlignGrad puts verified candidate skills, career goals, and strict mentee capacity limits at the center of your workspace.
            </p>
            <button
              type="button"
              onClick={() => navigateSpa('/mentor/signup')}
              className="inline-flex items-center gap-1.5 text-sm font-bold text-[#0F7A55] hover:underline cursor-pointer pt-1"
            >
              <span>Create mentor profile</span>
              <ArrowRight className="h-4 w-4" />
            </button>
          </div>

          <div className="grid gap-4 sm:grid-cols-2 lg:col-span-8">
            {capabilities.map((cap) => {
              const Icon = cap.icon;
              return (
                <article
                  key={cap.title}
                  className="flex flex-col gap-3 rounded-xl border border-[#E4E6EA] bg-white p-6 shadow-2xs transition-colors hover:border-[#0F7A55]/40"
                >
                  <div className="flex h-10 w-10 items-center justify-center rounded-[10px] border border-[#BFE0D8] bg-[#E3F1EE] text-[#0F7A55]">
                    <Icon className="h-5 w-5" />
                  </div>
                  <h3 className="text-base font-bold text-[#0F172A]">{cap.title}</h3>
                  <p className="text-xs leading-relaxed text-[#475569] sm:text-sm">{cap.desc}</p>
                </article>
              );
            })}
          </div>
        </section>

        {/* Deep Pine Interactive Topic Explorer */}
        <section
          id="mentor-topics"
          className="grid items-center gap-8 rounded-2xl bg-[#023836] p-6 text-white shadow-lg sm:p-10 lg:grid-cols-12"
        >
          <div className="space-y-4 lg:col-span-5">
            <div className="inline-flex items-center gap-2 rounded-[6px] bg-white/10 px-2.5 py-1 text-[11px] font-bold uppercase tracking-wider text-emerald-200">
              <UserCheck className="h-3.5 w-3.5" />
              <span>Mentorship Topics</span>
            </div>
            <h2 className="text-2xl font-bold leading-snug sm:text-3xl">
              Pick What You Love Teaching.
            </h2>
            <p className="text-xs leading-relaxed text-emerald-100/85 sm:text-sm">
              Select topics during onboarding—or customize your own—so only relevant candidates reach your queue.
            </p>
            <div className="flex flex-wrap gap-2 pt-1">
              {TOPIC_EXAMPLES.map((item, idx) => {
                const active = idx === activeTopicIdx;
                return (
                  <button
                    key={item.topic}
                    type="button"
                    aria-pressed={active}
                    onClick={() => setActiveTopicIdx(idx)}
                    className={`rounded-[8px] px-3 py-1.5 text-xs font-semibold transition-colors cursor-pointer ${
                      active
                        ? 'bg-[#0F7A55] text-white ring-2 ring-emerald-300/60'
                        : 'bg-white/10 text-emerald-100 hover:bg-white/20'
                    }`}
                  >
                    {item.topic}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="lg:col-span-7">
            <div className="rounded-xl border border-white/15 bg-white/8 p-5 sm:p-6 backdrop-blur-xs space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/10 pb-3">
                <div>
                  <div className="text-[11px] font-bold uppercase tracking-wider text-emerald-300">
                    Selected Focus
                  </div>
                  <div className="text-lg font-bold text-white">{selectedTopic.topic}</div>
                </div>
                <span className="rounded-[6px] bg-white/10 px-2.5 py-1 text-[11px] font-medium text-emerald-100">
                  {selectedTopic.audience}
                </span>
              </div>
              <div>
                <div className="text-[11px] font-semibold uppercase tracking-wider text-emerald-200/70">
                  Sample Student Request Note
                </div>
                <p className="mt-1.5 text-sm leading-relaxed text-emerald-50">{selectedTopic.example}</p>
              </div>
              <div className="pt-2 flex flex-wrap items-center justify-between gap-3">
                <span className="inline-flex items-center gap-1.5 text-xs text-emerald-200">
                  <CalendarCheck className="h-4 w-4 text-emerald-300" />
                  <span>You choose Accept or Decline with an optional note</span>
                </span>
                <button
                  type="button"
                  onClick={() => navigateSpa('/mentor/signup')}
                  className="inline-flex items-center gap-1.5 rounded-[8px] bg-white px-4 py-2 text-xs font-bold text-[#023836] hover:bg-emerald-50 cursor-pointer transition-colors"
                >
                  <span>Start Setup</span>
                  <ArrowRight className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>
          </div>
        </section>

        {/* Vertical Timeline Onboarding Flow */}
        <section id="mentor-flow" className="rounded-2xl border border-[#E4E6EA] bg-white p-6 shadow-2xs sm:p-10">
          <div className="grid gap-8 lg:grid-cols-12">
            <div className="space-y-3 lg:col-span-4">
              <span className="inline-block text-[11px] font-bold uppercase tracking-widest text-[#0F7A55]">
                Onboarding Track
              </span>
              <h2 className="text-2xl font-bold text-[#0F172A] sm:text-3xl">From Application to First Mentee</h2>
              <p className="text-sm leading-relaxed text-[#475569]">
                Four straightforward checkpoints keep the mentor directory high-trust for students and effortless to run for busy professionals.
              </p>
            </div>

            <ol className="m-0 flex list-none flex-col gap-5 border-l-2 border-[#E3F1EE] pl-6 lg:col-span-8">
              {timeline.map((item) => (
                <li key={item.step} className="relative space-y-1">
                  <span
                    aria-hidden="true"
                    className="absolute -left-[33px] top-0.5 flex h-5 w-5 items-center justify-center rounded-full bg-[#023836] text-[10px] font-bold text-white ring-4 ring-white"
                  >
                    {item.step}
                  </span>
                  <h3 className="text-sm font-bold text-[#0F172A] sm:text-base">{item.title}</h3>
                  <p className="text-xs leading-relaxed text-[#475569] sm:text-sm">{item.desc}</p>
                </li>
              ))}
            </ol>
          </div>
        </section>

        {/* Split Sidebar + Unified Single-Column FAQ */}
        <section id="mentor-faq" className="grid gap-8 lg:grid-cols-12">
          <div className="space-y-4 lg:col-span-4">
            <h2 className="text-2xl font-bold text-[#0F172A] sm:text-3xl">Common Questions</h2>
            <p className="text-sm text-[#475569]">
              Practical details on verification, privacy, slot management, and dashboard alerts.
            </p>
            <div className="rounded-xl border border-[#BFE0D8] bg-[#E3F1EE]/60 p-5 space-y-3">
              <div className="flex items-center gap-2 text-xs font-bold text-[#023836]">
                <BadgeCheck className="h-4 w-4 text-[#0F7A55]" />
                <span>Already an AlignGrad Mentor?</span>
              </div>
              <p className="text-xs text-[#334155] leading-relaxed">
                Sign in to review pending requests, check candidate skill scores, and update your mentee slots.
              </p>
              <button
                type="button"
                onClick={() => navigateSpa('/mentor/login')}
                className="inline-flex items-center gap-1.5 rounded-[8px] bg-[#023836] px-4 py-2 text-xs font-semibold text-white hover:bg-[#0F7A55] cursor-pointer transition-colors"
              >
                <span>Open Mentor Sign In</span>
                <ArrowRight className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>

          <div className="lg:col-span-8">
            <div className="divide-y divide-[#E4E6EA] rounded-2xl border border-[#E4E6EA] bg-white shadow-2xs">
              {faqs.map((item, idx) => {
                const open = openFaq === idx;
                return (
                  <div key={item.q}>
                    <button
                      type="button"
                      aria-expanded={open}
                      onClick={() => setOpenFaq((prev) => (prev === idx ? null : idx))}
                      className="flex w-full items-center justify-between gap-4 px-6 py-4 text-left hover:bg-[#F9F8F6] cursor-pointer transition-colors"
                    >
                      <span className="text-sm font-semibold text-[#0F172A]">{item.q}</span>
                      <ChevronDown
                        className={`h-4 w-4 shrink-0 text-[#0F7A55] transition-transform duration-200 ${open ? 'rotate-180' : ''}`}
                      />
                    </button>
                    {open ? (
                      <div className="px-6 pb-5 text-xs leading-relaxed text-[#475569] sm:text-sm">
                        {item.a}
                      </div>
                    ) : null}
                  </div>
                );
              })}
            </div>
          </div>
        </section>

        {/* Crisp Footer Bar */}
        <footer className="flex flex-col items-center justify-between gap-4 border-t border-[#E4E6EA] pt-8 text-xs text-[#64748B] sm:flex-row">
          <span>© {new Date().getFullYear()} AlignGrad · Verified Industry Mentorship</span>
          <div className="flex flex-wrap items-center gap-5 font-semibold text-[#334155]">
            <button type="button" onClick={() => navigateSpa('/mentor/signup')} className="hover:text-[#0F7A55] cursor-pointer">
              Apply as Mentor
            </button>
            <button type="button" onClick={() => navigateSpa('/mentor/login')} className="hover:text-[#0F7A55] cursor-pointer">
              Sign in
            </button>
            <button type="button" onClick={() => navigateSpa('/candidate/login')} className="hover:text-[#0F7A55] cursor-pointer">
              Candidate Portal
            </button>
            <button type="button" onClick={() => navigateSpa('/recruiter/login')} className="hover:text-[#0F7A55] cursor-pointer">
              Recruiter Hub
            </button>
          </div>
        </footer>
      </main>
    </div>
  );
}
