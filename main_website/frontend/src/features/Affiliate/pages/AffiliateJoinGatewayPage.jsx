import React, { useEffect, useState } from 'react';
import {
  ArrowRight,
  Briefcase,
  CheckCircle2,
  GraduationCap,
  ShieldCheck
} from 'lucide-react';
import AffiliateHeader, { navigateSpa } from '../components/AffiliateHeader';
import { previewAffiliateCode } from '../affiliateApi';
import { buildAffiliatePortalHref, readAffiliateFromUrl } from '../../../utils/affiliateStorage';
import { syncAttributionWithServer } from '../../../services/attributionService';

export default function AffiliateJoinGatewayPage({ theme, toggleTheme }) {
  const [affCode, setAffCode] = useState(() => readAffiliateFromUrl() || '');
  const [partnerInfo, setPartnerInfo] = useState(null);

  useEffect(() => {
    let active = true;
    const urlAff = readAffiliateFromUrl();
    syncAttributionWithServer({ affiliateCode: urlAff, referralCode: null }).then((attr) => {
      if (!active) return;
      const effectiveCode = attr?.affiliateCode || urlAff;
      if (!effectiveCode) return;
      setAffCode(effectiveCode);
      previewAffiliateCode(effectiveCode)
        .then((res) => {
          if (active && res?.valid) setPartnerInfo(res);
        })
        .catch(() => {});
    });
    return () => {
      active = false;
    };
  }, []);

  const goPortal = (e, portal, action) => {
    const href = buildAffiliatePortalHref(portal, action, affCode);
    if (href.startsWith('/')) {
      e.preventDefault();
      navigateSpa(href);
    }
  };

  return (
    <div className="theme-jobsplanet min-h-screen w-full bg-background text-on-surface font-sans antialiased flex flex-col">
      <AffiliateHeader theme={theme} toggleTheme={toggleTheme} />

      <main className="flex-1 max-w-5xl w-full mx-auto px-4 sm:px-8 py-12 flex flex-col justify-center space-y-10">
        <div className="text-center max-w-2xl mx-auto space-y-4">
          {partnerInfo?.valid ? (
            <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-emerald-500/15 border border-emerald-500/30 text-emerald-700 dark:text-emerald-300 text-xs font-semibold">
              <CheckCircle2 className="w-4 h-4" />
              <span>
                Invited by AlignGrad Partner: <strong>{partnerInfo.partnerName}</strong> ({partnerInfo.affiliateCode})
              </span>
            </div>
          ) : (
            <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-primary/10 border border-primary/20 text-primary text-xs font-semibold">
              <ShieldCheck className="w-4 h-4" />
              <span>Choose Your AlignGrad Portal</span>
            </div>
          )}

          <h1 className="text-3xl sm:text-4xl font-bold text-heading">
            Join AlignGrad as a Candidate or Recruiter
          </h1>
          <p className="text-sm sm:text-base text-slate-600 dark:text-slate-300">
            Select your account type below to create your account or sign in.
          </p>
        </div>

        <div className="grid md:grid-cols-2 gap-6">
          {/* Student / Candidate Portal */}
          <div className="rounded-3xl bg-surface-container-lowest border border-outline-variant p-7 sm:p-8 flex flex-col justify-between gap-6 shadow-xs">
            <div className="space-y-4">
              <div className="w-12 h-12 rounded-2xl bg-primary/10 text-primary flex items-center justify-center">
                <GraduationCap className="w-6 h-6" />
              </div>
              <div className="space-y-2">
                <h2 className="text-2xl font-bold text-heading">Candidate Portal</h2>
                <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
                  Verify your skills with proctored assessments, build a shareable verified profile, and apply to matched jobs & gigs.
                </p>
              </div>
            </div>

            <div className="space-y-3">
              <a
                href={buildAffiliatePortalHref('candidate', 'signup', affCode)}
                onClick={(e) => goPortal(e, 'candidate', 'signup')}
                className="w-full inline-flex items-center justify-center gap-2 py-3 px-5 rounded-xl bg-primary text-on-primary font-semibold text-sm hover:opacity-95 transition-opacity"
              >
                <span>Create Candidate Account</span>
                <ArrowRight className="w-4 h-4" />
              </a>
              <a
                href={buildAffiliatePortalHref('candidate', 'login', affCode)}
                onClick={(e) => goPortal(e, 'candidate', 'login')}
                className="w-full inline-flex items-center justify-center py-2.5 px-4 rounded-xl border border-outline-variant text-xs font-semibold text-on-surface hover:bg-surface-container transition-colors"
              >
                Already a Candidate? Log in
              </a>
            </div>
          </div>

          {/* Recruiter Portal */}
          <div className="rounded-3xl bg-surface-container-lowest border border-outline-variant p-7 sm:p-8 flex flex-col justify-between gap-6 shadow-xs">
            <div className="space-y-4">
              <div className="w-12 h-12 rounded-2xl bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 flex items-center justify-center">
                <Briefcase className="w-6 h-6" />
              </div>
              <div className="space-y-2">
                <h2 className="text-2xl font-bold text-heading">Recruiter Hub</h2>
                <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
                  Post full-time jobs & gigs, discover verified skill talent with percentile scores, and manage structured hiring rounds.
                </p>
              </div>
            </div>

            <div className="space-y-3">
              <a
                href={buildAffiliatePortalHref('recruiter', 'signup', affCode)}
                onClick={(e) => goPortal(e, 'recruiter', 'signup')}
                className="w-full inline-flex items-center justify-center gap-2 py-3 px-5 rounded-xl bg-[#064e3b] hover:bg-[#065f46] text-white font-semibold text-sm transition-colors"
              >
                <span>Create Recruiter Account</span>
                <ArrowRight className="w-4 h-4" />
              </a>
              <a
                href={buildAffiliatePortalHref('recruiter', 'login', affCode)}
                onClick={(e) => goPortal(e, 'recruiter', 'login')}
                className="w-full inline-flex items-center justify-center py-2.5 px-4 rounded-xl border border-outline-variant text-xs font-semibold text-on-surface hover:bg-surface-container transition-colors"
              >
                Already a Recruiter? Log in
              </a>
            </div>
          </div>
        </div>
      </main>
    </div>
  );
}
