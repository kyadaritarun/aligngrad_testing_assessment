import { useMemo, useState } from 'react';
import {
  ArrowRight,
  Award,
  CheckCircle2,
  Clock,
  Inbox,
  MessageSquare,
  PieChart as PieChartIcon,
  ShieldCheck,
  TrendingUp,
  UserCheck,
  Users
} from 'lucide-react';

const DONUT_RADIUS = 52;
const DONUT_CIRCUMFERENCE = 2 * Math.PI * DONUT_RADIUS;
const TOPIC_COLORS = ['#0167F6', '#7B3FD0', '#0F7A55', '#B45309', '#6378F9', '#B42FB8'];

const CARD =
  'rounded-[16px] border border-[#E1E5F2] dark:border-outline-variant bg-white dark:bg-surface-container-lowest shadow-[0_1px_2px_rgba(14,27,61,0.04),0_8px_24px_-18px_rgba(14,27,61,0.25)]';
const INK = 'text-[#0E1B3D] dark:text-heading';
const MUTED = 'text-[#475373] dark:text-slate-400';
const GRADIENT_X = 'bg-[linear-gradient(90deg,#0167F6_0%,#6378F9_60%,#B386F9_85%,#FA91FD_100%)]';

function formatShortDate(d) {
  if (!d) return '—';
  try {
    return new Date(d).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' });
  } catch {
    return '—';
  }
}

function initialsOf(name) {
  const parts = String(name || '')
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  if (parts.length >= 2) return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return 'S';
}

function formatResponseTime(requests) {
  const diffsMs = (requests || [])
    .filter((r) => r?.respondedAt && r?.createdAt)
    .map((r) => new Date(r.respondedAt).getTime() - new Date(r.createdAt).getTime())
    .filter((ms) => Number.isFinite(ms) && ms >= 0);

  if (diffsMs.length === 0) return 'No replies yet';
  const avgHrs = diffsMs.reduce((s, v) => s + v, 0) / diffsMs.length / 3600000;
  if (avgHrs < 1) return '< 1 hr avg';
  if (avgHrs < 24) return `${avgHrs.toFixed(1)} hrs avg`;
  const days = Math.round(avgHrs / 24);
  return `${days} day${days === 1 ? '' : 's'} avg`;
}

function buildTopicDonutData(requests, configuredTopics) {
  const countsMap = new Map();
  for (const t of configuredTopics || []) {
    countsMap.set(t, 0);
  }
  for (const reqRow of requests || []) {
    const topic = reqRow?.topic || 'General Mentorship';
    countsMap.set(topic, (countsMap.get(topic) || 0) + 1);
  }

  const totalRequests = [...countsMap.values()].reduce((s, v) => s + v, 0);
  const sorted = [...countsMap.entries()]
    .map(([topic, count]) => ({ topic, count }))
    .sort((a, b) => b.count - a.count || a.topic.localeCompare(b.topic));

  const topTopics = sorted.slice(0, 5);
  const overflow = sorted.slice(5).reduce((s, x) => s + x.count, 0);
  if (overflow > 0) {
    topTopics.push({ topic: 'Other topics', count: overflow });
  }

  const segments = topTopics.map((item, idx) => ({
    key: item.topic,
    label: item.topic,
    value: item.count,
    color: item.count > 0 ? TOPIC_COLORS[idx % TOPIC_COLORS.length] : '#C9D1E3',
    pct: totalRequests > 0 ? Math.round((item.count / totalRequests) * 100) : 0
  }));

  const drawable = segments
    .filter((s) => s.value > 0 && totalRequests > 0)
    .reduce((acc, s) => {
      const dashLength = (s.value / totalRequests) * DONUT_CIRCUMFERENCE;
      const offset = acc.length ? acc[acc.length - 1].nextOffset : 0;
      return [
        ...acc,
        {
          ...s,
          dashArray: `${dashLength} ${Math.max(0, DONUT_CIRCUMFERENCE - dashLength)}`,
          dashOffset: offset,
          nextOffset: offset - dashLength
        }
      ];
    }, []);

  return { segments, drawable, totalRequests };
}

