import React, { useEffect, useState } from 'react';
import {
  ArrowRight,
  BadgeIndianRupee,
  CheckCircle2,
  Quote,
  Share2,
  ShieldCheck,
  UserPlus,
  Users
} from 'lucide-react';
import AffiliateHeader, { navigateSpa } from '../components/AffiliateHeader';
import { fetchAffiliateConfig, getAffiliateToken } from '../affiliateApi';

export default function AffiliateProgramPage({ theme, toggleTheme }) {
  const [config, setConfig] = useState({
    commissionPercent: 10,
    minWithdrawalInr: 500,
    firstPurchaseOnly: false
  });
  const hasPartnerSession = Boolean(getAffiliateToken());

  useEffect(() => {
    let active = true;
    fetchAffiliateConfig()
      .then((data) => {
        if (active && data?.commissionPercent) {
          setConfig(data);
        }
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

  const steps = [
    {
      num: '1',
      title: 'Sign up',
      icon: UserPlus,
      desc: 'Submit your KYC details (PAN, Aadhaar, bank payout info, and optional supporting documents). Once reviewed and approved by the AlignGrad team, your partner account unlocks.'
    },
    {
      num: '2',
      title: 'Recommend',
      icon: Share2,
      desc: 'Share your unique AlignGrad partner link with students, placement communities, educators, and hiring recruiters. Anyone clicking your link can register seamlessly as a Candidate or Recruiter.'
    },
    {
      num: '3',
      title: 'Earn',
      icon: BadgeIndianRupee,
      desc: `Earn ${config.commissionPercent}% commission ${config.firstPurchaseOnly ? 'on the first paid plan' : 'on every paid plan'} purchased by your referred students and recruiters, withdrawable to your bank from ₹${config.minWithdrawalInr}.`
    }
  ];

  const faqs = [
    {
      q: 'How does the AlignGrad Affiliate Program work?',
      a: `Campus ambassadors, educators, content creators, and staffing partners can apply using our KYC onboarding form. After admin approval, you receive one unique partner link that directs both candidates and recruiters to AlignGrad.`
    },
    {
      q: 'How do I earn commission rewards?',
      a: `You earn ${config.commissionPercent}% of the net cash amount paid whenever an attributed Candidate or Recruiter upgrades to a paid AlignGrad plan${config.firstPurchaseOnly ? '' : ' (including repeat renewals and upgrades)'}. Free signups are tracked in your dashboard and convert to earnings as soon as they buy a paid plan.`
    },
    {
      q: 'How do I qualify and when can I withdraw?',
      a: `Your PAN, Aadhaar, and bank account details must be verified by our admin team. Once your approved available balance reaches ₹${config.minWithdrawalInr}, you can submit a withdrawal request right from your partner dashboard.`
    },
    {
      q: 'How are payouts processed and tracked?',
      a: 'Payouts are processed directly via NEFT/IMPS or UPI to your verified bank account. Once transferred, our admin attaches your bank UTR reference number and notifies you by email.'
    }
  ];

  return (
    <div className="theme-jobsplanet min-h-screen w-full bg-background text-on-surface font-sans antialiased">
      <AffiliateHeader
        theme={theme}
        toggleTheme={toggleTheme}
        rightActions={
          <>
            <button
              type="button"
              onClick={() => navigateSpa(hasPartnerSession ? '/affiliate/dashboard' : '/affiliate/login')}
              className="px-3.5 py-2 rounded-xl text-xs font-semibold text-on-surface border border-outline-variant hover:bg-surface-container transition-colors cursor-pointer"
            >
              {hasPartnerSession ? 'Dashboard' : 'Sign in'}
            </button>
            <button
              type="button"
              onClick={() => navigateSpa('/affiliate/signup')}
              className="px-4 py-2 rounded-xl text-xs font-semibold bg-primary text-on-primary hover:opacity-95 transition-opacity cursor-pointer shadow-xs"
            >
              Sign up
            </button>
          </>
        }
      />

      {/* Hero Banner */}
      <section className="relative overflow-hidden bg-gradient-to-br from-[#022c22] via-[#064e3b] to-[#0f172a] text-white">
        <div className="max-w-6xl mx-auto px-4 sm:px-8 py-16 sm:py-24 grid md:grid-cols-12 gap-10 items-center">
          <div className="md:col-span-7 space-y-6">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-white/10 border border-white/15 text-emerald-200 text-xs font-semibold">
              <ShieldCheck className="w-4 h-4 text-emerald-300" />
              <span>Official AlignGrad Partner Program</span>
            </div>
            <h1 className="text-3xl sm:text-5xl font-bold tracking-tight leading-tight">
              Recommend AlignGrad.
              <br />
              Earn {config.commissionPercent}% Commission Rewards.
            </h1>
            <p className="text-base sm:text-lg text-emerald-100/90 max-w-xl leading-relaxed">
              Partner with AlignGrad to help candidates get skill-verified and help recruiters discover job-ready talent—and earn {config.commissionPercent}% commission on every paid plan they purchase.
            </p>
            <div className="flex flex-wrap items-center gap-3 pt-2">
              <button
                type="button"
                onClick={() => navigateSpa('/affiliate/signup')}
                className="inline-flex items-center gap-2 px-6 py-3 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 font-semibold text-sm transition-colors cursor-pointer shadow-md"
              >
                <span>Sign up now</span>
                <ArrowRight className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => navigateSpa(hasPartnerSession ? '/affiliate/dashboard' : '/affiliate/login')}
                className="inline-flex items-center gap-2 px-5 py-3 rounded-xl bg-white/10 hover:bg-white/15 border border-white/20 text-white font-semibold text-sm transition-colors cursor-pointer"
              >
                <span>{hasPartnerSession ? 'Open Partner Dashboard' : 'Already an Affiliate? Sign in'}</span>
              </button>
            </div>
          </div>

          <div className="md:col-span-5">
            <div className="rounded-3xl bg-white/10 backdrop-blur-md border border-white/15 p-6 space-y-4 shadow-xl">
              <div className="text-xs font-semibold uppercase tracking-wider text-emerald-200">
                Program Snapshot
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div className="rounded-2xl bg-black/25 p-4 border border-white/10">
                  <div className="text-2xl font-bold text-amber-300">{config.commissionPercent}%</div>
                  <div className="text-xs text-emerald-100/80 mt-1">Commission per paid plan</div>
                </div>
                <div className="rounded-2xl bg-black/25 p-4 border border-white/10">
                  <div className="text-2xl font-bold text-emerald-300">₹{config.minWithdrawalInr}</div>
                  <div className="text-xs text-emerald-100/80 mt-1">Minimum payout threshold</div>
                </div>
              </div>
              <ul className="space-y-2.5 text-sm text-emerald-50 pt-1">
                <li className="flex items-start gap-2.5">
                  <CheckCircle2 className="w-4 h-4 text-emerald-300 shrink-0 mt-0.5" />
                  <span>One partner link works for both Student & Recruiter signups</span>
                </li>
                <li className="flex items-start gap-2.5">
                  <CheckCircle2 className="w-4 h-4 text-emerald-300 shrink-0 mt-0.5" />
                  <span>{config.firstPurchaseOnly ? 'Applies on first paid purchase' : 'Earn on every plan renewal & upgrade'}</span>
                </li>
                <li className="flex items-start gap-2.5">
                  <CheckCircle2 className="w-4 h-4 text-emerald-300 shrink-0 mt-0.5" />
                  <span>Direct NEFT / IMPS / UPI bank payout with UTR tracking</span>
                </li>
              </ul>
            </div>
          </div>
        </div>
      </section>

      {/* Main Intro + 3 Steps */}
      <main className="max-w-6xl mx-auto px-4 sm:px-8 py-16 space-y-16">
        <div className="max-w-3xl mx-auto text-center space-y-4">
          <h2 className="text-2xl sm:text-3xl font-bold text-heading">
            AlignGrad Partner Program — Monetize your career & hiring audience
          </h2>
          <p className="text-sm sm:text-base text-slate-600 dark:text-slate-300 leading-relaxed">
            Whether you mentor college students, run a placement community, publish tech content, or advise HR teams, you can share AlignGrad and build recurring affiliate income with transparent conversion and payout tracking.
          </p>
        </div>

        <div className="grid md:grid-cols-3 gap-6">
          {steps.map((s) => {
            const Icon = s.icon;
            return (
              <div
                key={s.num}
                className="rounded-2xl bg-surface-container-lowest border border-outline-variant p-7 shadow-xs flex flex-col gap-4"
              >
                <div className="w-12 h-12 rounded-2xl bg-primary/10 text-primary flex items-center justify-center">
                  <Icon className="w-6 h-6" />
                </div>
                <h3 className="text-xl font-bold text-heading">
                  {s.num}. {s.title}
                </h3>
                <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">{s.desc}</p>
              </div>
            );
          })}
        </div>

        {/* Quote Highlight */}
        <section className="rounded-3xl bg-gradient-to-r from-[#064e3b] to-[#0f766e] text-white p-8 sm:p-12 shadow-md">
          <div className="max-w-4xl mx-auto grid sm:grid-cols-12 gap-6 items-center">
            <div className="sm:col-span-2 flex justify-center sm:justify-start">
              <div className="w-14 h-14 rounded-2xl bg-white/15 flex items-center justify-center">
                <Quote className="w-7 h-7 text-amber-300" />
              </div>
            </div>
            <div className="sm:col-span-10 space-y-2">
              <p className="text-lg sm:text-xl font-medium leading-relaxed">
                “Since integrating AlignGrad into our campus career workshops, both graduating students and hiring managers join from a single link—and every Pro or Recruiter upgrade is tracked down to the rupee.”
              </p>
              <div className="text-xs sm:text-sm text-emerald-200 font-semibold">
                — AlignGrad Partner Network • Campus & Hiring Communities
              </div>
            </div>
          </div>
        </section>

        {/* Two-column FAQs */}
        <section className="space-y-8">
          <div className="text-center">
            <h2 className="text-2xl sm:text-3xl font-bold text-heading">Frequently asked questions</h2>
          </div>
          <div className="grid md:grid-cols-2 gap-8">
            {faqs.map((item) => (
              <div
                key={item.q}
                className="rounded-2xl bg-surface-container-lowest border border-outline-variant p-6 space-y-2"
              >
                <h3 className="text-base font-bold text-heading">{item.q}</h3>
                <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">{item.a}</p>
              </div>
            ))}
          </div>
        </section>

        {/* Bottom CTA */}
        <section className="rounded-3xl bg-surface-container-lowest border border-outline-variant p-8 sm:p-10 flex flex-col sm:flex-row items-center justify-between gap-6">
          <div className="space-y-1.5 text-center sm:text-left">
            <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-primary">
              <Users className="w-4 h-4" />
              <span>Ready to become an AlignGrad Affiliate?</span>
            </div>
            <h3 className="text-xl sm:text-2xl font-bold text-heading">
              Submit your application and KYC in under 3 minutes
            </h3>
          </div>
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => navigateSpa('/affiliate/signup')}
              className="inline-flex items-center gap-2 px-6 py-3 rounded-xl bg-primary text-on-primary font-semibold text-sm hover:opacity-95 transition-opacity cursor-pointer shadow-xs"
            >
              <span>Apply as Affiliate</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>
        </section>
      </main>
    </div>
  );
}











