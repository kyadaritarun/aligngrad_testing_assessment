import { useState } from 'react';
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  Award,
  CheckCircle2,
  Eye,
  EyeOff,
  Lock,
  Mail,
  ShieldCheck,
  Sparkles,
  Users
} from 'lucide-react';
import ThemeToggle from '../../../components/ui/ThemeToggle';
import GoogleAuthButton from '../../../components/ui/GoogleAuthButton';
import ForgotPasswordModal from '../../Auth/components/ForgotPasswordModal';
import VerificationPinModal from '../../Auth/components/VerificationPinModal';
import MentorProfileForm from '../components/MentorProfileForm';
import { mentorLogin, mentorSignup } from '../mentorApi';
import {
  applySingleFieldError,
  focusFirstFieldError,
  mapServerValidationErrors,
  removeFieldError,
  validateMentorSignupForm
} from '../mentorFormValidation';

const EMPTY_MENTOR_DRAFT = {
  name: '',
  phone: '',
  location: '',
  headline: '',
  avatarUrl: '',
  profession: '',
  organization: '',
  experienceYears: '',
  education: [{ degree: '', fieldOfStudy: '', institution: '', startYear: '', endYear: '' }],
  mentorshipTopics: ['Career Roadmap', 'Mock Technical Interviews'],
  mentorshipBio: '',
  sessionFormat: '1:1 Online',
  targetAudience: ['College Students', 'Fresh Graduates'],
  certifications: [],
  skills: [],
  languages: ['English'],
  linkedinUrl: '',
  portfolioUrl: '',
  maxMentees: 5,
  acceptingRequests: true
};

function cleanDraftForSignup(draft) {
  return {
    ...draft,
    experienceYears: Number(draft.experienceYears) || 0,
    education: (draft.education || []).filter((e) => e.degree?.trim() && e.institution?.trim()),
    certifications: (draft.certifications || []).filter((c) => c.title?.trim() && c.issuer?.trim())
  };
}