function buildRecentMonths(requests) {
  const now = new Date();
  const buckets = [];
  const bucketMap = new Map();

  for (let i = 5; i >= 0; i -= 1) {
    const dt = new Date(now.getFullYear(), now.getMonth() - i, 1);
    const key = `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, '0')}`;
    const label = dt.toLocaleDateString('en-US', { month: 'short' });
    const entry = { key, label, count: 0 };
    buckets.push(entry);
    bucketMap.set(key, entry);
  }

  for (const r of requests || []) {
    if (!r?.createdAt) continue;
    const dt = new Date(r.createdAt);
    if (Number.isNaN(dt.getTime())) continue;
    const key = `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, '0')}`;
    if (bucketMap.has(key)) {
      bucketMap.get(key).count += 1;
    }
  }

  const rawMax = Math.max(0, ...buckets.map((b) => b.count));
  const yMax = Math.max(2, rawMax % 2 === 0 ? rawMax : rawMax + 1);

  const svgW = 440;
  const svgH = 172;
  const padLeft = 32;
  const padRight = 20;
  const padTop = 22;
  const padBottom = 28;
  const plotW = svgW - padLeft - padRight;
  const plotH = svgH - padTop - padBottom;
  const baselineY = padTop + plotH;

  const points = buckets.map((b, idx) => {
    const x = padLeft + (buckets.length > 1 ? (idx / (buckets.length - 1)) * plotW : plotW / 2);
    const y = baselineY - (b.count / yMax) * plotH;
    return { ...b, x: Number(x.toFixed(1)), y: Number(y.toFixed(1)) };
  });

  const linePath = points.reduce((acc, pt, idx) => {
    if (idx === 0) return `M ${pt.x} ${pt.y}`;
    const prev = points[idx - 1];
    const midX = Number(((prev.x + pt.x) / 2).toFixed(1));
    return `${acc} C ${midX} ${prev.y}, ${midX} ${pt.y}, ${pt.x} ${pt.y}`;
  }, '');

  const areaPath =
    points.length > 0
      ? `${linePath} L ${points[points.length - 1].x} ${baselineY} L ${points[0].x} ${baselineY} Z`
      : '';

  const yTicks = [0, yMax / 2, yMax].map((val) => ({
    val,
    y: Number((baselineY - (val / yMax) * plotH).toFixed(1))
  }));

  return {
    buckets,
    maxCount: rawMax,
    points,
    linePath,
    areaPath,
    yTicks,
    svgW,
    svgH,
    padLeft,
    padRight,
    padTop,
    baselineY
  };
}

function computeProfileChecklist(profile) {
  const p = profile || {};
  const checks = [
    {
      label: 'Headline & Mentoring Bio',
      done: Boolean(String(p.mentorshipBio || '').trim().length >= 15)
    },
    {
      label: 'Mentorship Topics Added',
      done: Array.isArray(p.mentorshipTopics) && p.mentorshipTopics.length > 0
    },
    {
      label: 'Education History',
      done: Array.isArray(p.education) && p.education.length > 0
    },
    {
      label: 'Skills or Certifications',
      done: (Array.isArray(p.skills) && p.skills.length > 0) || (Array.isArray(p.certifications) && p.certifications.length > 0)
    },
    {
      label: 'Target Audience & Languages',
      done:
        Array.isArray(p.targetAudience) &&
        p.targetAudience.length > 0 &&
        Array.isArray(p.languages) &&
        p.languages.length > 0
    }
  ];
  const completed = checks.filter((c) => c.done).length;
  const percent = Math.round((completed / checks.length) * 100);
  const missingCount = checks.length - completed;
  return { checks, completed, total: checks.length, percent, missingCount };
}

