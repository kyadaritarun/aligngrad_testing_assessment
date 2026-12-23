import { useEffect, useState } from 'react';
import {
  ArrowRight,
  CheckCircle2,
  Gift,
  Handshake,
  Megaphone,
  Minus,
  Plus,
  Send,
  Trophy,
  UserPlus
} from 'lucide-react';
import AffiliateHeader, { navigateSpa } from '../components/AffiliateHeader';
import { fetchAffiliateConfig, getAffiliateToken } from '../affiliateApi';

export default function AffiliateProgramPage({ theme, toggleTheme }) {
  const [config, setConfig] = useState({
    commissionPercent: 10,
    minWithdrawalInr: 500,
    firstPurchaseOnly: false
  });
  const [openFaq, setOpenFaq] = useState(null);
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

  const highlights = [
    {
      icon: UserPlus,
      title: `${config.commissionPercent}% Commission`,
      desc: `Get ${config.commissionPercent}% commission ${config.firstPurchaseOnly ? 'on the first paid plan' : 'on every paid plan'} purchased via your link.`
    },
    {
      icon: Gift,
      title: `₹${config.minWithdrawalInr} Min. Payout`,
      desc: `Request direct bank withdrawals once your verified balance hits ₹${config.minWithdrawalInr}.`
    },
    {
      icon: CheckCircle2,
      title: 'Simple Process',
      desc: 'Just share your unique partner link, and we track every signup and commission automatically.'
    }
  ];

  const steps = [
    {
      num: '1',
      title: 'Sign Up',
      icon: UserPlus,
      desc: 'Create your partner account in minutes with KYC & bank details.'
    },
    {
      num: '2',
      title: 'Recommend',
      icon: Megaphone,
      desc: 'Share AlignGrad with your network — students, professionals or recruiters.'
    },
    {
      num: '3',
      title: 'Earn',
      icon: Trophy,
      desc: `Get ${config.commissionPercent}% commission ${config.firstPurchaseOnly ? 'on each user’s first upgrade' : 'on every successful referral'}.`
    }
  ];

  const faqs = [
    {
      q: 'Who can join the AlignGrad Partner Program?',
      a: 'Students, campus ambassadors, educators, career creators, and recruiters or staffing partners with valid KYC (PAN, Aadhaar) and an Indian bank account can apply.'
    },
    {
      q: 'Is there a limit on how much I can earn?',
      a: 'No. There is no cap on referrals or total earnings—the more Students and Recruiters who upgrade via your partner link, the more you earn.'
    },
    {
      q: `How does the ${config.commissionPercent}% commission work?`,
      a: `Whenever someone registers through your unique partner link as a Student or Recruiter and buys a paid plan${config.firstPurchaseOnly ? ' (first purchase)' : ' (including renewals)'}, ${config.commissionPercent}% of the cash paid is credited to your partner wallet.`
    },
    {
      q: 'How long does it take to receive payouts?',
      a: `Once your available balance reaches ₹${config.minWithdrawalInr}, you can request a withdrawal from your dashboard. Admin processes approved transfers via NEFT/IMPS or UPI and shares your UTR number.`
    },
    {
      q: 'When and how will I get my commission?',
      a: 'Commissions are credited right after a referred user’s paid checkout completes successfully, and payouts settle directly to your verified bank account upon withdrawal approval.'
    },
    {
      q: 'Where can I track my performance?',
      a: 'Your Affiliate Partner Dashboard shows your unique referral link, referred signups, credited commissions, wallet balance, and withdrawal UTR history in real time.'
    }
  ];

  return (
    <div className="min-h-screen w-full bg-[#F7F9FC] text-[#0F172A] font-sans antialiased">
      <AffiliateHeader
        theme={theme}
        toggleTheme={toggleTheme}
        rightActions={
          <>
            <button
              type="button"
              onClick={() => navigateSpa(hasPartnerSession ? '/affiliate/dashboard' : '/affiliate/login')}
              className="px-3.5 py-2 rounded-full text-xs font-semibold text-[#0F172A] bg-white border border-[#E2E8F0] hover:bg-[#F8FAFC] transition-colors cursor-pointer"
            >
              {hasPartnerSession ? 'Dashboard' : 'Sign in'}
            </button>
            <button
              type="button"
              onClick={() => navigateSpa('/affiliate/signup')}
              className="px-4 py-2 rounded-full text-xs font-semibold bg-[#0167F6] hover:bg-[#0052C8] text-white transition-colors cursor-pointer shadow-xs"
            >
              Join as Partner
            </button>
          </>
        }
      />

      {/* Hero Banner */}
      <section className="relative overflow-hidden bg-gradient-to-br from-white via-[#F5F9FF] to-[#E6F0FF] border-b border-[#E2EAF8]">
        <div className="max-w-6xl mx-auto px-4 sm:px-8 pt-10 pb-12 sm:py-16 grid lg:grid-cols-12 gap-10 items-center">
          <div className="lg:col-span-6 space-y-5">
            <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-white border border-[#DBEAFE] shadow-xs text-xs font-semibold text-[#1E3A8A]">
              <Handshake className="w-3.5 h-3.5 text-[#0167F6]" />
              <span>Official Partner Program</span>
            </div>

            <h1 className="text-3xl sm:text-[42px] font-bold tracking-tight leading-[1.15] text-[#0F172A]">
              Recommend AlignGrad.
              <br />
              Earn <span className="text-[#0167F6]">{config.commissionPercent}% Commission</span>
              <br />
              Rewards.
            </h1>

            <p className="text-sm sm:text-base text-[#475569] max-w-lg leading-relaxed">
              Partner with AlignGrad to help candidates get skill-verified and hire-ready. Refer, earn and grow with us!
            </p>

            <div className="flex flex-wrap items-center gap-3 pt-1">
              <button
                type="button"
                onClick={() => navigateSpa('/affiliate/signup')}
                className="inline-flex items-center gap-2 px-6 py-3 rounded-full bg-[#0167F6] hover:bg-[#0052C8] text-white font-semibold text-sm transition-colors cursor-pointer shadow-md shadow-[#0167F6]/20"
              >
                <span>Join as Partner</span>
                <ArrowRight className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => navigateSpa(hasPartnerSession ? '/affiliate/dashboard' : '/affiliate/login')}
                className="inline-flex items-center gap-2 px-6 py-3 rounded-full bg-white hover:bg-[#F8FAFC] border border-[#CBD5E1] text-[#0F172A] font-semibold text-sm transition-colors cursor-pointer shadow-2xs"
              >
                <span>{hasPartnerSession ? 'Open Partner Dashboard' : 'Already an Affiliate? Sign In'}</span>
              </button>
            </div>
          </div>

          {/* Right Hero Visual with Floating Badges */}
          <div className="lg:col-span-6 relative flex items-center justify-center py-4 sm:py-2">
            <div
              aria-hidden="true"
              className="w-[320px] sm:w-[420px] h-[320px] sm:h-[420px] rounded-full bg-gradient-to-b from-[#DCEAFE]/85 to-[#EFF6FF]/40 absolute"
            />

            <div className="relative z-10 w-full max-w-[440px]">
              <img
                src="/affiliate_hero_partners.jpg"
                alt="AlignGrad partners collaborating on laptop"
                className="w-full h-[270px] sm:h-[310px] object-cover object-top rounded-3xl shadow-xl border-2 border-white"
              />

              {/* Floating Commission Badge */}
              <div className="hidden sm:flex flex-col items-center justify-center px-4 py-2.5 rounded-2xl bg-white border border-[#E2E8F0] shadow-lg absolute -top-3 -left-5">
                <span className="text-lg font-bold text-[#0167F6] leading-none">{config.commissionPercent}%</span>
                <span className="text-[11px] font-medium text-[#475569] mt-0.5">Commission</span>
              </div>

              {/* Floating Min Withdrawal Badge */}
              <div className="hidden sm:flex items-center gap-2.5 px-4 py-2.5 rounded-2xl bg-white border border-[#E2E8F0] shadow-lg absolute -bottom-3 -right-4">
                <div className="w-8 h-8 rounded-xl bg-[#0167F6] text-white flex items-center justify-center shrink-0">
                  <Gift className="w-4 h-4" />
                </div>
                <div>
                  <div className="text-sm font-bold text-[#0F172A] leading-tight">₹{config.minWithdrawalInr} Min</div>
                  <div className="text-[11px] text-[#475569]">Bank Payout</div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      <main className="max-w-5xl mx-auto px-4 sm:px-8 py-12 sm:py-16 space-y-14">
        {/* Program Highlights */}
        <section className="space-y-8">
          <div className="text-center space-y-1.5">
            <div className="inline-flex items-center gap-3 text-xs font-semibold text-[#1D4ED8]">
              <span className="w-6 h-px bg-[#1D4ED8]" />
              <span>Program Highlights</span>
              <span className="w-6 h-px bg-[#1D4ED8]" />
            </div>
            <h2 className="text-2xl sm:text-3xl font-bold text-[#0F172A]">Your Effort. Our Reward.</h2>
          </div>

          <div className="grid md:grid-cols-3 gap-5">
            {highlights.map((item) => {
              const Icon = item.icon;
              return (
                <article
                  key={item.title}
                  className="rounded-2xl bg-white border border-[#E2E8F0] p-7 text-center shadow-2xs flex flex-col items-center gap-3 hover:border-[#BFDBFE] transition-colors"
                >
                  <div className="w-12 h-12 rounded-full bg-[#EFF6FF] border border-[#DBEAFE] text-[#0167F6] flex items-center justify-center">
                    <Icon className="w-5 h-5" />
                  </div>
                  <h3 className="text-base font-bold text-[#0F172A]">{item.title}</h3>
                  <p className="text-xs sm:text-sm text-[#475569] leading-relaxed">{item.desc}</p>
                </article>
              );
            })}
          </div>
        </section>

        {/* How It Works — 3 Simple Steps */}
        <section className="rounded-3xl bg-gradient-to-b from-[#EFF5FF] to-[#F5F9FF] border border-[#DBEAFE] px-5 sm:px-10 py-10 sm:py-12 space-y-10">
          <div className="text-center space-y-1.5">
            <div className="text-xs font-semibold text-[#1D4ED8]">How It Works</div>
            <h2 className="text-2xl sm:text-3xl font-bold text-[#0F172A]">Start Earning in 3 Simple Steps</h2>
          </div>

          <div className="grid md:grid-cols-3 gap-6 relative items-stretch">
            {steps.map((step, index) => {
              const Icon = step.icon;
              return (
                <div key={step.num} className="relative flex flex-col">
                  <div className="flex-1 relative rounded-2xl bg-white border border-[#E2E8F0] pt-8 pb-6 px-6 text-center shadow-2xs flex flex-col items-center gap-2.5">
                    <div className="w-8 h-8 rounded-full bg-[#0167F6] text-white text-xs font-bold flex items-center justify-center shadow-sm absolute -top-4 left-1/2 -translate-x-1/2">
                      {step.num}
                    </div>
                    <Icon className="w-7 h-7 text-[#0167F6] mt-1" />
                    <h3 className="text-base font-bold text-[#0F172A] mt-0.5">{step.title}</h3>
                    <p className="text-xs sm:text-sm text-[#475569] leading-relaxed">{step.desc}</p>
                  </div>

                  {index < steps.length - 1 ? (
                    <span
                      aria-hidden="true"
                      className="hidden md:flex items-center justify-center w-6 h-6 text-[#93C5FD] absolute -right-6 top-1/2 -translate-y-1/2 z-10 pointer-events-none"
                    >
                      <ArrowRight className="w-4 h-4" />
                    </span>
                  ) : null}
                </div>
              );
            })}
          </div>
        </section>

        {/* Wallet Highlight Strip */}
        <section className="rounded-2xl bg-gradient-to-r from-[#EBF2FF] via-[#F2F7FF] to-[#E6EFFF] border border-[#D4E4FC] px-6 sm:px-8 py-5 flex flex-col sm:flex-row items-center justify-between gap-5 shadow-2xs">
          <div className="flex items-center gap-4 sm:gap-5 text-center sm:text-left flex-col sm:flex-row">
            <img
              src="/affiliate_wallet_3d.jpg"
              alt=""
              className="w-16 h-16 sm:w-20 sm:h-20 rounded-2xl object-cover shrink-0 mix-blend-multiply"
            />
            <div>
              <h2 className="text-lg sm:text-xl font-bold text-[#0F172A]">Unlock your Earning Potential</h2>
              <p className="text-xs sm:text-sm text-[#475569] mt-0.5">
                Turn your network into earnings with AlignGrad&apos;s partner program.
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => navigateSpa('/affiliate/signup')}
            className="shrink-0 inline-flex items-center gap-2 px-6 py-3 rounded-full bg-[#0167F6] hover:bg-[#0052C8] text-white text-xs sm:text-sm font-semibold shadow-sm cursor-pointer transition-colors"
          >
            <span>Apply Now</span>
            <ArrowRight className="w-4 h-4" />
          </button>
        </section>

        {/* Frequently Asked Questions — 2-column expandable accordion */}
        <section className="space-y-7">
          <div className="text-center space-y-1.5">
            <h2 className="text-2xl sm:text-3xl font-bold text-[#0F172A]">Frequently Asked Questions</h2>
            <p className="text-xs sm:text-sm text-[#475569]">
              Find answers to common questions about our partner program.
            </p>
          </div>

          <div className="grid md:grid-cols-2 gap-3.5 items-start">
            {faqs.map((item, idx) => {
              const isOpen = openFaq === idx;
              return (
                <div
                  key={item.q}
                  className="rounded-xl bg-white border border-[#E2E8F0] shadow-2xs overflow-hidden"
                >
                  <button
                    type="button"
                    aria-expanded={isOpen}
                    onClick={() => setOpenFaq((prev) => (prev === idx ? null : idx))}
                    className="w-full px-4 py-3.5 flex items-center justify-between gap-3 text-left cursor-pointer hover:bg-[#F8FAFC] transition-colors"
                  >
                    <span className="text-xs sm:text-sm font-semibold text-[#0F172A]">{item.q}</span>
                    <span className="w-6 h-6 rounded-full bg-[#EFF6FF] text-[#0167F6] flex items-center justify-center shrink-0">
                      {isOpen ? <Minus className="w-3.5 h-3.5" /> : <Plus className="w-3.5 h-3.5" />}
                    </span>
                  </button>
                  {isOpen ? (
                    <div className="px-4 pb-4 text-xs sm:text-sm text-[#475569] leading-relaxed border-t border-[#F1F5F9] pt-2.5">
                      {item.a}
                    </div>
                  ) : null}
                </div>
              );
            })}
          </div>
        </section>

        {/* Bottom Ready CTA Banner */}
        <section className="rounded-2xl bg-gradient-to-r from-[#EFF5FF] via-[#F5F9FF] to-[#E8F0FE] border border-[#D4E4FC] px-6 sm:px-8 py-5 flex flex-col sm:flex-row items-center justify-between gap-4 shadow-2xs">
          <div className="flex items-center gap-4 text-center sm:text-left flex-col sm:flex-row">
            <div className="w-12 h-12 rounded-2xl bg-[#0167F6] text-white flex items-center justify-center shrink-0 shadow-sm">
              <Send className="w-5 h-5" />
            </div>
            <div>
              <div className="text-sm sm:text-base font-bold text-[#0F172A]">
                Ready to start? Join the AlignGrad Partner Program today!
              </div>
              <p className="text-xs sm:text-sm text-[#475569] mt-0.5">
                and turn your influence into income!
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => navigateSpa('/affiliate/signup')}
            className="shrink-0 inline-flex items-center gap-2 px-6 py-3 rounded-full bg-[#0167F6] hover:bg-[#0052C8] text-white text-xs sm:text-sm font-semibold shadow-sm cursor-pointer transition-colors"
          >
            <span>Apply for Affiliate</span>
            <ArrowRight className="w-4 h-4" />
          </button>
        </section>
      </main>
    </div>
  );
}
