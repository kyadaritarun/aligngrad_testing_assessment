import { useState } from 'react';
import { BookOpen, Code2, Database, Layers, Play } from 'lucide-react';

function pickVariant(course) {
  const text = `${course?.category || ''} ${course?.title || ''} ${(course?.tags || []).join(' ')}`.toLowerCase();
  if (/sql|postgres|mysql|mongo|database|schema|query|cte/.test(text)) return 'database';
  if (/python|pipeline|automation|api|etl|backend|node|script|workflow/.test(text)) return 'pipeline';
  if (/analytics|data|excel|pandas|numpy|bi|tableau|chart|ml|ai|stat/.test(text)) return 'analytics';
  return 'engineering';
}

function CategoryGlyph({ variant }) {
  if (variant === 'database') return <Database aria-hidden="true" className="size-3.5 text-[#0167F6]" />;
  if (variant === 'pipeline') return <Code2 aria-hidden="true" className="size-3.5 text-[#0167F6]" />;
  if (variant === 'analytics') return <BookOpen aria-hidden="true" className="size-3.5 text-[#0167F6]" />;
  return <Layers aria-hidden="true" className="size-3.5 text-[#0167F6]" />;
}

/** Crisp technical SVG scenes rendered when a course has no custom thumbnailUrl. */
function TopicSvg({ variant }) {
  if (variant === 'analytics') {
    return (
      <svg viewBox="0 0 320 156" className="size-full" aria-hidden="true">
        <defs>
          <pattern id="ag-grid-a" width="20" height="20" patternUnits="userSpaceOnUse">
            <path d="M 20 0 L 0 0 0 20" fill="none" stroke="#E5ECF8" strokeWidth="1" />
          </pattern>
        </defs>
        <rect width="320" height="156" fill="#F8FAFF" />
        <rect width="320" height="156" fill="url(#ag-grid-a)" opacity="0.65" />
        {/* Left whiteboard */}
        <rect x="34" y="42" width="76" height="58" rx="6" fill="#FFFFFF" stroke="#B7C8EA" strokeWidth="1.5" />
        <line x1="46" y1="60" x2="96" y2="60" stroke="#7094E0" strokeWidth="3" strokeLinecap="round" />
        <line x1="46" y1="71" x2="86" y2="71" stroke="#CBD8F3" strokeWidth="3" strokeLinecap="round" />
        <line x1="46" y1="82" x2="92" y2="82" stroke="#CBD8F3" strokeWidth="3" strokeLinecap="round" />
        <line x1="72" y1="100" x2="72" y2="122" stroke="#B7C8EA" strokeWidth="2" />
        <line x1="56" y1="122" x2="88" y2="122" stroke="#B7C8EA" strokeWidth="2" strokeLinecap="round" />
        {/* Main analytics screen */}
        <rect x="134" y="26" width="136" height="86" rx="8" fill="#0E2A5C" stroke="#1E40AF" strokeWidth="1.5" />
        <rect x="142" y="34" width="120" height="70" rx="4" fill="#133875" />
        {/* Bar chart inside screen */}
        <rect x="154" y="72" width="10" height="22" rx="2" fill="#60A5FA" />
        <rect x="170" y="58" width="10" height="36" rx="2" fill="#93C5FD" />
        <rect x="186" y="64" width="10" height="30" rx="2" fill="#3B82F6" />
        <rect x="202" y="48" width="10" height="46" rx="2" fill="#FFFFFF" opacity="0.9" />
        {/* Donut chart */}
        <circle cx="238" cy="70" r="18" fill="none" stroke="#1E4F9E" strokeWidth="8" />
        <circle cx="238" cy="70" r="18" fill="none" stroke="#60A5FA" strokeWidth="8" strokeDasharray="68 113" />
        <circle cx="238" cy="70" r="18" fill="none" stroke="#FFFFFF" strokeWidth="8" strokeDasharray="24 113" strokeDashoffset="-68" />
        {/* Presenter figure & podium */}
        <circle cx="116" cy="54" r="9" fill="#1E3A8A" />
        <path d="M101 82 C101 68, 131 68, 131 82 L131 112 L101 112 Z" fill="#0167F6" />
        <rect x="114" y="88" width="26" height="36" rx="3" fill="#FFFFFF" stroke="#9CB6E8" strokeWidth="1.5" />
        <line x1="120" y1="96" x2="134" y2="96" stroke="#CBD8F3" strokeWidth="2.5" strokeLinecap="round" />
        {/* Bottom subtle audience silhouettes */}
        <circle cx="214" cy="134" r="7" fill="#DCE6F8" />
        <path d="M201 152 C201 143, 227 143, 227 152 Z" fill="#DCE6F8" />
        <circle cx="244" cy="134" r="7" fill="#E6EEFA" />
        <path d="M231 152 C231 143, 257 143, 257 152 Z" fill="#E6EEFA" />
      </svg>
    );
  }

  if (variant === 'database') {
    return (
      <svg viewBox="0 0 320 156" className="size-full" aria-hidden="true">
        <defs>
          <pattern id="ag-grid-d" width="20" height="20" patternUnits="userSpaceOnUse">
            <path d="M 20 0 L 0 0 0 20" fill="none" stroke="#E5ECF8" strokeWidth="1" />
          </pattern>
        </defs>
        <rect width="320" height="156" fill="#F8FAFF" />
        <rect width="320" height="156" fill="url(#ag-grid-d)" opacity="0.65" />
        {/* Connecting pipeline lines */}
        <path d="M88 68 H114 M88 98 H114 M206 58 H234 V82 M206 102 H246" fill="none" stroke="#6E94DF" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" />
        <circle cx="114" cy="68" r="2.5" fill="#0167F6" />
        <circle cx="114" cy="98" r="2.5" fill="#0167F6" />
        {/* Left stacked DB cylinders */}
        <g transform="translate(46, 52)">
          <ellipse cx="22" cy="8" rx="22" ry="7" fill="#1D4ED8" />
          <path d="M0 8 V48 C0 52, 44 52, 44 48 V8 Z" fill="#0167F6" />
          <ellipse cx="22" cy="8" rx="22" ry="7" fill="#60A5FA" />
          <path d="M0 22 C0 26, 44 26, 44 22" fill="none" stroke="#93C5FD" strokeWidth="1.5" />
          <path d="M0 35 C0 39, 44 39, 44 35" fill="none" stroke="#93C5FD" strokeWidth="1.5" />
        </g>
        <g transform="translate(68, 72)">
          <ellipse cx="18" cy="6" rx="18" ry="6" fill="#1E3A8A" />
          <path d="M0 6 V42 C0 46, 36 46, 36 42 V6 Z" fill="#1E40AF" />
          <ellipse cx="18" cy="6" rx="18" ry="6" fill="#3B82F6" />
          <path d="M0 19 C0 23, 36 23, 36 19" fill="none" stroke="#93C5FD" strokeWidth="1.5" />
          <path d="M0 31 C0 35, 36 35, 36 31" fill="none" stroke="#93C5FD" strokeWidth="1.5" />
        </g>
        {/* Center relational table card */}
        <rect x="116" y="42" width="90" height="78" rx="8" fill="#FFFFFF" stroke="#9CB6E8" strokeWidth="1.5" />
        <rect x="116" y="42" width="90" height="18" rx="8" fill="#E8EEFF" />
        <circle cx="126" cy="51" r="2.5" fill="#0167F6" />
        <line x1="134" y1="51" x2="178" y2="51" stroke="#1E3A8A" strokeWidth="3" strokeLinecap="round" />
        <line x1="126" y1="70" x2="194" y2="70" stroke="#9CB6E8" strokeWidth="3" strokeLinecap="round" />
        <line x1="126" y1="82" x2="180" y2="82" stroke="#CBD8F3" strokeWidth="3" strokeLinecap="round" />
        <line x1="126" y1="94" x2="190" y2="94" stroke="#9CB6E8" strokeWidth="3" strokeLinecap="round" />
        <line x1="126" y1="106" x2="168" y2="106" stroke="#CBD8F3" strokeWidth="3" strokeLinecap="round" />
        {/* Right query result card */}
        <rect x="220" y="70" width="54" height="52" rx="7" fill="#FFFFFF" stroke="#9CB6E8" strokeWidth="1.5" />
        <rect x="228" y="80" width="38" height="8" rx="3" fill="#DBEAFE" />
        <rect x="228" y="94" width="30" height="6" rx="3" fill="#0167F6" opacity="0.8" />
        <rect x="228" y="105" width="36" height="6" rx="3" fill="#CBD8F3" />
      </svg>
    );
  }

  if (variant === 'pipeline') {
    return (
      <svg viewBox="0 0 320 156" className="size-full" aria-hidden="true">
        <defs>
          <pattern id="ag-grid-p" width="20" height="20" patternUnits="userSpaceOnUse">
            <path d="M 20 0 L 0 0 0 20" fill="none" stroke="#E5ECF8" strokeWidth="1" />
          </pattern>
        </defs>
        <rect width="320" height="156" fill="#F8FAFF" />
        <rect width="320" height="156" fill="url(#ag-grid-p)" opacity="0.65" />
        {/* Laptop body */}
        <rect x="64" y="34" width="192" height="100" rx="10" fill="#1E3A8A" />
        <rect x="72" y="42" width="176" height="84" rx="5" fill="#FFFFFF" />
        <path d="M44 134 H276 L266 144 H54 Z" fill="#CBD8F3" stroke="#9CB6E8" strokeWidth="1.2" />
        <rect x="140" y="134" width="40" height="4" rx="2" fill="#94A3B8" />
        {/* Split inside laptop: left dashboard + right node graph */}
        <rect x="80" y="50" width="76" height="68" rx="5" fill="#F1F5FD" stroke="#CBD8F3" strokeWidth="1" />
        <rect x="86" y="58" width="28" height="20" rx="3" fill="#0167F6" />
        <rect x="118" y="58" width="32" height="20" rx="3" fill="#FFFFFF" stroke="#B7C8EA" />
        <rect x="86" y="84" width="64" height="26" rx="3" fill="#FFFFFF" stroke="#B7C8EA" />
        <rect x="92" y="96" width="8" height="10" rx="1.5" fill="#60A5FA" />
        <rect x="104" y="92" width="8" height="14" rx="1.5" fill="#0167F6" />
        <rect x="116" y="88" width="8" height="18" rx="1.5" fill="#1E3A8A" />
        <rect x="128" y="94" width="8" height="12" rx="1.5" fill="#93C5FD" />
        {/* Right node pipeline */}
        <path d="M180 64 H206 V82 M180 84 H206 M180 104 H206 V86 M226 84 H238" fill="none" stroke="#6E94DF" strokeWidth="1.5" strokeLinecap="round" />
        <circle cx="176" cy="64" r="7" fill="#DBEAFE" stroke="#0167F6" strokeWidth="1.5" />
        <circle cx="176" cy="84" r="7" fill="#DBEAFE" stroke="#0167F6" strokeWidth="1.5" />
        <circle cx="176" cy="104" r="7" fill="#DBEAFE" stroke="#0167F6" strokeWidth="1.5" />
        <rect x="206" y="73" width="22" height="22" rx="5" fill="#0167F6" />
        <circle cx="217" cy="84" r="4" fill="#FFFFFF" />
      </svg>
    );
  }

  return (
    <svg viewBox="0 0 320 156" className="size-full" aria-hidden="true">
      <defs>
        <pattern id="ag-grid-e" width="20" height="20" patternUnits="userSpaceOnUse">
          <path d="M 20 0 L 0 0 0 20" fill="none" stroke="#E5ECF8" strokeWidth="1" />
        </pattern>
      </defs>
      <rect width="320" height="156" fill="#F8FAFF" />
      <rect width="320" height="156" fill="url(#ag-grid-e)" opacity="0.65" />
      {/* Code editor card */}
      <rect x="52" y="32" width="164" height="98" rx="10" fill="#0E2A5C" stroke="#1E40AF" strokeWidth="1.5" />
      <circle cx="68" cy="46" r="3" fill="#60A5FA" />
      <circle cx="78" cy="46" r="3" fill="#93C5FD" />
      <circle cx="88" cy="46" r="3" fill="#DBEAFE" />
      <line x1="66" y1="64" x2="132" y2="64" stroke="#60A5FA" strokeWidth="4" strokeLinecap="round" />
      <line x1="78" y1="78" x2="168" y2="78" stroke="#FFFFFF" strokeWidth="4" strokeLinecap="round" opacity="0.85" />
      <line x1="78" y1="92" x2="148" y2="92" stroke="#93C5FD" strokeWidth="4" strokeLinecap="round" />
      <line x1="66" y1="106" x2="118" y2="106" stroke="#60A5FA" strokeWidth="4" strokeLinecap="round" />
      {/* Connected floating module card */}
      <rect x="192" y="54" width="84" height="66" rx="9" fill="#FFFFFF" stroke="#9CB6E8" strokeWidth="1.5" />
      <rect x="204" y="66" width="60" height="12" rx="4" fill="#E8EEFF" />
      <rect x="204" y="85" width="38" height="8" rx="3" fill="#0167F6" />
      <rect x="204" y="99" width="52" height="8" rx="3" fill="#CBD8F3" />
    </svg>
  );
}

