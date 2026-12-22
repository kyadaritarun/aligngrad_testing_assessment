import React, { useEffect, useState } from 'react';
import {
  AlertCircle,
  ArrowRight,
  Building2,
  CheckCircle2,
  Eye,
  EyeOff,
  FileText,
  Landmark,
  Lock,
  MailCheck,
  Plus,
  ShieldCheck,
  Trash2,
  Upload,
  User
} from 'lucide-react';
import AffiliateHeader, { navigateSpa } from '../components/AffiliateHeader';
import {
  sendAffiliateEmailOtp,
  setAffiliateToken,
  submitAffiliateApplication,
  verifyAffiliateEmailOtp
} from '../affiliateApi';

const ACCEPT_DOCS = '.pdf,.jpg,.jpeg,.png,.webp';
const PAN_REGEX = /^[A-Z]{5}[0-9]{4}[A-Z]$/;
const IFSC_REGEX = /^[A-Z]{4}0[A-Z0-9]{6}$/;

function formatBytes(bytes) {
  if (!bytes) return '0 KB';
  if (bytes < 1024 * 1024) return `${Math.max(1, Math.round(bytes / 1024))} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

function validateApplyForm(form, panDoc, aadhaarDoc, emailVerificationToken) {
  const errors = {};
  if (form.name.trim().length < 2) errors.name = 'Full name is required (min 2 characters).';
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email.trim())) {
    errors.email = 'Enter a valid email address.';
  } else if (!emailVerificationToken) {
    errors.email = 'Verify your email address with OTP before submitting.';
  }
  if (!/^[0-9+\-\s()]{8,20}$/.test(form.phone.trim())) errors.phone = 'Enter a valid phone number (8–20 digits).';
  if (form.password.length < 8) errors.password = 'Password must be at least 8 characters.';
  else if (/\s/.test(form.password)) errors.password = 'Password cannot contain spaces.';
  if (form.address.trim().length < 8) errors.address = 'Full address is required (min 8 characters).';
  if (form.bankAccountHolder.trim().length < 2) errors.bankAccountHolder = 'Account holder name is required.';
  if (form.bankName.trim().length < 2) errors.bankName = 'Bank name is required.';
  if (!/^[0-9]{6,22}$/.test(form.bankAccountNumber.trim())) {
    errors.bankAccountNumber = 'Enter a valid bank account number (6–22 digits).';
  }
  if (!IFSC_REGEX.test(form.bankIfsc.trim().toUpperCase())) {
    errors.bankIfsc = 'Enter a valid 11-character IFSC code (e.g., HDFC0001234).';
  }
  if (!PAN_REGEX.test(form.panNumber.trim().toUpperCase())) {
    errors.panNumber = 'Enter a valid 10-character PAN (e.g., ABCDE1234F).';
  }
  if (!/^\d{4}$/.test(form.aadhaarLast4.trim())) {
    errors.aadhaarLast4 = 'Enter the last 4 digits of Aadhaar.';
  }
  if (!panDoc) errors.panDoc = 'Please upload your PAN Card document.';
  if (!aadhaarDoc) errors.aadhaarDoc = 'Please upload your Aadhaar document.';
  return errors;
}

function FieldError({ message }) {
  if (!message) return null;
  return <p className="mt-1 text-xs font-medium text-red-600 dark:text-red-400">{message}</p>;
}

export default function AffiliateApplyPage({ theme, toggleTheme }) {
  const [form, setForm] = useState({
    name: '',
    email: '',
    password: '',
    phone: '',
    address: '',
    bankAccountHolder: '',
    bankAccountNumber: '',
    bankIfsc: '',
    bankName: '',
    upiId: '',
    panNumber: '',
    aadhaarLast4: ''
  });
  const [showPassword, setShowPassword] = useState(false);

  // Email OTP state
  const [otpSent, setOtpSent] = useState(false);
  const [otpInput, setOtpInput] = useState('');
  const [otpCooldown, setOtpCooldown] = useState(0);
  const [sendingOtp, setSendingOtp] = useState(false);
  const [verifyingOtp, setVerifyingOtp] = useState(false);
  const [otpError, setOtpError] = useState('');
  const [otpInfo, setOtpInfo] = useState('');
  const [emailVerificationToken, setEmailVerificationToken] = useState('');

  const [panDoc, setPanDoc] = useState(null);
  const [aadhaarDoc, setAadhaarDoc] = useState(null);
  const [otherDocs, setOtherDocs] = useState([]);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [fieldErrors, setFieldErrors] = useState({});

  useEffect(() => {
    if (otpCooldown <= 0) return undefined;
    const t = setTimeout(() => setOtpCooldown((c) => Math.max(0, c - 1)), 1000);
    return () => clearTimeout(t);
  }, [otpCooldown]);

  const clearFieldError = (key) => {
    setFieldErrors((prev) => {
      if (!prev[key]) return prev;
      const next = { ...prev };
      delete next[key];
      return next;
    });
  };

  const handleField = (key) => (e) => {
    let val = e.target.value;
    if (key === 'panNumber' || key === 'bankIfsc') val = val.toUpperCase();
    if (key === 'aadhaarLast4') val = val.replace(/\D/g, '').slice(0, 4);
    if (key === 'email') {
      setEmailVerificationToken('');
      setOtpSent(false);
      setOtpInput('');
      setOtpError('');
      setOtpInfo('');
      setOtpCooldown(0);
    }
    setForm((prev) => ({ ...prev, [key]: val }));
    clearFieldError(key);
  };

  const handleSendOtp = async () => {
    const cleanEmail = form.email.trim().toLowerCase();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      setFieldErrors((prev) => ({ ...prev, email: 'Enter a valid email address before requesting OTP.' }));
      return;
    }
    setOtpError('');
    setOtpInfo('');
    clearFieldError('email');
    setSendingOtp(true);
    try {
      const res = await sendAffiliateEmailOtp({ email: cleanEmail, name: form.name.trim() });
      setOtpSent(true);
      setOtpCooldown(res.cooldownSeconds || 60);
      setOtpInfo(res.message || `6-digit code sent to ${cleanEmail}`);
    } catch (err) {
      setFieldErrors((prev) => ({ ...prev, email: err.message || 'Could not send OTP.' }));
      setOtpError(err.message || 'Could not send OTP.');
    } finally {
      setSendingOtp(false);
    }
  };

  const handleVerifyOtp = async () => {
    const cleanOtp = otpInput.trim();
    if (!/^\d{6}$/.test(cleanOtp)) {
      setOtpError('Enter the 6-digit OTP sent to your email.');
      return;
    }
    setOtpError('');
    setVerifyingOtp(true);
    try {
      const res = await verifyAffiliateEmailOtp({ email: form.email.trim().toLowerCase(), otp: cleanOtp });
      setEmailVerificationToken(res.emailVerificationToken);
      setOtpSent(false);
      setOtpInfo('');
      clearFieldError('email');
    } catch (err) {
      setOtpError(err.message || 'Invalid OTP code.');
    } finally {
      setVerifyingOtp(false);
    }
  };

  const handleAddOtherDocs = (e) => {
    const picked = Array.from(e.target.files || []);
    if (!picked.length) return;
    setOtherDocs((prev) => [...prev, ...picked].slice(0, 5));
    e.target.value = '';
  };

  const removeOtherDoc = (idx) => {
    setOtherDocs((prev) => prev.filter((_, i) => i !== idx));
  };

  const focusFirstError = (errs) => {
    const firstKey = Object.keys(errs)[0];
    if (!firstKey) return;
    const el = document.querySelector(`[data-field="${firstKey}"]`);
    el?.scrollIntoView?.({ behavior: 'smooth', block: 'center' });
    el?.focus?.();
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');

    const clientErrors = validateApplyForm(form, panDoc, aadhaarDoc, emailVerificationToken);
    if (Object.keys(clientErrors).length > 0) {
      setFieldErrors(clientErrors);
      setError(Object.values(clientErrors)[0]);
      focusFirstError(clientErrors);
      return;
    }

    setFieldErrors({});
    setSubmitting(true);
    try {
      const fd = new FormData();
      Object.entries(form).forEach(([k, v]) => {
        if (v !== undefined && v !== null) fd.append(k, String(v).trim());
      });
      fd.append('emailVerificationToken', emailVerificationToken);
      fd.append('panDoc', panDoc);
      fd.append('aadhaarDoc', aadhaarDoc);
      otherDocs.forEach((file) => fd.append('otherDocs', file));

      const res = await submitAffiliateApplication(fd);
      if (res?.token) {
        setAffiliateToken(res.token);
      }
      navigateSpa('/affiliate/dashboard');
    } catch (err) {
      const serverFields = err?.data?.fieldErrors;
      if (serverFields && typeof serverFields === 'object' && Object.keys(serverFields).length > 0) {
        setFieldErrors(serverFields);
        focusFirstError(serverFields);
      }
      setError(err.message || 'Could not submit application. Please verify all fields.');
    } finally {
      setSubmitting(false);
    }
  };

  const inputClass = (key, extra = '') =>
    `w-full rounded-xl border bg-background px-3.5 py-2.5 text-sm text-on-surface placeholder:text-slate-400 focus:outline-none focus:ring-2 ${extra} ${
      fieldErrors[key]
        ? 'border-red-500 ring-2 ring-red-500/20 focus:border-red-500 focus:ring-red-500/30'
        : 'border-outline-variant focus:ring-primary/30 focus:border-primary'
    }`;

  const labelClass = (key) =>
    `block text-xs font-semibold mb-1.5 ${fieldErrors[key] ? 'text-red-600 dark:text-red-400' : 'text-on-surface'}`;

  return (
    <div className="theme-jobsplanet min-h-screen w-full bg-background text-on-surface font-sans antialiased">
      <AffiliateHeader
        theme={theme}
        toggleTheme={toggleTheme}
        rightActions={
          <button
            type="button"
            onClick={() => navigateSpa('/affiliate/login')}
            className="px-3.5 py-2 rounded-xl text-xs font-semibold text-on-surface border border-outline-variant hover:bg-surface-container transition-colors cursor-pointer"
          >
            Partner Sign in
          </button>
        }
      />

      <main className="max-w-4xl mx-auto px-4 sm:px-8 py-10">
        <div className="mb-8 space-y-2">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-primary/10 text-primary text-xs font-semibold">
            <ShieldCheck className="w-4 h-4" />
            <span>Affiliate KYC & Bank Onboarding</span>
          </div>
          <h1 className="text-2xl sm:text-3xl font-bold text-heading">
            Apply to become an AlignGrad Affiliate
          </h1>
          <p className="text-sm text-slate-600 dark:text-slate-300">
            Submit your contact info, bank payout details, and KYC documents. Once our admin approves your profile, your unique referral link unlocks automatically.
          </p>
        </div>

        {error ? (
          <div className="mb-6 rounded-2xl border border-red-500/40 bg-red-500/10 p-4 flex items-start gap-3 text-sm text-red-700 dark:text-red-300">
            <AlertCircle className="w-5 h-5 shrink-0 mt-0.5" />
            <span>{error}</span>
          </div>
        ) : null}

        <form noValidate onSubmit={handleSubmit} className="space-y-6">
          {/* Section 1: Personal & Login Info */}
          <section className="rounded-2xl bg-surface-container-lowest border border-outline-variant p-6 space-y-4">
            <div className="flex items-center gap-2 text-heading font-bold text-base">
              <User className="w-4 h-4 text-primary" />
              <span>1. Personal & Partner Account</span>
            </div>
            <div className="grid sm:grid-cols-2 gap-4">
              <div>
                <label className={labelClass('name')}>Full Name *</label>
                <input
                  data-field="name"
                  type="text"
                  value={form.name}
                  onChange={handleField('name')}
                  placeholder="Enter your legal full name"
                  className={inputClass('name')}
                />
                <FieldError message={fieldErrors.name} />
              </div>

              <div>
                <label className={labelClass('email')}>Email Address * (OTP verification required)</label>
                <div className="flex gap-2">
                  <input
                    data-field="email"
                    type="email"
                    value={form.email}
                    onChange={handleField('email')}
                    placeholder="partner@example.com"
                    className={inputClass('email', 'flex-1')}
                  />
                  {emailVerificationToken ? (
                    <span className="inline-flex items-center gap-1 px-3 py-2 rounded-xl bg-emerald-500/15 border border-emerald-500/30 text-emerald-700 dark:text-emerald-300 text-xs font-semibold shrink-0">
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      <span>Verified</span>
                    </span>
                  ) : (
                    <button
                      type="button"
                      disabled={sendingOtp || otpCooldown > 0 || !form.email.trim()}
                      onClick={handleSendOtp}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-primary text-on-primary text-xs font-semibold shrink-0 disabled:opacity-55 cursor-pointer"
                    >
                      <MailCheck className="w-3.5 h-3.5" />
                      <span>
                        {sendingOtp
                          ? 'Sending...'
                          : otpCooldown > 0
                            ? `Resend (${otpCooldown}s)`
                            : otpSent
                              ? 'Resend OTP'
                              : 'Send OTP'}
                      </span>
                    </button>
                  )}
                </div>
                <FieldError message={fieldErrors.email} />

                {otpSent && !emailVerificationToken ? (
                  <div className="mt-2.5 rounded-xl border border-primary/25 bg-primary/5 p-3 space-y-2">
                    {otpInfo ? (
                      <div className="text-[11px] font-medium text-emerald-700 dark:text-emerald-300">{otpInfo}</div>
                    ) : null}
                    <div className="flex gap-2">
                      <input
                        type="text"
                        inputMode="numeric"
                        maxLength={6}
                        value={otpInput}
                        onChange={(e) => {
                          setOtpInput(e.target.value.replace(/\D/g, '').slice(0, 6));
                          setOtpError('');
                        }}
                        placeholder="Enter 6-digit OTP"
                        className={`flex-1 rounded-lg border bg-background px-3 py-2 text-xs font-mono tracking-widest focus:outline-none focus:ring-2 ${
                          otpError
                            ? 'border-red-500 focus:ring-red-500/30'
                            : 'border-outline-variant focus:ring-primary/30'
                        }`}
                      />
                      <button
                        type="button"
                        disabled={verifyingOtp || otpInput.length !== 6}
                        onClick={handleVerifyOtp}
                        className="px-3.5 py-2 rounded-lg bg-[#064e3b] text-white text-xs font-semibold disabled:opacity-50 cursor-pointer shrink-0"
                      >
                        {verifyingOtp ? 'Checking...' : 'Verify OTP'}
                      </button>
                    </div>
                    {otpError ? (
                      <p className="text-xs font-medium text-red-600 dark:text-red-400">{otpError}</p>
                    ) : null}
                  </div>
                ) : null}
              </div>

              <div>
                <label className={labelClass('phone')}>Phone Number *</label>
                <input
                  data-field="phone"
                  type="tel"
                  value={form.phone}
                  onChange={handleField('phone')}
                  placeholder="+91 9876543210"
                  className={inputClass('phone')}
                />
                <FieldError message={fieldErrors.phone} />
              </div>
              <div>
                <label className={labelClass('password')}>Partner Portal Password * (min 8 chars)</label>
                <div className="relative">
                  <Lock className={`w-4 h-4 absolute left-3 top-3 ${fieldErrors.password ? 'text-red-500' : 'text-slate-400'}`} />
                  <input
                    data-field="password"
                    type={showPassword ? 'text' : 'password'}
                    value={form.password}
                    onChange={handleField('password')}
                    placeholder="Create a strong password"
                    className={inputClass('password', 'pl-9 pr-10')}
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((v) => !v)}
                    aria-label={showPassword ? 'Hide password' : 'Show password'}
                    className="absolute right-2.5 top-2.5 p-1 text-slate-400 hover:text-on-surface cursor-pointer"
                  >
                    {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
                <FieldError message={fieldErrors.password} />
              </div>
            </div>
            <div>
              <label className={labelClass('address')}>Full Residential / Business Address *</label>
              <textarea
                data-field="address"
                rows={2}
                value={form.address}
                onChange={handleField('address')}
                placeholder="Street address, City, State, PIN Code"
                className={inputClass('address')}
              />
              <FieldError message={fieldErrors.address} />
            </div>
          </section>

          {/* Section 2: Bank Details */}
          <section className="rounded-2xl bg-surface-container-lowest border border-outline-variant p-6 space-y-4">
            <div className="flex items-center gap-2 text-heading font-bold text-base">
              <Landmark className="w-4 h-4 text-primary" />
              <span>2. Bank Payout Details</span>
            </div>
            <div className="grid sm:grid-cols-2 gap-4">
              <div>
                <label className={labelClass('bankAccountHolder')}>Account Holder Name *</label>
                <input
                  data-field="bankAccountHolder"
                  type="text"
                  value={form.bankAccountHolder}
                  onChange={handleField('bankAccountHolder')}
                  placeholder="As printed on bank passbook"
                  className={inputClass('bankAccountHolder')}
                />
                <FieldError message={fieldErrors.bankAccountHolder} />
              </div>
              <div>
                <label className={labelClass('bankName')}>Bank Name *</label>
                <div className="relative">
                  <Building2 className={`w-4 h-4 absolute left-3 top-3 ${fieldErrors.bankName ? 'text-red-500' : 'text-slate-400'}`} />
                  <input
                    data-field="bankName"
                    type="text"
                    value={form.bankName}
                    onChange={handleField('bankName')}
                    placeholder="e.g., HDFC Bank, SBI"
                    className={inputClass('bankName', 'pl-9')}
                  />
                </div>
                <FieldError message={fieldErrors.bankName} />
              </div>
              <div>
                <label className={labelClass('bankAccountNumber')}>Bank Account Number * (6–22 digits)</label>
                <input
                  data-field="bankAccountNumber"
                  type="text"
                  inputMode="numeric"
                  maxLength={22}
                  value={form.bankAccountNumber}
                  onChange={handleField('bankAccountNumber')}
                  placeholder="Enter 6–22 digit account number"
                  className={inputClass('bankAccountNumber')}
                />
                <FieldError message={fieldErrors.bankAccountNumber} />
              </div>
              <div>
                <label className={labelClass('bankIfsc')}>IFSC Code *</label>
                <input
                  data-field="bankIfsc"
                  type="text"
                  maxLength={11}
                  value={form.bankIfsc}
                  onChange={handleField('bankIfsc')}
                  placeholder="e.g., HDFC0001234"
                  className={inputClass('bankIfsc')}
                />
                <FieldError message={fieldErrors.bankIfsc} />
              </div>
              <div className="sm:col-span-2">
                <label className={labelClass('upiId')}>UPI ID (Optional — for instant payouts)</label>
                <input
                  data-field="upiId"
                  type="text"
                  value={form.upiId}
                  onChange={handleField('upiId')}
                  placeholder="e.g., name@okhdfcbank"
                  className={inputClass('upiId')}
                />
                <FieldError message={fieldErrors.upiId} />
              </div>
            </div>
          </section>

          {/* Section 3: KYC Documents */}
          <section className="rounded-2xl bg-surface-container-lowest border border-outline-variant p-6 space-y-5">
            <div className="flex items-center gap-2 text-heading font-bold text-base">
              <FileText className="w-4 h-4 text-primary" />
              <span>3. Identity Verification (PAN & Aadhaar)</span>
            </div>

            <div className="grid sm:grid-cols-2 gap-5">
              {/* PAN */}
              <div className="rounded-xl border border-outline-variant p-4 space-y-3 bg-background/50">
                <div>
                  <label className={labelClass('panNumber')}>PAN Number *</label>
                  <input
                    data-field="panNumber"
                    type="text"
                    maxLength={10}
                    value={form.panNumber}
                    onChange={handleField('panNumber')}
                    placeholder="ABCDE1234F"
                    className={inputClass('panNumber')}
                  />
                  <FieldError message={fieldErrors.panNumber} />
                </div>
                <div>
                  <label className={labelClass('panDoc')}>Upload PAN Card * (PDF/JPG/PNG, max 5 MB)</label>
                  <label
                    data-field="panDoc"
                    className={`flex items-center justify-between gap-2 rounded-xl border border-dashed px-3.5 py-2.5 text-xs cursor-pointer transition-colors ${
                      fieldErrors.panDoc
                        ? 'border-red-500 bg-red-500/5 text-red-600 dark:text-red-400'
                        : 'border-outline-variant hover:border-primary'
                    }`}
                  >
                    <span className="truncate text-slate-600 dark:text-slate-300">
                      {panDoc ? `${panDoc.name} (${formatBytes(panDoc.size)})` : 'Choose PAN file'}
                    </span>
                    <Upload className={`w-4 h-4 shrink-0 ${fieldErrors.panDoc ? 'text-red-500' : 'text-primary'}`} />
                    <input
                      type="file"
                      accept={ACCEPT_DOCS}
                      className="hidden"
                      onChange={(e) => {
                        setPanDoc(e.target.files?.[0] || null);
                        clearFieldError('panDoc');
                      }}
                    />
                  </label>
                  <FieldError message={fieldErrors.panDoc} />
                </div>
              </div>

              {/* Aadhaar */}
              <div className="rounded-xl border border-outline-variant p-4 space-y-3 bg-background/50">
                <div>
                  <label className={labelClass('aadhaarLast4')}>Aadhaar Last 4 Digits *</label>
                  <input
                    data-field="aadhaarLast4"
                    type="text"
                    maxLength={4}
                    inputMode="numeric"
                    value={form.aadhaarLast4}
                    onChange={handleField('aadhaarLast4')}
                    placeholder="e.g., 4321"
                    className={inputClass('aadhaarLast4')}
                  />
                  <FieldError message={fieldErrors.aadhaarLast4} />
                </div>
                <div>
                  <label className={labelClass('aadhaarDoc')}>Upload Masked Aadhaar * (PDF/JPG/PNG, max 5 MB)</label>
                  <label
                    data-field="aadhaarDoc"
                    className={`flex items-center justify-between gap-2 rounded-xl border border-dashed px-3.5 py-2.5 text-xs cursor-pointer transition-colors ${
                      fieldErrors.aadhaarDoc
                        ? 'border-red-500 bg-red-500/5 text-red-600 dark:text-red-400'
                        : 'border-outline-variant hover:border-primary'
                    }`}
                  >
                    <span className="truncate text-slate-600 dark:text-slate-300">
                      {aadhaarDoc ? `${aadhaarDoc.name} (${formatBytes(aadhaarDoc.size)})` : 'Choose Aadhaar file'}
                    </span>
                    <Upload className={`w-4 h-4 shrink-0 ${fieldErrors.aadhaarDoc ? 'text-red-500' : 'text-primary'}`} />
                    <input
                      type="file"
                      accept={ACCEPT_DOCS}
                      className="hidden"
                      onChange={(e) => {
                        setAadhaarDoc(e.target.files?.[0] || null);
                        clearFieldError('aadhaarDoc');
                      }}
                    />
                  </label>
                  <FieldError message={fieldErrors.aadhaarDoc} />
                </div>
              </div>
            </div>

            {/* Extra Supporting Files */}
            <div className="rounded-xl border border-outline-variant p-4 space-y-3 bg-background/50">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <div className="text-xs font-semibold text-on-surface">
                    Other Supporting Documents (Optional — up to 5 files)
                  </div>
                  <div className="text-[11px] text-slate-500 dark:text-slate-400">
                    Cancelled cheque, bank passbook front page, GST certificate, or college/partner proof.
                  </div>
                </div>
                {otherDocs.length < 5 ? (
                  <label className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-primary/10 text-primary text-xs font-semibold cursor-pointer hover:bg-primary/15 transition-colors">
                    <Plus className="w-3.5 h-3.5" />
                    <span>Add more files</span>
                    <input
                      type="file"
                      multiple
                      accept={ACCEPT_DOCS}
                      className="hidden"
                      onChange={handleAddOtherDocs}
                    />
                  </label>
                ) : null}
              </div>

              {otherDocs.length > 0 ? (
                <ul className="space-y-2">
                  {otherDocs.map((f, idx) => (
                    <li
                      key={`${f.name}-${idx}`}
                      className="flex items-center justify-between gap-2 rounded-lg bg-surface-container-lowest border border-outline-variant px-3 py-2 text-xs"
                    >
                      <span className="truncate font-medium">
                        {f.name} <span className="text-slate-500">({formatBytes(f.size)})</span>
                      </span>
                      <button
                        type="button"
                        onClick={() => removeOtherDoc(idx)}
                        className="text-red-500 hover:text-red-600 p-1 cursor-pointer"
                        aria-label={`Remove ${f.name}`}
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </li>
                  ))}
                </ul>
              ) : (
                <div className="text-xs text-slate-400">No extra files attached.</div>
              )}
            </div>
          </section>

          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pt-2">
            <div className="flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
              <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
              <span>KYC files are stored privately and reviewed strictly for affiliate payout compliance.</span>
            </div>
            <button
              type="submit"
              disabled={submitting}
              className="inline-flex items-center justify-center gap-2 px-6 py-3 rounded-xl bg-primary text-on-primary font-semibold text-sm hover:opacity-95 disabled:opacity-60 transition-opacity cursor-pointer shadow-sm"
            >
              <span>{submitting ? 'Submitting KYC...' : 'Submit Affiliate Application'}</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>
        </form>
      </main>
    </div>
  );
}