export default function MentorDashboardView({
  profile,
  stats,
  requests = [],
  mentees = [],
  onNavigate,
  onOpenRequestFilter,
  onOpenChat,
  onOpenAction
}) {
  const [hoveredTopic, setHoveredTopic] = useState(null);
  const [hoveredMonthKey, setHoveredMonthKey] = useState(null);

  const summary = useMemo(() => {
    const accepted = requests.filter((r) => r.status === 'ACCEPTED').length;
    const pending = requests.filter((r) => r.status === 'PENDING').length;
    const completed = requests.filter((r) => r.status === 'COMPLETED').length;
    const declined = requests.filter((r) => r.status === 'DECLINED').length;
    const responded = accepted + completed + declined;
    const acceptanceRate = responded > 0 ? Math.round(((accepted + completed) / responded) * 100) : null;
    const avgResponse = formatResponseTime(requests);
    return { accepted, pending, completed, declined, acceptanceRate, avgResponse };
  }, [requests]);

  const topicDonut = useMemo(
    () => buildTopicDonutData(requests, profile?.mentorshipTopics),
    [requests, profile?.mentorshipTopics]
  );

  const monthlyActivity = useMemo(() => buildRecentMonths(requests), [requests]);
  const readiness = useMemo(() => computeProfileChecklist(profile), [profile]);

  const maxMentees = Math.max(1, Number(stats?.maxMentees) || 5);
  const activeCount = Number(stats?.activeMenteesCount) || 0;
  const capacityPct = Math.min(100, Math.round((activeCount / maxMentees) * 100));
  const unreadTotal = Number(stats?.unreadMessagesCount) || 0;

  const pendingList = useMemo(() => requests.filter((r) => r.status === 'PENDING').slice(0, 3), [requests]);
  const activeTopicSlice = hoveredTopic ? topicDonut.segments.find((s) => s.key === hoveredTopic) : null;
  const activeMonthPoint = hoveredMonthKey
    ? monthlyActivity.points.find((p) => p.key === hoveredMonthKey)
    : null;
  const isLive = profile?.verificationStatus === 'APPROVED' && profile?.acceptingRequests;

  const metrics = [
    {
      key: 'inbox',
      label: '1:1 Chat Inbox',
      value: unreadTotal,
      note: unreadTotal > 0 ? 'Unread messages' : `${activeCount} active chat${activeCount === 1 ? '' : 's'}`,
      icon: MessageSquare,
      color: '#0167F6',
      bg: '#E8EEFF',
      onClick: () => onNavigate?.('mentees')
    },
    {
      key: 'capacity',
      label: 'Active Mentees',
      value: `${activeCount}/${maxMentees}`,
      note: `${stats.availableSlots} open slot${stats.availableSlots === 1 ? '' : 's'} left`,
      icon: UserCheck,
      color: '#7B3FD0',
      bg: '#F1ECFF',
      onClick: () => onNavigate?.('mentees')
    },
    {
      key: 'pending',
      label: 'Pending Requests',
      value: stats.pendingCount,
      note: summary.avgResponse,
      icon: Inbox,
      color: '#B45309',
      bg: '#FFF3E0',
      onClick: () => onOpenRequestFilter?.('PENDING')
    },
    {
      key: 'completed',
      label: 'Completed',
      value: summary.completed,
      note: summary.acceptanceRate !== null ? `${summary.acceptanceRate}% acceptance` : `${stats.totalRequests} lifetime`,
      icon: Award,
      color: '#0F7A55',
      bg: '#E3F5EE',
      onClick: () => onOpenRequestFilter?.('ALL')
    }
  ];

  // Single clearest action prompt for the mentor right now (mirrors Student Dashboard hero banner).
  const nextStep = (() => {
    if (stats.pendingCount > 0) {
      return {
        title: `Review ${stats.pendingCount} pending mentorship request${stats.pendingCount === 1 ? '' : 's'}`,
        text: 'Students are waiting for your acceptance so you can unlock 1:1 sessions and messaging.',
        primary: { label: 'Review requests', onClick: () => onOpenRequestFilter?.('PENDING') },
        secondary: { label: 'Open active mentees', onClick: () => onNavigate?.('mentees') }
      };
    }
    if (unreadTotal > 0) {
      return {
        title: `Reply to ${unreadTotal} unread mentee message${unreadTotal === 1 ? '' : 's'}`,
        text: 'Jump into your 1:1 chat workspace to respond to your mentees and schedule sessions.',
        primary: { label: 'Open 1:1 chats', onClick: () => onNavigate?.('mentees') },
        secondary: { label: 'View requests', onClick: () => onOpenRequestFilter?.('ALL') }
      };
    }
    if (readiness.missingCount > 0) {
      return {
        title: `Finish your mentor profile (${readiness.percent}% complete)`,
        text: `${readiness.missingCount} item${readiness.missingCount === 1 ? '' : 's'} left to strengthen how students discover you in the directory.`,
        primary: { label: 'Complete profile', onClick: () => onNavigate?.('profile') },
        secondary: { label: 'Open active mentees', onClick: () => onNavigate?.('mentees') }
      };
    }
    return {
      title: `Your profile is live · ${stats.availableSlots} slot${stats.availableSlots === 1 ? '' : 's'} open`,
      text: 'Your mentor listing is active for students aligned with your topics and experience.',
      primary: { label: 'Open 1:1 chats', onClick: () => onNavigate?.('mentees') },
      secondary: { label: 'Edit profile', onClick: () => onNavigate?.('profile') }
    };
  })();

  const ringPct = readiness.percent;

  return (
    <div className="space-y-6">
      {/* Row 1: Top Metric Tiles (Student Dashboard Top-Bar Accent Style) */}
      <section aria-label="Mentorship summary metrics" className="grid grid-cols-2 gap-3.5 lg:grid-cols-4">
        {metrics.map((m) => {
          const Icon = m.icon;
          return (
            <button
              key={m.key}
              type="button"
              onClick={m.onClick}
              className={`${CARD} group relative flex flex-col items-start gap-1.5 overflow-hidden p-4 sm:p-5 text-left transition-shadow hover:shadow-[0_14px_30px_-18px_rgba(14,27,61,0.45)] cursor-pointer`}
            >
              <span aria-hidden="true" className="absolute inset-x-0 top-0 h-1" style={{ background: m.color }} />
              <span className="flex w-full items-center justify-between gap-2">
                <span className="text-[13px] font-semibold text-[#1B2B55] dark:text-slate-300">{m.label}</span>
                <span
                  aria-hidden="true"
                  className="flex size-8 items-center justify-center rounded-[9px]"
                  style={{ background: m.bg, color: m.color }}
                >
                  <Icon className="size-4" />
                </span>
              </span>
              <span className={`font-headline text-[28px] font-bold leading-none ${INK}`}>{m.value}</span>
              <span className={`text-[13px] ${MUTED}`}>{m.note}</span>
            </button>
          );
        })}
      </section>

      {/* Main 2-Zone Layout matching Student Dashboard */}
      <div className="grid lg:grid-cols-12 gap-6 items-start">
        {/* Left Main Zone (8 cols) */}
        <div className="lg:col-span-8 flex flex-col gap-6 min-w-0">
          {/* Dark Navy -> Violet "Your Next Step" Hero Card */}
          <section
            aria-labelledby="mentor-next-step"
            className="relative flex flex-wrap items-center gap-5 overflow-hidden rounded-[16px] bg-[linear-gradient(120deg,#0E1B3D_0%,#1E3A8A_48%,#5B3FD0_100%)] p-6 text-white shadow-[0_20px_40px_-24px_rgba(30,58,138,0.9)]"
          >
            <span aria-hidden="true" className="pointer-events-none absolute -right-16 -top-20 size-56 rounded-full bg-[#FA91FD]/25 blur-3xl" />
            <div className="relative flex min-w-0 flex-[1_1_300px] flex-col gap-1.5">
              <span className="text-[12px] font-bold uppercase tracking-[0.06em] text-[#C7D3FB]">Your next step</span>
              <h2 id="mentor-next-step" className="m-0 text-[20px] sm:text-[22px] leading-tight font-bold text-white">
                {nextStep.title}
              </h2>
              <p className="m-0 text-[14.5px] text-[#E2E8FF]">{nextStep.text}</p>
            </div>
            <div className="relative flex flex-wrap gap-2.5">
              <button
                type="button"
                onClick={nextStep.primary.onClick}
                className="inline-flex h-11 items-center rounded-[10px] bg-white px-[18px] text-[14px] font-semibold text-[#1E3A8A] hover:bg-[#EEF2FF] cursor-pointer transition-colors"
              >
                {nextStep.primary.label}
              </button>
              <button
                type="button"
                onClick={nextStep.secondary.onClick}
                className="inline-flex h-11 items-center rounded-[10px] border border-[#C7D3FB] px-[18px] text-[14px] font-semibold text-white hover:bg-white/10 cursor-pointer transition-colors"
              >
                {nextStep.secondary.label}
              </button>
            </div>
          </section>

          {/* Visual Analytics Grid: Donut Topic Breakdown + 6-Month Line Graph */}
          <div className="grid md:grid-cols-12 gap-5 items-stretch">
            {/* Requests by Topic Donut/Pie Chart */}
            <section className={`md:col-span-5 ${CARD} p-5 flex flex-col justify-between gap-4`}>
              <div className="flex items-start justify-between gap-2">
                <div>
                  <h2 className={`text-[16px] font-bold flex items-center gap-2 ${INK}`}>
                    <PieChartIcon className="w-4 h-4 text-[#0167F6]" />
                    <span>Requests by topic</span>
                  </h2>
                  <p className={`text-[12.5px] mt-0.5 ${MUTED}`}>Share across requested topics</p>
                </div>
                <span className="rounded-full bg-[#E8EEFF] px-2.5 py-0.5 text-[11.5px] font-bold text-[#0B3FA8] shrink-0">
                  {topicDonut.segments.length}
                </span>
              </div>

              {topicDonut.segments.length === 0 ? (
                <div className="py-8 text-center space-y-2 my-auto">
                  <p className={`text-xs ${MUTED}`}>Add mentorship topics to track student interest.</p>
                  <button
                    type="button"
                    onClick={() => onNavigate?.('profile')}
                    className="text-xs font-semibold text-[#0167F6] hover:underline cursor-pointer"
                  >
                    Add topics →
                  </button>
                </div>
              ) : (
                <div className="flex flex-col items-center gap-4 my-auto">
                  <div className="relative w-36 h-36 shrink-0 flex items-center justify-center">
                    <svg viewBox="0 0 150 150" className="w-full h-full -rotate-90" role="img" aria-label="Mentorship topics donut chart">
                      <circle cx="75" cy="75" r={DONUT_RADIUS} fill="none" stroke="#E8EEFF" strokeWidth="18" />
                      {topicDonut.drawable.map((seg) => (
                        <circle
                          key={seg.key}
                          cx="75"
                          cy="75"
                          r={DONUT_RADIUS}
                          fill="none"
                          stroke={seg.color}
                          strokeWidth={hoveredTopic === seg.key ? 22 : 18}
                          strokeDasharray={seg.dashArray}
                          strokeDashoffset={seg.dashOffset}
                          strokeLinecap="butt"
                          className="transition-all duration-200 cursor-pointer"
                          onMouseEnter={() => setHoveredTopic(seg.key)}
                          onMouseLeave={() => setHoveredTopic(null)}
                        />
                      ))}
                    </svg>
                    <div className="absolute inset-0 flex flex-col items-center justify-center text-center pointer-events-none px-3">
                      <span className={`text-xl font-extrabold leading-none ${INK}`}>
                        {activeTopicSlice ? `${activeTopicSlice.pct}%` : topicDonut.totalRequests}
                      </span>
                      <span className={`text-[11px] font-semibold mt-1 truncate max-w-[88px] ${MUTED}`}>
                        {activeTopicSlice
                          ? activeTopicSlice.label
                          : topicDonut.totalRequests === 1
                            ? 'Request'
                            : 'Requests'}
                      </span>
                    </div>
                  </div>

                  <div className="w-full space-y-1.5">
                    {topicDonut.segments.map((seg) => (
                      <div
                        key={seg.key}
                        onMouseEnter={() => setHoveredTopic(seg.key)}
                        onMouseLeave={() => setHoveredTopic(null)}
                        className={`flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-[10px] border text-xs transition-colors ${
                          hoveredTopic === seg.key
                            ? 'border-[#6378F9] bg-[#F4F6FE] dark:bg-surface-container'
                            : 'border-[#E1E5F2] dark:border-outline-variant/70'
                        }`}
                      >
                        <div className="flex items-center gap-2 min-w-0">
                          <span className="w-2.5 h-2.5 rounded-full shrink-0" style={{ backgroundColor: seg.color }} />
                          <span className={`font-semibold truncate ${INK}`} title={seg.label}>
                            {seg.label}
                          </span>
                        </div>
                        <div className="flex items-center gap-2 shrink-0 tabular-nums">
                          <span className={`font-bold ${INK}`}>{seg.value}</span>
                          <span className={`text-[11px] w-8 text-right ${MUTED}`}>{seg.pct}%</span>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </section>

            {/* 6-Month Request Trend Area/Line Graph */}
            <section className={`md:col-span-7 ${CARD} p-5 flex flex-col justify-between gap-4`}>
              <div className="flex items-start justify-between gap-2">
                <div>
                  <h2 className={`text-[16px] font-bold flex items-center gap-2 ${INK}`}>
                    <TrendingUp className="w-4 h-4 text-[#0167F6]" />
                    <span>6-month request trend</span>
                  </h2>
                  <p className={`text-[12.5px] mt-0.5 ${MUTED}`}>Monthly mentorship volume over time</p>
                </div>
                <span className="rounded-full bg-[#E8EEFF] px-2.5 py-0.5 text-[11.5px] font-bold text-[#0B3FA8] shrink-0">
                  {activeMonthPoint
                    ? `${activeMonthPoint.label}: ${activeMonthPoint.count}`
                    : `${requests.length} lifetime`}
                </span>
              </div>

              <div className="rounded-[12px] border border-[#E1E5F2] dark:border-outline-variant/70 bg-[#FBFCFF] dark:bg-background px-2.5 py-2 my-auto">
                <svg
                  viewBox={`0 0 ${monthlyActivity.svgW} ${monthlyActivity.svgH}`}
                  className="w-full h-44 overflow-visible"
                  role="img"
                  aria-label="6-month mentorship request trend line graph"
                >
                  <defs>
                    <linearGradient id="mentorTrendFill" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stopColor="#0167F6" stopOpacity="0.22" />
                      <stop offset="65%" stopColor="#6378F9" stopOpacity="0.08" />
                      <stop offset="100%" stopColor="#FA91FD" stopOpacity="0.0" />
                    </linearGradient>
                    <linearGradient id="mentorTrendStroke" x1="0" y1="0" x2="1" y2="0">
                      <stop offset="0%" stopColor="#0167F6" />
                      <stop offset="70%" stopColor="#6378F9" />
                      <stop offset="100%" stopColor="#7B3FD0" />
                    </linearGradient>
                  </defs>

                  {monthlyActivity.yTicks.map((tick) => (
                    <g key={tick.val}>
                      <line
                        x1={monthlyActivity.padLeft}
                        y1={tick.y}
                        x2={monthlyActivity.svgW - monthlyActivity.padRight}
                        y2={tick.y}
                        stroke="#E1E5F2"
                        strokeDasharray={tick.val === 0 ? undefined : '4 4'}
                        strokeWidth="1"
                      />
                      <text
                        x={monthlyActivity.padLeft - 8}
                        y={tick.y + 3.5}
                        textAnchor="end"
                        fontSize="11"
                        fontWeight="600"
                        fill="#475373"
                      >
                        {tick.val}
                      </text>
                    </g>
                  ))}

                  {monthlyActivity.areaPath ? (
                    <path d={monthlyActivity.areaPath} fill="url(#mentorTrendFill)" />
                  ) : null}

                  {monthlyActivity.linePath ? (
                    <path
                      d={monthlyActivity.linePath}
                      fill="none"
                      stroke="url(#mentorTrendStroke)"
                      strokeWidth="2.75"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    />
                  ) : null}

                  {monthlyActivity.points.map((pt) => {
                    const isHovered = hoveredMonthKey === pt.key;
                    return (
                      <g
                        key={pt.key}
                        className="cursor-pointer"
                        onMouseEnter={() => setHoveredMonthKey(pt.key)}
                        onMouseLeave={() => setHoveredMonthKey(null)}
                      >
                        {isHovered ? (
                          <line
                            x1={pt.x}
                            y1={monthlyActivity.padTop}
                            x2={pt.x}
                            y2={monthlyActivity.baselineY}
                            stroke="#6378F9"
                            strokeOpacity="0.45"
                            strokeDasharray="3 3"
                            strokeWidth="1.25"
                          />
                        ) : null}
                        <circle cx={pt.x} cy={pt.y} r="15" fill="transparent" />
                        <circle
                          cx={pt.x}
                          cy={pt.y}
                          r={isHovered ? 6 : pt.count > 0 ? 4.5 : 3.5}
                          fill={isHovered || pt.count > 0 ? '#0167F6' : '#FFFFFF'}
                          stroke="#0167F6"
                          strokeWidth="2"
                        />
                        {isHovered || pt.count > 0 ? (
                          <text x={pt.x} y={pt.y - 10} textAnchor="middle" fontSize="11" fontWeight="700" fill="#0E1B3D">
                            {pt.count}
                          </text>
                        ) : null}
                        <text
                          x={pt.x}
                          y={monthlyActivity.baselineY + 18}
                          textAnchor="middle"
                          fontSize="11"
                          fontWeight={isHovered ? '700' : '600'}
                          fill={isHovered ? '#0167F6' : '#475373'}
                        >
                          {pt.label}
                        </text>
                      </g>
                    );
                  })}
                </svg>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div className="rounded-[12px] border border-[#E1E5F2] dark:border-outline-variant/70 bg-[#FBFCFF] dark:bg-background px-3.5 py-2.5">
                  <div className={`text-[12px] ${MUTED}`}>Completed</div>
                  <div className={`text-base font-bold mt-0.5 ${INK}`}>{summary.completed}</div>
                </div>
                <div className="rounded-[12px] border border-[#E1E5F2] dark:border-outline-variant/70 bg-[#FBFCFF] dark:bg-background px-3.5 py-2.5">
                  <div className={`text-[12px] ${MUTED}`}>Declined</div>
                  <div className={`text-base font-bold mt-0.5 ${INK}`}>{summary.declined}</div>
                </div>
              </div>
            </section>
          </div>

          {/* Recent Mentorship Activity Card */}
          <section className={`${CARD} flex flex-col overflow-hidden`}>
            <div className="flex flex-wrap items-center justify-between gap-3 px-5 pb-3 pt-[18px]">
              <h2 className={`m-0 text-[16.5px] font-bold flex items-center gap-2 ${INK}`}>
                <Users className="w-4 h-4 text-[#0167F6]" />
                <span>Active mentees &amp; requests</span>
              </h2>
              <button
                type="button"
                onClick={() => onNavigate?.('mentees')}
                className="inline-flex items-center gap-1 text-[13.5px] font-semibold text-[#0167F6] hover:text-[#0052C8] hover:underline cursor-pointer"
              >
                <span>See all</span>
                <ArrowRight className="w-4 h-4" />
              </button>
            </div>

            {pendingList.length === 0 && mentees.length === 0 ? (
              <div className="border-t border-[#EEF0F6] dark:border-outline-variant px-5 py-6 flex flex-wrap items-center justify-between gap-3">
                <p className={`m-0 text-sm ${MUTED}`}>No active or pending mentorships yet.</p>
                <button
                  type="button"
                  onClick={() => onNavigate?.('profile')}
                  className="inline-flex h-9 items-center rounded-[10px] border border-[#C9D1E3] bg-white px-3 text-[13px] font-semibold text-[#0E1B3D] hover:bg-[#F4F6FE] cursor-pointer"
                >
                  Refine mentor profile
                </button>
              </div>
            ) : (
              <div className="divide-y divide-[#EEF0F6] dark:divide-outline-variant border-t border-[#EEF0F6] dark:border-outline-variant">
                {pendingList.map((reqRow) => (
                  <div
                    key={reqRow.id}
                    className="flex flex-wrap items-center justify-between gap-3 px-5 py-3.5 hover:bg-[#FBFCFF] dark:hover:bg-surface-container/50"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <span className="flex size-10 shrink-0 items-center justify-center rounded-[10px] bg-[#FFF3E0] text-[#B45309] text-xs font-bold">
                        {initialsOf(reqRow.student?.name)}
                      </span>
                      <div className="min-w-0">
                        <div className="flex items-center gap-2">
                          <span className={`text-[15px] font-semibold truncate ${INK}`}>{reqRow.student?.name}</span>
                          <span className="rounded-full bg-[#FFF3E0] px-2.5 py-0.5 text-[11px] font-bold text-[#B45309]">
                            Pending
                          </span>
                        </div>
                        <p className={`text-[13px] truncate ${MUTED}`}>
                          Topic: {reqRow.topic} · Requested {formatShortDate(reqRow.createdAt)}
                        </p>
                      </div>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <button
                        type="button"
                        onClick={() => onOpenAction?.(reqRow, 'ACCEPT')}
                        className="h-9 px-3 rounded-[10px] bg-[#0167F6] hover:bg-[#0052C8] text-white text-[13px] font-semibold cursor-pointer"
                      >
                        Accept
                      </button>
                      <button
                        type="button"
                        onClick={() => onOpenRequestFilter?.('PENDING')}
                        className="h-9 px-3 rounded-[10px] border border-[#C9D1E3] bg-white hover:bg-[#F4F6FE] text-[13px] font-semibold text-[#0E1B3D] cursor-pointer"
                      >
                        Review
                      </button>
                    </div>
                  </div>
                ))}

                {mentees.slice(0, 4).map((m) => (
                  <div
                    key={m.id}
                    className="flex flex-wrap items-center justify-between gap-3 px-5 py-3.5 hover:bg-[#FBFCFF] dark:hover:bg-surface-container/50"
                  >
                    <div className="flex items-center gap-3 min-w-0 flex-1">
                      <span className="flex size-10 shrink-0 items-center justify-center rounded-[10px] bg-[#E8EEFF] text-[#0167F6] text-xs font-bold overflow-hidden border border-[#C7D8FF]">
                        {m.student?.avatarUrl ? (
                          <img src={m.student.avatarUrl} alt={m.student.name} className="size-full object-cover" />
                        ) : (
                          initialsOf(m.student?.name)
                        )}
                      </span>
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-2">
                          <span className={`text-[15px] font-semibold truncate ${INK}`}>{m.student?.name}</span>
                          <span className="rounded-full bg-[#E3F5EE] px-2.5 py-0.5 text-[11px] font-bold text-[#0B5E41]">
                            Active
                          </span>
                          {m.unreadCount > 0 ? (
                            <span className="rounded-full bg-[#0167F6] px-2 py-0.5 text-[10.5px] font-bold text-white">
                              {m.unreadCount} new
                            </span>
                          ) : null}
                        </div>
                        <p className={`text-[13px] truncate ${MUTED}`}>
                          {m.lastMessage?.text
                            ? `${m.topic} · "${m.lastMessage.text}"`
                            : `${m.topic} · Accepted ${formatShortDate(m.respondedAt || m.createdAt)}`}
                        </p>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => onOpenChat?.(m)}
                      className="inline-flex h-9 items-center gap-1.5 rounded-[10px] bg-[#0167F6] hover:bg-[#0052C8] px-3.5 text-[13px] font-semibold text-white cursor-pointer shrink-0 shadow-[0_6px_16px_-8px_rgba(1,103,246,0.7)]"
                    >
                      <MessageSquare className="w-3.5 h-3.5" />
                      <span>Message</span>
                    </button>
                  </div>
                ))}
              </div>
            )}
          </section>
        </div>

        {/* Right Rail (4 cols — Conic Progress Ring + Capacity/Directory Card matching Student Aside) */}
        <aside className="lg:col-span-4 flex flex-col gap-5">
          {/* Conic Ring Profile Readiness Card (matches Student Dashboard's Finish your profile card) */}
          <button
            type="button"
            onClick={() => onNavigate?.('profile')}
            className={`${CARD} flex items-center gap-3.5 px-5 py-[18px] text-left hover:border-[#6378F9] cursor-pointer transition-colors`}
          >
            <span
              role="img"
              aria-label={`Profile ${ringPct}% complete`}
              className="flex size-[54px] shrink-0 items-center justify-center rounded-full"
              style={{ background: `conic-gradient(#6378F9 0 ${ringPct}%, #E8EEFF ${ringPct}% 100%)` }}
            >
              <span className={`flex size-10 items-center justify-center rounded-full bg-white dark:bg-background text-[13px] font-bold ${INK}`}>
                {ringPct}%
              </span>
            </span>
            <span className="flex flex-1 flex-col min-w-0">
              <span className={`text-[15px] font-bold ${INK}`}>
                {readiness.missingCount > 0 ? 'Finish your mentor profile' : 'Mentor profile complete'}
              </span>
              <span className={`text-[13.5px] truncate ${MUTED}`}>
                {readiness.missingCount > 0
                  ? `${readiness.missingCount} item${readiness.missingCount === 1 ? '' : 's'} left to add.`
                  : 'All directory sections filled.'}
              </span>
            </span>
            <span
              aria-hidden="true"
              className="flex size-8 shrink-0 items-center justify-center rounded-full text-white bg-[linear-gradient(135deg,#FA91FD_0%,#B386F9_30%,#6378F9_62%,#0167F6_100%)]"
            >
              <ArrowRight className="size-4" />
            </span>
          </button>

          {/* Profile Checklist Details Card */}
          <section className={`${CARD} flex flex-col overflow-hidden`}>
            <div className="flex items-center justify-between gap-2 px-5 pb-3 pt-[18px]">
              <h2 className={`m-0 text-[16px] font-bold ${INK}`}>Profile readiness</h2>
              <button
                type="button"
                onClick={() => onNavigate?.('profile')}
                className="text-[13px] font-semibold text-[#0167F6] hover:underline cursor-pointer"
              >
                Edit
              </button>
            </div>
            <ul className="m-0 list-none border-t border-[#EEF0F6] dark:border-outline-variant divide-y divide-[#EEF0F6] dark:divide-outline-variant px-5">
              {readiness.checks.map((c) => (
                <li key={c.label} className="flex items-center justify-between gap-2 py-2.5 text-[13px]">
                  <span className="flex items-center gap-2 min-w-0">
                    {c.done ? (
                      <CheckCircle2 className="w-4 h-4 text-[#0F7A55] shrink-0" />
                    ) : (
                      <Clock className="w-4 h-4 text-[#B45309] shrink-0" />
                    )}
                    <span className={c.done ? `font-medium ${INK}` : MUTED}>{c.label}</span>
                  </span>
                  <span className={`text-[12px] font-bold ${c.done ? 'text-[#0B5E41]' : 'text-[#B45309]'}`}>
                    {c.done ? 'Done' : 'Add'}
                  </span>
                </li>
              ))}
            </ul>
          </section>

          {/* Directory Status & Slot Utilization Card */}
          <section className={`${CARD} p-5 space-y-4`}>
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <ShieldCheck className={`w-4 h-4 ${isLive ? 'text-[#0F7A55]' : 'text-[#B45309]'}`} />
                <h2 className={`m-0 text-[16px] font-bold ${INK}`}>Directory &amp; capacity</h2>
              </div>
              <span
                className={`rounded-full px-2.5 py-0.5 text-[11.5px] font-bold ${
                  isLive ? 'bg-[#E3F5EE] text-[#0B5E41]' : 'bg-[#FFF3E0] text-[#B45309]'
                }`}
              >
                {profile?.verificationStatus === 'APPROVED'
                  ? profile.acceptingRequests
                    ? 'Live'
                    : 'Paused'
                  : profile?.verificationStatus || 'Pending'}
              </span>
            </div>

            <div className="space-y-1.5">
              <div className="flex items-center justify-between text-[13px]">
                <span className={MUTED}>Mentee slots filled</span>
                <span className={`font-bold tabular-nums ${INK}`}>
                  {activeCount} / {maxMentees} ({capacityPct}%)
                </span>
              </div>
              <div className="h-2.5 overflow-hidden rounded-full bg-[#E8EEFF]">
                <div className={`h-full rounded-full ${GRADIENT_X} transition-all duration-300`} style={{ width: `${capacityPct}%` }} />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2.5 pt-1 text-[13px]">
              <div className="rounded-[12px] border border-[#E1E5F2] dark:border-outline-variant/70 bg-[#FBFCFF] dark:bg-background px-3 py-2">
                <div className={`text-[11.5px] ${MUTED}`}>Format</div>
                <div className={`font-semibold truncate ${INK}`}>{profile?.sessionFormat || '1:1 Online'}</div>
              </div>
              <div className="rounded-[12px] border border-[#E1E5F2] dark:border-outline-variant/70 bg-[#FBFCFF] dark:bg-background px-3 py-2">
                <div className={`text-[11.5px] ${MUTED}`}>Credentials</div>
                <div className={`font-semibold truncate ${INK}`}>
                  {profile?.experienceYears || 0} yrs · {(profile?.certifications || []).length} certs
                </div>
              </div>
            </div>
          </section>
        </aside>
      </div>
    </div>
  );
}