export default function MentorAuthPage({
  setToken,
  setUser,
  theme,
  toggleTheme,
  initialAuthMode = 'login'
}) {
  const [mode, setMode] = useState(initialAuthMode === 'signup' ? 'signup' : 'login');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [mentorDraft, setMentorDraft] = useState(EMPTY_MENTOR_DRAFT);
  const [fieldErrors, setFieldErrors] = useState({});
  const [loginErrors, setLoginErrors] = useState({});
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  // OTP Verification & Forgot Password Modals
  const [verificationOpen, setVerificationOpen] = useState(false);
  const [verificationEmail, setVerificationEmail] = useState('');
  const [forgotOpen, setForgotOpen] = useState(false);

  const navigateHome = (path = '/') => {
    window.history.pushState({}, '', path);
    window.dispatchEvent(new PopStateEvent('popstate'));
  };

  const finishAuth = (data) => {
    if (data?.user && data.user.role !== 'MENTOR') {
      setError('This account belongs to another portal. Please sign in with a Mentor account.');
      return;
    }
    setToken(data.token);
    setUser(data.user);
    window.history.pushState({}, '', '/');
    window.dispatchEvent(new PopStateEvent('popstate'));
  };

  const clearSignupError = (key) => {
    setFieldErrors((prev) => removeFieldError(prev, key));
  };

  const handleSignupFieldBlur = (key) => {
    setFieldErrors((prev) => applySingleFieldError(prev, key, { email, password, profile: mentorDraft }));
  };

  const handleLoginSubmit = async (e) => {
    e.preventDefault();
    setError('');

    const lErrs = {};
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      lErrs.email = 'Enter a valid email address.';
    }
    if (!password) {
      lErrs.password = 'Password is required.';
    }
    if (Object.keys(lErrs).length > 0) {
      setLoginErrors(lErrs);
      setError('Please fill in the highlighted required fields.');
      focusFirstFieldError(lErrs);
      return;
    }

    setLoginErrors({});
    setLoading(true);
    try {
      const res = await mentorLogin({ email: email.trim(), password });
      if (res?.needsVerification) {
        setVerificationEmail(email.trim().toLowerCase());
        setVerificationOpen(true);
        return;
      }
      finishAuth(res);
    } catch (err) {
      setError(err.message || 'Could not sign in.');
    } finally {
      setLoading(false);
    }
  };

  const handleSignupSubmit = async (e) => {
    e.preventDefault();
    setError('');

    const errs = validateMentorSignupForm({ email, password, mentorDraft });
    if (Object.keys(errs).length > 0) {
      setFieldErrors(errs);
      const count = Object.keys(errs).length;
      setError(`Please fill in the highlighted required fields (${count} ${count === 1 ? 'field needs' : 'fields need'} attention).`);
      focusFirstFieldError(errs);
      return;
    }

    setFieldErrors({});
    setLoading(true);
    try {
      const cleanEmail = email.trim().toLowerCase();
      const res = await mentorSignup({
        name: mentorDraft.name.trim(),
        email: cleanEmail,
        password,
        mentorProfile: cleanDraftForSignup(mentorDraft)
      });
      if (res?.needsVerification) {
        setVerificationEmail(cleanEmail);
        setVerificationOpen(true);
        return;
      }
      finishAuth(res);
    } catch (err) {
      const serverErrs = mapServerValidationErrors(err);
      if (Object.keys(serverErrs).length > 0) {
        setFieldErrors((prev) => ({ ...prev, ...serverErrs }));
        focusFirstFieldError(serverErrs);
      }
      setError(err.message || 'Could not create mentor account.');
    } finally {
      setLoading(false);
    }
  };

  const isSignup = mode === 'signup';

  return (
    <div className="theme-jobsplanet min-h-screen w-full bg-background text-on-surface font-sans antialiased flex flex-col">
      {/* Header */}
      <header className="sticky top-0 z-30 flex justify-between items-center w-full px-4 sm:px-8 h-20 bg-surface-container-lowest/90 border-b border-outline-variant backdrop-blur-md">
        <div className="flex items-center gap-3">
          <a
            href="/"
            onClick={(e) => {
              e.preventDefault();
              navigateHome('/');
            }}
            className="flex items-center gap-2"
          >
            <img
              alt="AlignGrad Logo"
              className="h-10 sm:h-11 w-auto object-contain"
              src={theme === 'dark' ? '/a_g_logo_dark.webp' : '/a_g_logo.webp'}
            />
          </a>
          <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border border-emerald-500/25">
            Mentor Portal
          </span>
        </div>

        <div className="flex items-center gap-2.5">
          <button
            type="button"
            onClick={() => navigateHome('/mentor')}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-semibold border border-outline-variant hover:bg-surface-container transition-colors cursor-pointer"
          >
            <ArrowLeft className="w-3.5 h-3.5 text-primary" />
            <span>Mentor Overview</span>
          </button>
          <button
            type="button"
            onClick={() => navigateHome('/')}
            className="hidden sm:inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-semibold border border-outline-variant hover:bg-surface-container transition-colors cursor-pointer"
          >
            <span>Home</span>
          </button>
          <ThemeToggle theme={theme} toggleTheme={toggleTheme} />
        </div>
      </header>

      <main className="flex-1 max-w-6xl w-full mx-auto px-4 sm:px-8 py-10 space-y-8">
        {/* Top Portal Switcher & Intro */}
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="space-y-2 max-w-2xl">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-primary/10 text-primary text-xs font-semibold">
              <ShieldCheck className="w-4 h-4" />
              <span>Dedicated AlignGrad Mentor Workspace</span>
            </div>
            <h1 className="text-3xl sm:text-4xl font-bold text-heading tracking-tight">
              {isSignup ? 'Create Your AlignGrad Mentor Account' : 'Sign in to Your Mentor Dashboard'}
            </h1>
            <p className="text-sm text-slate-600 dark:text-slate-300">
              {isSignup
                ? 'Verify your email with a 6-digit OTP and add your education, profession, experience, mentorship focus, and certifications.'
                : 'Manage incoming student mentorship requests, mentor students matched by skill goals, and update your profile.'}
            </p>
          </div>

          <div className="inline-flex rounded-2xl bg-surface-container-lowest border border-outline-variant p-1.5 self-start">
            <button
              type="button"
              onClick={() => {
                setMode('login');
                setError('');
                setFieldErrors({});
                setLoginErrors({});
              }}
              className={`px-4 py-2 rounded-xl text-xs font-semibold transition-colors cursor-pointer ${
                !isSignup ? 'bg-primary text-on-primary shadow-xs' : 'text-on-surface hover:bg-surface-container'
              }`}
            >
              Mentor Sign in
            </button>
            <button
              type="button"
              onClick={() => {
                setMode('signup');
                setError('');
                setFieldErrors({});
                setLoginErrors({});
              }}
              className={`px-4 py-2 rounded-xl text-xs font-semibold transition-colors cursor-pointer ${
                isSignup ? 'bg-primary text-on-primary shadow-xs' : 'text-on-surface hover:bg-surface-container'
              }`}
            >
              Create Account
            </button>
          </div>
        </div>

        {error ? (
          <div className="rounded-2xl border border-red-500/40 bg-red-500/10 p-4 flex items-start gap-3 text-sm text-red-700 dark:text-red-300">
            <AlertCircle className="w-5 h-5 shrink-0 mt-0.5" />
            <span>{error}</span>
          </div>
        ) : null}

        {!isSignup ? (
          <div className="grid md:grid-cols-12 gap-8 items-start">
            <div className="md:col-span-6 rounded-3xl bg-surface-container-lowest border border-outline-variant p-7 sm:p-8 shadow-xs space-y-5">
              <h2 className="text-xl font-bold text-heading">Welcome back, Mentor</h2>

              <form noValidate onSubmit={handleLoginSubmit} className="space-y-4">
                <div data-field-error="email">
                  <label
                    className={`block text-xs font-semibold mb-1.5 transition-colors ${
                      loginErrors.email ? 'text-red-600 dark:text-red-400' : 'text-on-surface'
                    }`}
                  >
                    Email Address <span className="text-red-500">*</span>
                  </label>
                  <div className="relative">
                    <Mail className={`w-4 h-4 absolute left-3 top-3 ${loginErrors.email ? 'text-red-500' : 'text-slate-400'}`} />
                    <input
                      type="email"
                      value={email}
                      onChange={(e) => {
                        setEmail(e.target.value);
                        if (loginErrors.email) setLoginErrors((prev) => ({ ...prev, email: '' }));
                      }}
                      placeholder="mentor@company.com"
                      aria-invalid={Boolean(loginErrors.email)}
                      className={`w-full rounded-xl border pl-9 pr-3.5 py-2.5 text-sm focus:outline-none focus:ring-2 transition-colors ${
                        loginErrors.email
                          ? 'border-red-500 bg-red-500/[0.04] ring-2 ring-red-500/20 focus:border-red-500 focus:ring-red-500/30'
                          : 'border-outline-variant bg-background focus:ring-primary/30'
                      }`}
                    />
                  </div>
                  {loginErrors.email ? (
                    <p className="mt-1 text-xs font-medium text-red-600 dark:text-red-400">{loginErrors.email}</p>
                  ) : null}
                </div>

                <div data-field-error="password">
                  <div className="flex items-center justify-between mb-1.5">
                    <label
                      className={`block text-xs font-semibold transition-colors ${
                        loginErrors.password ? 'text-red-600 dark:text-red-400' : 'text-on-surface'
                      }`}
                    >
                      Password <span className="text-red-500">*</span>
                    </label>
                    <button
                      type="button"
                      onClick={() => setForgotOpen(true)}
                      className="text-xs font-semibold text-primary hover:underline cursor-pointer"
                    >
                      Forgot password?
                    </button>
                  </div>
                  <div className="relative">
                    <Lock className={`w-4 h-4 absolute left-3 top-3 ${loginErrors.password ? 'text-red-500' : 'text-slate-400'}`} />
                    <input
                      type={showPassword ? 'text' : 'password'}
                      value={password}
                      onChange={(e) => {
                        setPassword(e.target.value);
                        if (loginErrors.password) setLoginErrors((prev) => ({ ...prev, password: '' }));
                      }}
                      placeholder="Enter your password"
                      aria-invalid={Boolean(loginErrors.password)}
                      className={`w-full rounded-xl border pl-9 pr-10 py-2.5 text-sm focus:outline-none focus:ring-2 transition-colors ${
                        loginErrors.password
                          ? 'border-red-500 bg-red-500/[0.04] ring-2 ring-red-500/20 focus:border-red-500 focus:ring-red-500/30'
                          : 'border-outline-variant bg-background focus:ring-primary/30'
                      }`}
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
                  {loginErrors.password ? (
                    <p className="mt-1 text-xs font-medium text-red-600 dark:text-red-400">{loginErrors.password}</p>
                  ) : null}
                </div>

                <button
                  type="submit"
                  disabled={loading}
                  className="w-full inline-flex items-center justify-center gap-2 py-2.5 px-5 rounded-xl bg-primary text-on-primary font-semibold text-sm hover:opacity-95 disabled:opacity-60 transition-opacity cursor-pointer"
                >
                  <span>{loading ? 'Signing in...' : 'Sign in to Mentor Dashboard'}</span>
                  <ArrowRight className="w-4 h-4" />
                </button>
              </form>

              <div className="flex items-center gap-3 text-xs text-slate-400">
                <span className="h-px flex-1 bg-outline-variant" />
                <span>or</span>
                <span className="h-px flex-1 bg-outline-variant" />
              </div>

              <div className="min-h-[48px]">
                <GoogleAuthButton role="MENTOR" onSuccess={finishAuth} onError={setError} />
              </div>
            </div>

            <div className="md:col-span-6 rounded-3xl bg-gradient-to-br from-[#022c22] via-[#064e3b] to-[#0f172a] text-white p-8 space-y-6">
              <div className="text-xs font-semibold uppercase tracking-wider text-emerald-200">
                Why Mentor on AlignGrad?
              </div>
              <h3 className="text-2xl font-bold leading-snug">
                Guide verified students who already proved their commitment
              </h3>
              <ul className="space-y-4 text-sm text-emerald-50">
                <li className="flex items-start gap-3">
                  <CheckCircle2 className="w-5 h-5 text-emerald-300 shrink-0 mt-0.5" />
                  <span>See each student&apos;s verified test scores, career goals, and education before accepting</span>
                </li>
                <li className="flex items-start gap-3">
                  <Users className="w-5 h-5 text-emerald-300 shrink-0 mt-0.5" />
                  <span>Set your own mentee capacity and pause requests anytime from your dashboard</span>
                </li>
                <li className="flex items-start gap-3">
                  <Award className="w-5 h-5 text-emerald-300 shrink-0 mt-0.5" />
                  <span>Showcase your certifications, education, and industry experience to stand out</span>
                </li>
              </ul>
              <button
                type="button"
                onClick={() => setMode('signup')}
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 font-semibold text-xs cursor-pointer"
              >
                <Sparkles className="w-4 h-4" />
                <span>Create a Mentor Account</span>
              </button>
            </div>
          </div>
        ) : (
          <form noValidate onSubmit={handleSignupSubmit} className="space-y-6">
            {/* Credentials Account Block */}
            <section className="rounded-2xl bg-surface-container-lowest border border-outline-variant p-5 sm:p-6 space-y-4">
              <div className="flex items-center gap-2 font-bold text-heading text-base">
                <Mail className="w-4 h-4 text-primary" />
                <span>Login Credentials & Email OTP Verification</span>
              </div>
              <div className="grid sm:grid-cols-2 gap-4">
                <div data-field-error="email">
                  <label
                    className={`block text-xs font-semibold mb-1.5 transition-colors ${
                      fieldErrors.email ? 'text-red-600 dark:text-red-400' : 'text-on-surface'
                    }`}
                  >
                    Email Address <span className="text-red-500">*</span>{' '}
                    <span className="font-normal opacity-80">(OTP verification required)</span>
                  </label>
                  <input
                    type="email"
                    required
                    value={email}
                    onChange={(e) => {
                      setEmail(e.target.value);
                      clearSignupError('email');
                    }}
                    onBlur={() => handleSignupFieldBlur('email')}
                    placeholder="mentor@example.com"
                    aria-invalid={Boolean(fieldErrors.email)}
                    className={`w-full rounded-xl border px-3.5 py-2.5 text-sm focus:outline-none focus:ring-2 transition-colors ${
                      fieldErrors.email
                        ? 'border-red-500 bg-red-500/[0.04] ring-2 ring-red-500/20 focus:border-red-500 focus:ring-red-500/30'
                        : 'border-outline-variant bg-background focus:ring-primary/30'
                    }`}
                  />
                  {fieldErrors.email ? (
                    <p className="mt-1 text-xs font-medium text-red-600 dark:text-red-400">{fieldErrors.email}</p>
                  ) : null}
                </div>

                <div data-field-error="password">
                  <label
                    className={`block text-xs font-semibold mb-1.5 transition-colors ${
                      fieldErrors.password ? 'text-red-600 dark:text-red-400' : 'text-on-surface'
                    }`}
                  >
                    Password <span className="text-red-500">*</span>{' '}
                    <span className="font-normal opacity-80">(min 8 characters)</span>
                  </label>
                  <div className="relative">
                    <Lock className={`w-4 h-4 absolute left-3 top-3 ${fieldErrors.password ? 'text-red-500' : 'text-slate-400'}`} />
                    <input
                      type={showPassword ? 'text' : 'password'}
                      required
                      value={password}
                      onChange={(e) => {
                        setPassword(e.target.value);
                        clearSignupError('password');
                      }}
                      onBlur={() => handleSignupFieldBlur('password')}
                      placeholder="Create password"
                      aria-invalid={Boolean(fieldErrors.password)}
                      className={`w-full rounded-xl border pl-9 pr-10 py-2.5 text-sm focus:outline-none focus:ring-2 transition-colors ${
                        fieldErrors.password
                          ? 'border-red-500 bg-red-500/[0.04] ring-2 ring-red-500/20 focus:border-red-500 focus:ring-red-500/30'
                          : 'border-outline-variant bg-background focus:ring-primary/30'
                      }`}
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
                  {fieldErrors.password ? (
                    <p className="mt-1 text-xs font-medium text-red-600 dark:text-red-400">{fieldErrors.password}</p>
                  ) : null}
                </div>
              </div>
            </section>

            {/* Full Mentor Profile & Credentials */}
            <MentorProfileForm
              mode="signup"
              value={mentorDraft}
              onChange={setMentorDraft}
              fieldErrors={fieldErrors}
              onClearError={clearSignupError}
              onFieldBlur={handleSignupFieldBlur}
            />

            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pt-2">
              <div className="text-xs text-slate-500">
                After clicking create, we&apos;ll send a 6-digit OTP to verify your email address.
              </div>
              <button
                type="submit"
                disabled={loading}
                className="inline-flex items-center justify-center gap-2 px-6 py-3 rounded-xl bg-primary text-on-primary font-semibold text-sm hover:opacity-95 disabled:opacity-60 transition-opacity cursor-pointer shadow-sm"
              >
                <span>{loading ? 'Sending Verification OTP...' : 'Create Account & Send Email OTP'}</span>
                <ArrowRight className="w-4 h-4" />
              </button>
            </div>
          </form>
        )}
      </main>

      <VerificationPinModal
        isOpen={verificationOpen}
        onClose={() => setVerificationOpen(false)}
        email={verificationEmail || email}
        role="MENTOR"
        onSuccess={(data) => {
          setVerificationOpen(false);
          finishAuth(data);
        }}
      />

      <ForgotPasswordModal
        isOpen={forgotOpen}
        onClose={() => setForgotOpen(false)}
        initialEmail={email}
        role="MENTOR"
        theme={theme}
      />
    </div>
  );
}