/**
 * Framed course thumbnail banner with top-left category pill, clean technical
 * illustration (or uploaded thumbnailUrl), and bottom-right circular play button.
 */
export default function CourseCoverIllustration({ course, pickedLabel = '' }) {
  const [failedUrl, setFailedUrl] = useState(null);
  const variant = pickVariant(course);
  const showImage = Boolean(course?.thumbnailUrl && failedUrl !== course.thumbnailUrl);

  return (
    <div className="relative aspect-[16/9] w-full overflow-hidden rounded-[12px] border border-[#E4E7F2] bg-[#F8FAFF]">
      {showImage ? (
        <img
          src={course.thumbnailUrl}
          alt=""
          onError={() => setFailedUrl(course.thumbnailUrl)}
          className="size-full object-cover transition-transform duration-300 group-hover:scale-[1.02]"
        />
      ) : (
        <TopicSvg variant={variant} />
      )}

      {course?.category && (
        <span className="absolute left-2.5 top-2.5 inline-flex max-w-[72%] items-center gap-1.5 rounded-full border border-[#DCE2F0] bg-white/95 px-2.5 py-1 text-[12px] font-semibold text-[#1B2B55] shadow-[0_2px_6px_rgba(14,27,61,0.08)] backdrop-blur-xs">
          <CategoryGlyph variant={variant} />
          <span className="truncate">{course.category}</span>
        </span>
      )}

      {pickedLabel && (
        <span className="absolute bottom-2.5 left-2.5 rounded-full border border-[#FED7AA] bg-[#FFF1E8]/95 px-2.5 py-0.5 text-[11.5px] font-bold text-[#9A3412] shadow-xs">
          For {pickedLabel}
        </span>
      )}

      <span
        aria-hidden="true"
        className="absolute bottom-2.5 right-2.5 flex size-9 items-center justify-center rounded-full border border-[#DCE2F0] bg-white text-[#1E3A8A] shadow-[0_4px_12px_rgba(14,27,61,0.16)] transition-transform duration-200 group-hover:scale-105 group-hover:text-[#0167F6]"
      >
        <Play className="ml-0.5 size-4 fill-current" />
      </span>
    </div>
  );
}
