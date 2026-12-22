import React, { useCallback, useEffect, useState } from 'react';
import {
  AlertCircle,
  BadgeIndianRupee,
  Check,
  Clock,
  Copy,
  Landmark,
  LogOut,
  RefreshCw,
  Share2,
  Users,
  Wallet,
  X,
  XCircle
} from 'lucide-react';
import AffiliateHeader, { navigateSpa } from '../components/AffiliateHeader';
import {
  clearAffiliateToken,
  fetchAffiliateDashboard,
  getAffiliateToken,
  requestAffiliateWithdrawal
} from '../affiliateApi';
import { buildAffiliateShareUrl } from '../../../utils/affiliateStorage';

function formatInr(paise) {
  return `₹${(Number(paise || 0) / 100).toLocaleString('en-IN', {
    minimumFractionDigits: paise % 100 === 0 ? 0 : 2,
    maximumFractionDigits: 2
  })}`;
}

function formatDate(d) {
  if (!d) return '—';
  try {
    return new Date(d).toLocaleDateString('en-IN', {
      day: '2-digit',
      month: 'short',
      year: 'numeric'
    });
  } catch {
    return '—';
  }
}

export default function AffiliateDashboardPage({ theme, toggleTheme }) {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [copied, setCopied] = useState(false);
  const [activeTab, setActiveTab] = useState('referrals');

  // Withdrawal modal state
  const [showWithdrawModal, setShowWithdrawModal] = useState(false);
  const [withdrawInr, setWithdrawInr] = useState('');
  const [withdrawing, setWithdrawing] = useState(false);
  const [withdrawError, setWithdrawError] = useState('');
  const [withdrawNotice, setWithdrawNotice] = useState('');

  const loadDashboard = useCallback(async () => {
    const token = getAffiliateToken();
    if (!token) {
      navigateSpa('/affiliate/login');
      return;
    }
    setLoading(true);
    setError('');
    try {
      const res = await fetchAffiliateDashboard(token);
      setData(res);
    } catch (err) {
      if (err.status === 401) {
        clearAffiliateToken();
        navigateSpa('/affiliate/login');
        return;
      }
      setError(err.message || 'Could not load Affiliate Dashboard.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadDashboard();
  }, [loadDashboard]);

  const handleLogout = () => {
    clearAffiliateToken();
    navigateSpa('/affiliate/login');
  };

  const handleCopyShareUrl = (shareUrl) => {
    navigator.clipboard.writeText(shareUrl).then(() => {
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    });
  };

  const openWithdrawModal = () => {
    const availInr = Math.floor(Number(data?.stats?.availableBalancePaise || 0) / 100);
    setWithdrawInr(availInr > 0 ? String(availInr) : '');
    setWithdrawError('');
    setShowWithdrawModal(true);
  };

  const handleWithdrawalSubmit = async (e) => {
    e.preventDefault();
    const token = getAffiliateToken();
    if (!token) return;
    setWithdrawError('');
    setWithdrawing(true);
    try {
      const res = await requestAffiliateWithdrawal(token, Number(withdrawInr));
      setShowWithdrawModal(false);
      setWithdrawNotice(res.message || 'Withdrawal request submitted.');
      await loadDashboard();
    } catch (err) {
      setWithdrawError(err.message || 'Could not submit withdrawal request.');
    } finally {
      setWithdrawing(false);
    }
  };

  const profile = data?.profile;
  const stats = data?.stats;
  const affConfig = profile?.config || { commissionPercent: 10, minWithdrawalInr: 500 };
  const studentCount = (data?.referrals || []).filter((r) => r.role === 'STUDENT').length;
  const recruiterCount = (data?.referrals || []).filter((r) => r.role === 'RECRUITER').length;
  const shareUrl = profile?.affiliateCode ? buildAffiliateShareUrl(profile.affiliateCode) : '';

  return (
    <div className="theme-jobsplanet min-h-screen w-full bg-background text-on-surface font-sans antialiased">
      <AffiliateHeader
        theme={theme}
        toggleTheme={toggleTheme}
        rightActions={
          <button
            type="button"
            onClick={handleLogout}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-semibold border border-outline-variant hover:bg-surface-container transition-colors cursor-pointer"
          >
            <LogOut className="w-3.5 h-3.5" />
            <span>Sign out</span>
          </button>
        }
      />

      <main className="max-w-6xl mx-auto px-4 sm:px-8 py-8 space-y-6">
        {loading && !data ? (
          <div className="rounded-2xl bg-surface-container-lowest border border-outline-variant p-12 text-center text-sm text-slate-500">
            Loading your Affiliate Dashboard...
          </div>
        ) : error ? (
          <div className="rounded-2xl border border-red-500/30 bg-red-500/10 p-6 flex items-center justify-between gap-4">
            <div className="flex items-center gap-3 text-sm text-red-700 dark:text-red-300">
              <AlertCircle className="w-5 h-5 shrink-0" />
              <span>{error}</span>
            </div>
            <button
              type="button"
              onClick={loadDashboard}
              className="px-4 py-2 rounded-xl bg-primary text-on-primary text-xs font-semibold cursor-pointer"
            >
              Retry
            </button>
          </div>
        ) : profile?.status === 'PENDING' ? (
          <section className="max-w-2xl mx-auto rounded-3xl bg-surface-container-lowest border border-amber-500/30 p-8 space-y-5 shadow-sm">
            <div className="w-12 h-12 rounded-2xl bg-amber-500/15 text-amber-600 flex items-center justify-center">
              <Clock className="w-6 h-6" />
            </div>
            <div className="space-y-2">
              <h1 className="text-2xl font-bold text-heading">Application Under Review</h1>
              <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
                Hi <strong>{profile.name}</strong>, thank you for submitting your KYC and bank details. Our admin team is reviewing your application. Once approved, your unique AlignGrad partner link and earnings dashboard will unlock here automatically.
              </p>
            </div>
            <div className="rounded-2xl bg-background border border-outline-variant p-4 grid sm:grid-cols-2 gap-3 text-xs">
              <div>
                <span className="text-slate-500 block">Email</span>
                <span className="font-semibold">{profile.email}</span>
              </div>
              <div>
                <span className="text-slate-500 block">PAN / Aadhaar Last 4</span>
                <span className="font-semibold">
                  {profile.kyc?.panNumber || '—'} / XXXX-{profile.kyc?.aadhaarLast4 || '—'}
                </span>
              </div>
              <div>
                <span className="text-slate-500 block">Bank</span>
                <span className="font-semibold">
                  {profile.bank?.bankName || '—'} ({profile.bank?.bankIfsc || '—'})
                </span>
              </div>
              <div>
                <span className="text-slate-500 block">Account Number</span>
                <span className="font-semibold">{profile.bank?.bankAccountMasked || '—'}</span>
              </div>
            </div>
            <button
              type="button"
              onClick={loadDashboard}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-primary text-on-primary text-xs font-semibold cursor-pointer"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              <span>Refresh Status</span>
            </button>
          </section>
        ) : profile?.status === 'REJECTED' ? (
          <section className="max-w-2xl mx-auto rounded-3xl bg-surface-container-lowest border border-red-500/30 p-8 space-y-5 shadow-sm">
            <div className="w-12 h-12 rounded-2xl bg-red-500/15 text-red-600 flex items-center justify-center">
              <XCircle className="w-6 h-6" />
            </div>
            <div className="space-y-2">
              <h1 className="text-2xl font-bold text-heading">Application Not Approved</h1>
              <p className="text-sm text-slate-600 dark:text-slate-300">
                Unfortunately, your affiliate application was declined during verification.
              </p>
              {profile.rejectionReason ? (
                <div className="rounded-xl bg-red-500/10 border border-red-500/20 p-3 text-xs text-red-700 dark:text-red-300">
                  <strong>Reason:</strong> {profile.rejectionReason}
                </div>
              ) : null}
            </div>
            <button
              type="button"
              onClick={() => {
                clearAffiliateToken();
                navigateSpa('/affiliate/signup');
              }}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-primary text-on-primary text-xs font-semibold cursor-pointer"
            >
              <span>Submit Updated Application</span>
            </button>
          </section>
        ) : profile ? (
          <>
            {/* Top Welcome & Share Link Card */}
            <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
              <div>
                <h1 className="text-2xl sm:text-3xl font-bold text-heading">
                  Welcome back, {profile.name}
                </h1>
                <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-300 mt-1">
                  Partner Code: <span className="font-mono font-bold text-primary">{profile.affiliateCode}</span> • Commission Rate:{' '}
                  <strong>{affConfig.commissionPercent}%</strong> • Min Payout: <strong>₹{affConfig.minWithdrawalInr}</strong>
                </p>
              </div>
              <div className="flex items-center gap-2.5">
                <button
                  type="button"
                  onClick={loadDashboard}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-outline-variant text-xs font-semibold hover:bg-surface-container cursor-pointer"
                >
                  <RefreshCw className="w-3.5 h-3.5" />
                  <span>Refresh</span>
                </button>
                <button
                  type="button"
                  disabled={Number(stats.availableBalancePaise) < affConfig.minWithdrawalInr * 100}
                  onClick={openWithdrawModal}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-primary text-on-primary text-xs font-semibold disabled:opacity-50 cursor-pointer"
                  title={
                    Number(stats.availableBalancePaise) < affConfig.minWithdrawalInr * 100
                      ? `Minimum withdrawal is ₹${affConfig.minWithdrawalInr}`
                      : 'Request bank payout'
                  }
                >
                  <Landmark className="w-3.5 h-3.5" />
                  <span>Request Withdrawal</span>
                </button>
              </div>
            </div>

            {withdrawNotice ? (
              <div className="rounded-xl border border-emerald-500/30 bg-emerald-500/10 p-3.5 flex items-center justify-between gap-2 text-xs sm:text-sm text-emerald-700 dark:text-emerald-300">
                <span>{withdrawNotice}</span>
                <button type="button" onClick={() => setWithdrawNotice('')} className="cursor-pointer">
                  <X className="w-4 h-4" />
                </button>
              </div>
            ) : null}

            {/* Unique Share URL Banner */}
            <section className="rounded-2xl bg-gradient-to-r from-[#064e3b] to-[#0f766e] text-white p-6 flex flex-col md:flex-row md:items-center justify-between gap-4 shadow-sm">
              <div className="space-y-1">
                <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-200">
                  <Share2 className="w-3.5 h-3.5" />
                  <span>Your Unique Affiliate Partner Link</span>
                </div>
                <p className="text-xs sm:text-sm text-emerald-100/90">
                  Share this link with candidates and recruiters. Both portals track signups & paid plans automatically.
                </p>
              </div>
              <div className="flex items-center gap-2 bg-black/25 border border-white/20 rounded-xl px-3.5 py-2">
                <code className="text-xs sm:text-sm font-mono text-amber-200 truncate max-w-[240px] sm:max-w-md">
                  {shareUrl}
                </code>
                <button
                  type="button"
                  onClick={() => handleCopyShareUrl(shareUrl)}
                  className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-amber-400 text-slate-950 font-semibold text-xs hover:bg-amber-300 transition-colors shrink-0 cursor-pointer"
                >
                  {copied ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                  <span>{copied ? 'Copied' : 'Copy Link'}</span>
                </button>
              </div>
            </section>

            {/* 4 KPI Cards */}
            <section className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4">
              <div className="rounded-2xl bg-surface-container-lowest border border-outline-variant p-5">
                <div className="flex items-center justify-between text-xs text-slate-500">
                  <span>Available Balance</span>
                  <Wallet className="w-4 h-4 text-emerald-600" />
                </div>
                <div className="text-2xl font-bold text-heading mt-2">{formatInr(stats.availableBalancePaise)}</div>
                <div className="text-[11px] text-slate-500 mt-1">Withdrawable (min ₹{affConfig.minWithdrawalInr})</div>
              </div>

              <div className="rounded-2xl bg-surface-container-lowest border border-outline-variant p-5">
                <div className="flex items-center justify-between text-xs text-slate-500">
                  <span>Total Earned</span>
                  <BadgeIndianRupee className="w-4 h-4 text-primary" />
                </div>
                <div className="text-2xl font-bold text-heading mt-2">{formatInr(stats.totalEarnedPaise)}</div>
                <div className="text-[11px] text-slate-500 mt-1">Paid out: {formatInr(stats.totalWithdrawnPaise)}</div>
              </div>

              <div className="rounded-2xl bg-surface-container-lowest border border-outline-variant p-5">
                <div className="flex items-center justify-between text-xs text-slate-500">
                  <span>Pending Withdrawal</span>
                  <Clock className="w-4 h-4 text-amber-500" />
                </div>
                <div className="text-2xl font-bold text-heading mt-2">{formatInr(stats.pendingWithdrawalPaise)}</div>
                <div className="text-[11px] text-slate-500 mt-1">Awaiting admin bank transfer</div>
              </div>

              <div className="rounded-2xl bg-surface-container-lowest border border-outline-variant p-5">
                <div className="flex items-center justify-between text-xs text-slate-500">
                  <span>Attributed Signups</span>
                  <Users className="w-4 h-4 text-indigo-500" />
                </div>
                <div className="text-2xl font-bold text-heading mt-2">{stats.totalSignups}</div>
                <div className="text-[11px] text-slate-500 mt-1">
                  {studentCount} Students • {recruiterCount} Recruiters • {stats.paidConversions} Paid
                </div>
              </div>
            </section>

            {/* Activity Tabs */}
            <section className="rounded-2xl bg-surface-container-lowest border border-outline-variant overflow-hidden">
              <div className="flex flex-wrap border-b border-outline-variant px-4 pt-3 gap-2">
                {[
                  { id: 'referrals', label: `Attributed Signups (${data.referrals?.length || 0})` },
                  { id: 'commissions', label: `Commissions (${data.commissions?.length || 0})` },
                  { id: 'withdrawals', label: `Withdrawals (${data.withdrawals?.length || 0})` }
                ].map((t) => (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => setActiveTab(t.id)}
                    className={`px-4 py-2.5 text-xs font-semibold border-b-2 transition-colors cursor-pointer ${
                      activeTab === t.id
                        ? 'border-primary text-primary'
                        : 'border-transparent text-slate-500 hover:text-on-surface'
                    }`}
                  >
                    {t.label}
                  </button>
                ))}
              </div>

              <div className="p-4 sm:p-6 overflow-x-auto">
                {activeTab === 'referrals' ? (
                  data.referrals?.length ? (
                    <table className="w-full text-left text-xs sm:text-sm">
                      <thead>
                        <tr className="border-b border-outline-variant text-slate-500 text-xs">
                          <th className="pb-3 font-semibold">User</th>
                          <th className="pb-3 font-semibold">Portal</th>
                          <th className="pb-3 font-semibold">Joined</th>
                          <th className="pb-3 font-semibold">Status</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-outline-variant/60">
                        {data.referrals.map((r) => (
                          <tr key={r.id}>
                            <td className="py-3 pr-4">
                              <div className="font-semibold text-heading">{r.emailMasked}</div>
                            </td>
                            <td className="py-3 pr-4">
                              <span className="px-2 py-0.5 rounded-full text-[11px] font-semibold bg-surface-container border border-outline-variant">
                                {r.role === 'RECRUITER' ? 'Recruiter' : 'Student'}
                              </span>
                            </td>
                            <td className="py-3 pr-4 text-xs text-slate-500">{formatDate(r.joinedAt)}</td>
                            <td className="py-3">
                              {r.status === 'PAID' ? (
                                <span className="px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-emerald-500/15 text-emerald-700 dark:text-emerald-300">
                                  Paid • {r.purchasesCount} plan{r.purchasesCount === 1 ? '' : 's'} ({formatInr(r.commissionPaise)} earned)
                                </span>
                              ) : (
                                <span className="px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-slate-500/10 text-slate-600 dark:text-slate-300">
                                  Free Signup (₹0 yet)
                                </span>
                              )}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  ) : (
                    <p className="text-sm text-slate-500 py-6 text-center">
                      No signups yet. Share your link above to start attributing candidates and recruiters!
                    </p>
                  )
                ) : null}

                {activeTab === 'commissions' ? (
                  data.commissions?.length ? (
                    <table className="w-full text-left text-xs sm:text-sm">
                      <thead>
                        <tr className="border-b border-outline-variant text-slate-500 text-xs">
                          <th className="pb-3 font-semibold">Date</th>
                          <th className="pb-3 font-semibold">Plan</th>
                          <th className="pb-3 font-semibold">Paid Amount</th>
                          <th className="pb-3 font-semibold">Your Commission</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-outline-variant/60">
                        {data.commissions.map((c) => (
                          <tr key={c.id}>
                            <td className="py-3 pr-4 text-xs text-slate-500">{formatDate(c.createdAt)}</td>
                            <td className="py-3 pr-4 font-mono text-xs">{c.planType || 'Plan'}</td>
                            <td className="py-3 pr-4">{formatInr(c.planAmountPaise)}</td>
                            <td className="py-3 font-bold text-emerald-600">
                              +{formatInr(c.commissionPaise)} ({c.commissionPercent}%)
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  ) : (
                    <p className="text-sm text-slate-500 py-6 text-center">
                      No commissions earned yet. Commissions credit automatically when an attributed user buys a paid plan.
                    </p>
                  )
                ) : null}

                {activeTab === 'withdrawals' ? (
                  data.withdrawals?.length ? (
                    <table className="w-full text-left text-xs sm:text-sm">
                      <thead>
                        <tr className="border-b border-outline-variant text-slate-500 text-xs">
                          <th className="pb-3 font-semibold">Requested</th>
                          <th className="pb-3 font-semibold">Amount</th>
                          <th className="pb-3 font-semibold">Status</th>
                          <th className="pb-3 font-semibold">UTR / Admin Note</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-outline-variant/60">
                        {data.withdrawals.map((w) => (
                          <tr key={w.id}>
                            <td className="py-3 pr-4 text-xs text-slate-500">{formatDate(w.requestedAt)}</td>
                            <td className="py-3 pr-4 font-semibold">{formatInr(w.amountPaise)}</td>
                            <td className="py-3 pr-4">
                              <span
                                className={`px-2.5 py-0.5 rounded-full text-[11px] font-semibold ${
                                  w.status === 'PAID'
                                    ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
                                    : w.status === 'REJECTED'
                                    ? 'bg-red-500/15 text-red-700 dark:text-red-300'
                                    : 'bg-amber-500/15 text-amber-700 dark:text-amber-300'
                                }`}
                              >
                                {w.status}
                              </span>
                            </td>
                            <td className="py-3 text-xs text-slate-600 dark:text-slate-300">
                              {w.utrReference ? (
                                <span className="font-mono font-semibold text-heading">UTR: {w.utrReference}</span>
                              ) : w.adminNote ? (
                                <span>{w.adminNote}</span>
                              ) : (
                                '—'
                              )}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  ) : (
                    <p className="text-sm text-slate-500 py-6 text-center">No withdrawal requests yet.</p>
                  )
                ) : null}
              </div>
            </section>
          </>
        ) : null}
      </main>

      {/* Withdrawal Request Modal */}
      {showWithdrawModal && profile ? (
        <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="w-full max-w-md rounded-2xl bg-surface-container-lowest border border-outline-variant p-6 space-y-5 shadow-xl">
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-bold text-heading">Request Payout Withdrawal</h2>
              <button
                type="button"
                onClick={() => setShowWithdrawModal(false)}
                className="p-1 text-slate-400 hover:text-on-surface cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="rounded-xl bg-background border border-outline-variant p-3.5 text-xs space-y-1">
              <div className="text-slate-500">Payout Bank Account</div>
              <div className="font-semibold text-heading">
                {profile.bank?.bankAccountHolder} • {profile.bank?.bankName}
              </div>
              <div className="font-mono text-slate-600 dark:text-slate-300">
                A/C {profile.bank?.bankAccountMasked} • IFSC {profile.bank?.bankIfsc}
                {profile.bank?.upiId ? ` • UPI ${profile.bank.upiId}` : ''}
              </div>
            </div>

            {withdrawError ? (
              <div className="rounded-xl border border-red-500/30 bg-red-500/10 p-3 text-xs text-red-700 dark:text-red-300">
                {withdrawError}
              </div>
            ) : null}

            <form onSubmit={handleWithdrawalSubmit} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold mb-1.5">
                  Withdrawal Amount in ₹ (Available: {formatInr(stats.availableBalancePaise)})
                </label>
                <input
                  type="number"
                  required
                  min={affConfig.minWithdrawalInr}
                  max={Math.floor(Number(stats.availableBalancePaise) / 100)}
                  step="1"
                  value={withdrawInr}
                  onChange={(e) => setWithdrawInr(e.target.value)}
                  className="w-full rounded-xl border border-outline-variant bg-background px-3.5 py-2.5 text-sm font-semibold focus:outline-none focus:ring-2 focus:ring-primary/30"
                />
              </div>
              <div className="flex items-center justify-end gap-2.5 pt-2">
                <button
                  type="button"
                  onClick={() => setShowWithdrawModal(false)}
                  className="px-4 py-2 rounded-xl border border-outline-variant text-xs font-semibold cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={withdrawing}
                  className="px-5 py-2 rounded-xl bg-primary text-on-primary text-xs font-semibold disabled:opacity-60 cursor-pointer"
                >
                  {withdrawing ? 'Submitting...' : 'Submit Withdrawal'}
                </button>
              </div>
            </form>
          </div>
        </div>
      ) : null}
    </div>
  );
}
