import { useCallback, useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { ArrowLeft, BadgeCheck, CheckCircle2, GraduationCap, RefreshCw, RotateCcw, ShieldCheck } from 'lucide-react';
import { apiFetch, userMessage } from '../../../services/apiClient';
import { layerTarget } from '../profile/floatingList';
import { BODY, HEADING_FONT, INK, MUTED, PRIMARY, SECONDARY } from '../profile/profileTheme';
import { ErrorBanner, Spinner } from '../profile/ui';
import CompanyTile from '../components/CompanyTile';
import { companyOf, payText, placeText } from '../home/homeData';
import { PASS_MARK, formatShortDate, retakeText } from './testsData';

const PANEL = 'rounded-[18px] border border-[#E1E5F2] bg-white shadow-[0_1px_2px_rgba(14,27,61,0.04),0_12px_32px_-20px_rgba(14,27,61,0.28)]';

/**
 * Saved proctored test result view shown after returning from Proctor Assessment
 * (`/?tab=tests` / `/tests?launchId=...`) or when clicking "View result" on any tested skill.
 */
export default function ProctoredResultView({
  launchId,
  token,
  jobs = [],
  onClose,
  onRetake,
  onSynced,
  onOpenJob,
  goToTab,
}) {
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [result, setResult] = useState(null);
  const [checkedAtMs, setCheckedAtMs] = useState(0);
  const [matchedBefore] = useState(() => new Set(jobs.filter((job) => job.matched).map((job) => job.id)));

  const fetchResult = useCallback(async ({ silent = false } = {}) => {
    if (!launchId) return null;
    if (!silent) setLoading(true);
    setError('');
    try {
      const res = await apiFetch(`/student/tests/proctored/launches/${encodeURIComponent(launchId)}`, { token });
      const data = await res.json().catch(() => null);
      if (!res.ok) {
        setError(data?.error || 'Could not load your assessment result.');
        return null;
      }
      setCheckedAtMs(Date.now());
      setResult(data);
      if (data?.completed) {
        onSynced?.(data);
      }
      return data;
    } catch (err) {
      setError(userMessage(err, 'Could not connect to check your assessment result.'));
      return null;
    } finally {
      if (!silent) setLoading(false);
    }
  }, [launchId, token, onSynced]);

  useEffect(() => {
    let cancelled = false;
    let pollTimer = null;

    const load = async (silent = false) => {
      const data = await fetchResult({ silent });
      if (cancelled) return;
      if (data && !data.completed) {
        pollTimer = window.setTimeout(() => {
          if (!cancelled) void load(true);
        }, 2500);
      }
    };

    void load(false);
    return () => {
      cancelled = true;
      if (pollTimer) window.clearTimeout(pollTimer);
    };
  }, [fetchResult]);

  if (!launchId) return null;

  const target = layerTarget();
  const percent = result?.scorePercent ?? 0;
  const rating = result?.rating ?? 1;
  const passed = Boolean(result?.passed);
  const skillName = result?.skillName || 'Skill';
  const openedJobs = jobs.filter((job) => job.matched && !job.applied && !matchedBefore.has(job.id));
  const retakeBlocked = Boolean(result?.retakeAt && new Date(result.retakeAt).getTime() > checkedAtMs);

  const content = (
    <div
      className="fixed inset-0 z-80 flex items-center justify-center overflow-y-auto bg-[#0E1B3D]/45 p-4 backdrop-blur-xs sm:p-6"
      role="dialog"
      aria-modal="true"
      aria-label={`${skillName} test result`}
    >
      <section className={`${PANEL} w-full max-w-[780px] p-5 sm:p-7`}>
        <div className="mb-4 flex items-center justify-between gap-3 border-b border-[#EEF0F6] pb-3.5">
          <div className="flex items-center gap-2">
            <ShieldCheck className="size-5 text-[#0167F6]" aria-hidden="true" />
            <span className={`${HEADING_FONT} text-[14px] font-bold uppercase tracking-wider text-[#0B3FA8]`}>
              Proctored Skill Assessment Result
            </span>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="inline-flex items-center gap-1.5 rounded-lg border border-[#D4DCEB] bg-white px-3 py-1.5 text-[13.5px] font-semibold text-[#1B2B55] hover:border-[#6378F9]"
          >
            <ArrowLeft className="size-4" aria-hidden="true" /> Skills &amp; tests
          </button>
        </div>

        {loading && !result ? (
          <div className="flex flex-col items-center gap-3 py-12 text-center">
            <Spinner className="size-7 text-[#0167F6]" />
            <p className={`m-0 ${BODY}`}>Loading your verified score from Proctor Assessment…</p>
          </div>
        ) : error ? (
          <div className="flex flex-col gap-4 py-4">
            <ErrorBanner message={error} onRetry={() => void fetchResult({ silent: false })} />
          </div>
        ) : result && !result.completed ? (
          <div className="flex flex-col items-center gap-3 py-10 text-center">
            <Spinner className="size-7 text-[#0167F6]" />
            <h2 className={`m-0 ${HEADING_FONT} text-[20px] font-bold ${INK}`}>
              {skillName} assessment {result.status === 'STARTED' ? 'in progress or finishing sync' : 'ready to begin'}
            </h2>
            <p className={`m-0 max-w-md ${BODY}`}>
              Once you submit your exam on the assessment website, your 1–10 rating and saved percentage appear here automatically.
            </p>
            <div className="mt-2 flex flex-wrap gap-2">
              <button type="button" onClick={() => void fetchResult({ silent: false })} className={`${SECONDARY} h-10 px-4`}>
                <RefreshCw className="size-4" aria-hidden="true" /> Refresh result
              </button>
              <button type="button" onClick={onClose} className={`${PRIMARY} h-10 px-4`}>
                Back to Skills &amp; tests
              </button>
            </div>
          </div>
        ) : result ? (
          <div className="flex flex-wrap gap-6">
            <div className="flex flex-[0_0_auto] flex-col items-center gap-2.5 sm:min-w-[168px]">
              <div
                role="img"
                aria-label={`${percent} percent, rated ${rating} out of 10`}
                className="flex size-36 items-center justify-center rounded-full"
                style={{
                  background: `conic-gradient(${passed ? '#0F7A55' : '#0167F6'} 0%, #6378F9 ${percent}%, #E8EEFF ${percent}% 100%)`
                }}
              >
                <span className="flex size-[114px] flex-col items-center justify-center rounded-full bg-white text-center">
                  <span className={`${HEADING_FONT} text-[34px] font-bold leading-none ${INK}`}>{rating}/10</span>
                  <span className="mt-1 text-[14px] font-bold tabular-nums text-[#0B3FA8]">{percent}%</span>
                </span>
              </div>
              <span
                className={`inline-flex items-center gap-1 rounded-full px-3 py-1 text-[13px] font-bold ${
                  passed ? 'bg-[#E3F5EE] text-[#0B5E41]' : 'bg-[#FFF3E0] text-[#8A3F06]'
                }`}
              >
                {passed ? <BadgeCheck className="size-4" aria-hidden="true" /> : null}
                {passed ? 'Verified Skill' : 'Saved · Not verified'}
              </span>
            </div>

            <div className="flex min-w-0 flex-[1_1_360px] flex-col gap-4">
              <div>
                <h2 className={`m-0 ${HEADING_FONT} text-[24px] font-bold leading-tight ${INK}`}>
                  {skillName} saved as {rating}/10 ({percent}%)
                </h2>
                <p className={`mt-1.5 mb-0 ${BODY}`}>
                  You answered <strong>{result.correct ?? 0}</strong> out of <strong>{result.total ?? 10}</strong> questions correctly
                  {result.completedAt ? ` · Completed ${formatShortDate(result.completedAt)}` : ''}.
                </p>
              </div>

              <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3">
                <div className="rounded-[12px] border border-[#E1E5F2] bg-[#FBFCFF] px-3.5 py-2.5">
                  <span className={`block text-[11.5px] font-bold uppercase tracking-wider ${MUTED}`}>Saved Rating</span>
                  <strong className={`mt-0.5 block text-[18px] font-bold ${INK}`}>{rating}/10</strong>
                </div>
                <div className="rounded-[12px] border border-[#E1E5F2] bg-[#FBFCFF] px-3.5 py-2.5">
                  <span className={`block text-[11.5px] font-bold uppercase tracking-wider ${MUTED}`}>Saved Percent</span>
                  <strong className={`mt-0.5 block text-[18px] font-bold text-[#0167F6]`}>{percent}%</strong>
                </div>
                <div className="rounded-[12px] border border-[#E1E5F2] bg-[#FBFCFF] px-3.5 py-2.5 col-span-2 sm:col-span-1">
                  <span className={`block text-[11.5px] font-bold uppercase tracking-wider ${MUTED}`}>Proctor Trust</span>
                  <strong className={`mt-0.5 block text-[18px] font-bold ${INK}`}>
                    {result.trustScore !== null && result.trustScore !== undefined ? `${result.trustScore}%` : '—'}
                  </strong>
                </div>
              </div>

              <p
                className={`m-0 flex items-center gap-2 rounded-[12px] px-4 py-3 font-semibold ${
                  passed ? 'bg-[#E3F5EE] text-[#0B5E41]' : 'bg-[#FFF3E0] text-[#8A3F06]'
                }`}
              >
                {passed ? <CheckCircle2 className="size-4 shrink-0" aria-hidden="true" /> : null}
                <span>
                  {passed
                    ? `Your ${rating}/10 (${percent}%) verified badge is live on Skills & tests for recruiters to see.`
                    : `Saved ${rating}/10 (${percent}%) to Skills & tests. Verified status requires >= ${PASS_MARK * 10}% (7/10) and clean integrity.`}
                </span>
              </p>

              {openedJobs.length > 0 && (
                <div className="flex flex-col gap-2.5 rounded-[14px] bg-[linear-gradient(135deg,#E8EEFF,#F1ECFF)] p-4">
                  <span className="text-[12.5px] font-bold uppercase tracking-[0.05em] text-[#0B3FA8]">
                    {openedJobs.length === 1 ? 'New job open to you' : `${openedJobs.length} jobs open to you`}
                  </span>
                  <span className="flex items-center gap-3">
                    <CompanyTile name={companyOf(openedJobs[0]) || openedJobs[0].title} logoUrl={openedJobs[0].company?.logoUrl} size={40} radius={10} />
                    <span className="flex min-w-0 flex-col">
                      <span className={`font-bold ${INK}`}>{[openedJobs[0].title, companyOf(openedJobs[0])].filter(Boolean).join(' · ')}</span>
                      <span className={`text-[14px] ${BODY}`}>{[placeText(openedJobs[0]), payText(openedJobs[0]), 'you meet every skill bar'].filter(Boolean).join(' · ')}</span>
                    </span>
                  </span>
                  <button type="button" onClick={() => onOpenJob?.(openedJobs[0])} className={`${PRIMARY} h-10 self-start px-4`}>
                    View and apply
                  </button>
                </div>
              )}

              <div className="flex flex-wrap items-center gap-2 pt-1">
                <button type="button" onClick={onClose} className={`${PRIMARY} h-11 px-5`}>
                  Back to Skills &amp; tests
                </button>
                {retakeBlocked ? (
                  <span className={`text-[14px] ${MUTED}`}>Retake on {retakeText(result.retakeAt)}</span>
                ) : onRetake ? (
                  <button type="button" onClick={() => onRetake(skillName)} className={`${SECONDARY} h-11 px-4`}>
                    <RotateCcw className="size-4" aria-hidden="true" /> Retake test
                  </button>
                ) : null}
                {!passed && (
                  <button type="button" onClick={() => goToTab?.('courses', { skill: skillName })} className={`${SECONDARY} h-11 px-4`}>
                    <GraduationCap className="size-4" aria-hidden="true" /> Learn {skillName}
                  </button>
                )}
                {result.attemptId ? (
                  <span className={`ml-auto font-mono text-[12px] ${MUTED}`}>Sitting {result.attemptId}</span>
                ) : null}
              </div>
            </div>
          </div>
        ) : null}
      </section>
    </div>
  );

  return target ? createPortal(content, target) : content;
}
