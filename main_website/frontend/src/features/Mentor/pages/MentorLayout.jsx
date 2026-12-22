import React, { useCallback, useEffect, useState } from 'react';
import {
  Award,
  BadgeCheck,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock,
  ExternalLink,
  Inbox,
  LayoutDashboard,
  LogOut,
  Menu,
  RefreshCw,
  ShieldAlert,
  UserCheck,
  UserCog,
  Users,
  X,
  XCircle
} from 'lucide-react';
import ThemeToggle from '../../../components/ui/ThemeToggle';
import SidebarNavItem from '../../../components/ui/SidebarNavItem';
import { getRealtime } from '../../../services/realtime';
import {
  fetchMentorDashboard,
  markMentorshipNotificationsRead,
  respondToMentorshipRequest,
  saveMentorProfile
} from '../mentorApi';
import MentorProfileForm from '../components/MentorProfileForm';
import MentorNotificationBell from '../components/MentorNotificationBell';
import {
  applySingleFieldError,
  focusFirstFieldError,
  mapServerValidationErrors,
  removeFieldError,
  validateMentorProfileForm
} from '../mentorFormValidation';

const STATUS_BADGE = {
  PENDING: 'bg-amber-500/15 text-amber-700 dark:text-amber-300 border-amber-500/30',
  ACCEPTED: 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border-emerald-500/30',
  DECLINED: 'bg-red-500/15 text-red-700 dark:text-red-300 border-red-500/30',
  COMPLETED: 'bg-blue-500/15 text-blue-700 dark:text-blue-300 border-blue-500/30',
  WITHDRAWN: 'bg-slate-500/15 text-slate-600 dark:text-slate-300 border-slate-500/30'
};

function formatDate(d) {
  if (!d) return '—';
  try {
    return new Date(d).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' });
  } catch {
    return '—';
  }
}

export default function MentorLayout({ user, token, activeTab, setActiveTab, handleLogout, theme, toggleTheme }) {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [isExpanded, setIsExpanded] = useState(true);
  const [sidebarOpen, setSidebarOpen] = useState(false);

  // Requests filter & action modal
  const [requestFilter, setRequestFilter] = useState('PENDING');
  const [actionModal, setActionModal] = useState(null); // { req, action: 'ACCEPT' | 'DECLINE' | 'COMPLETE' }
  const [actionNote, setActionNote] = useState('');
  const [acting, setActing] = useState(false);
  const [actionError, setActionError] = useState('');
  const [banner, setBanner] = useState('');

  // Editable Profile State
  const [profileForm, setProfileForm] = useState(null);
  const [profileFieldErrors, setProfileFieldErrors] = useState({});
  const [savingProfile, setSavingProfile] = useState(false);
  const [profileNotice, setProfileNotice] = useState('');
  const [profileError, setProfileError] = useState('');

  const loadDashboard = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await fetchMentorDashboard(token);
      setData(res);
      setProfileForm(res.profile);
    } catch (err) {
      setError(err.message || 'Could not load mentor dashboard.');
    } finally {
      setLoading(false);
    }
  }, [token]);

  useEffect(() => {
    loadDashboard();
  }, [loadDashboard]);

  // Listen for realtime notifications from Socket.IO
  useEffect(() => {
    const socket = getRealtime(token);
    if (!socket) return undefined;
    const onNotif = () => {
      loadDashboard();
    };
    socket.on('notification:new', onNotif);
    return () => {
      socket.off('notification:new', onNotif);
    };
  }, [token, loadDashboard]);

  const handleMarkAllRead = async () => {
    try {
      await markMentorshipNotificationsRead(token);
      await loadDashboard();
    } catch {
      // Non-fatal
    }
  };

  const openActionModal = (req, action) => {
    setActionModal({ req, action });
    setActionNote(
      action === 'ACCEPT'
        ? 'Happy to mentor you! Feel free to reach out on my email so we can schedule our first 1:1.'
        : ''
    );
    setActionError('');
  };

  const submitAction = async (e) => {
    e.preventDefault();
    if (!actionModal) return;
    if (actionModal.action === 'DECLINE' && actionNote.trim().length < 3) {
      setActionError('Please enter a short decline note for the student.');
      return;
    }
    setActing(true);
    setActionError('');
    try {
      await respondToMentorshipRequest(token, actionModal.req.id, {
        action: actionModal.action,
        note: actionNote.trim()
      });
      setActionModal(null);
      setBanner(
        actionModal.action === 'ACCEPT'
          ? `Accepted ${actionModal.req.student.name} as your mentee!`
          : actionModal.action === 'COMPLETE'
          ? `Marked mentorship with ${actionModal.req.student.name} completed.`
          : `Declined mentorship request from ${actionModal.req.student.name}.`
      );
      await loadDashboard();
    } catch (err) {
      setActionError(err.message || 'Could not update request.');
    } finally {
      setActing(false);
    }
  };

  const clearProfileFieldError = (key) => {
    setProfileFieldErrors((prev) => removeFieldError(prev, key));
  };

  const handleProfileFieldBlur = (key) => {
    if (!profileForm) return;
    setProfileFieldErrors((prev) =>
      applySingleFieldError(prev, key, { profile: profileForm, requireAvatar: true })
    );
  };

  const handleSaveProfile = async (e) => {
    e.preventDefault();
    if (!profileForm) return;
    setProfileError('');
    setProfileNotice('');

    const errs = validateMentorProfileForm(profileForm, { requireAvatar: true });
    if (Object.keys(errs).length > 0) {
      setProfileFieldErrors(errs);
      setProfileError('Please fill in the highlighted required fields.');
      focusFirstFieldError(errs);
      return;
    }

    setProfileFieldErrors({});
    setSavingProfile(true);
    try {
      await saveMentorProfile(token, {
        name: profileForm.name,
        phone: profileForm.phone || '',
        location: profileForm.location || '',
        headline: profileForm.headline || '',
        avatarUrl: profileForm.avatarUrl || '',
        profession: profileForm.profession,
        organization: profileForm.organization || '',
        experienceYears: Number(profileForm.experienceYears) || 0,
        education: (profileForm.education || []).filter((ed) => ed.degree?.trim() && ed.institution?.trim()),
        mentorshipTopics: profileForm.mentorshipTopics || [],
        mentorshipBio: profileForm.mentorshipBio || '',
        sessionFormat: profileForm.sessionFormat || '1:1 Online',
        targetAudience: profileForm.targetAudience || [],
        certifications: (profileForm.certifications || []).filter((c) => c.title?.trim() && c.issuer?.trim()),
        skills: profileForm.skills || [],
        languages: profileForm.languages?.length ? profileForm.languages : ['English'],
        linkedinUrl: profileForm.linkedinUrl || '',
        portfolioUrl: profileForm.portfolioUrl || '',
        maxMentees: Number(profileForm.maxMentees) || 5,
        acceptingRequests: profileForm.acceptingRequests !== false
      });
      setProfileNotice('Mentor profile updated successfully.');
      await loadDashboard();
    } catch (err) {
      const serverErrs = mapServerValidationErrors(err);
      if (Object.keys(serverErrs).length > 0) {
        setProfileFieldErrors((prev) => ({ ...prev, ...serverErrs }));
        focusFirstFieldError(serverErrs);
      }
      setProfileError(err.message || 'Could not save mentor profile.');
    } finally {
      setSavingProfile(false);
    }
  };

  const profile = data?.profile;
  const stats = data?.stats || { pendingCount: 0, activeMenteesCount: 0, completedCount: 0, maxMentees: 5, availableSlots: 5 };
  const requests = data?.requests || [];
  const filteredRequests = requestFilter === 'ALL' ? requests : requests.filter((r) => r.status === requestFilter);

  const navItems = [
    { id: 'dashboard', icon: LayoutDashboard, label: 'Dashboard' },
    { id: 'requests', icon: Inbox, label: `Requests${stats.pendingCount ? ` (${stats.pendingCount})` : ''}` },
    { id: 'mentees', icon: Users, label: 'My Mentees' },
    { id: 'profile', icon: UserCog, label: 'Mentor Profile' }
  ];

  const isExpandedState = isExpanded || sidebarOpen;

  return (
    <>
      {/* Mobile Top Bar */}
      <div className="md:hidden fixed top-0 left-0 right-0 h-16 bg-surface-container border-b border-outline-variant flex items-center justify-between px-4 z-40">
        <img
          src={theme === 'dark' ? '/a_g_logo_dark.webp' : '/a_g_logo.webp'}
          alt="AlignGrad"
          className="h-9 w-auto object-contain"
        />
        <button type="button" onClick={() => setSidebarOpen(true)} className="p-2" aria-label="Open menu">
          <Menu className="w-6 h-6" />
        </button>
      </div>

      {sidebarOpen ? (
        <div className="md:hidden fixed inset-0 bg-black/50 z-40" onClick={() => setSidebarOpen(false)} />
      ) : null}

      {/* Sidebar */}
      <aside
        className={`h-screen fixed left-0 top-0 bg-surface-container flex flex-col py-6 px-3 border-r border-outline-variant z-50 transition-all duration-300 ${
          isExpandedState ? 'w-64' : 'w-20'
        } ${sidebarOpen ? 'translate-x-0' : '-translate-x-full'} md:translate-x-0`}
      >
        <div className="mb-8 flex items-center justify-between px-1">
          {!isExpandedState ? (
            <div className="flex flex-col items-center gap-3 w-full">
              <img src="/a_g_l_Background_Removed.png" alt="AlignGrad" className="h-9 w-auto object-contain" />
              <button
                type="button"
                onClick={() => setIsExpanded(true)}
                className="p-1.5 rounded-xl bg-surface-container-high border border-outline-variant cursor-pointer"
                aria-label="Open sidebar"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>
          ) : (
            <>
              <div className="flex flex-col gap-1 min-w-0">
                <img
                  src={theme === 'dark' ? '/a_g_logo_dark.webp' : '/a_g_logo.webp'}
                  alt="AlignGrad"
                  className="h-10 w-auto object-contain self-start pl-1"
                />
                <p className="text-[11px] font-headline font-medium text-on-surface-variant opacity-75 px-1">
                  Mentor Dashboard
                </p>
              </div>
              <button
                type="button"
                onClick={() => {
                  setIsExpanded(false);
                  setSidebarOpen(false);
                }}
                className="p-1.5 rounded-xl bg-surface-container-high border border-outline-variant cursor-pointer"
                aria-label="Collapse sidebar"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
            </>
          )}
        </div>

        <nav className="flex-1 space-y-1 overflow-y-auto px-1">
          {navItems.map((item) => (
            <SidebarNavItem
              key={item.id}
              icon={item.icon}
              label={item.label}
              active={activeTab === item.id}
              onClick={() => {
                setActiveTab(item.id);
                setSidebarOpen(false);
              }}
              collapsed={!isExpandedState}
            />
          ))}
        </nav>

        <div className={`mt-auto pt-4 border-t border-outline-variant px-1 ${isExpandedState ? '' : 'flex flex-col items-center gap-3'}`}>
          <div className={`flex items-center gap-3 ${isExpandedState ? 'px-2.5' : 'justify-center'}`}>
            <div className="w-10 h-10 rounded-full bg-primary/15 flex items-center justify-center text-primary font-bold shrink-0 overflow-hidden">
              {profile?.avatarUrl ? (
                <img src={profile.avatarUrl} alt={profile.name} className="w-full h-full object-cover" />
              ) : (
                (profile?.name || user?.name || 'M').charAt(0).toUpperCase()
              )}
            </div>
            {isExpandedState ? (
              <>
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-bold text-on-surface truncate">{profile?.name || user?.name || 'Mentor'}</p>
                  <p className="text-xs text-on-surface-variant truncate">ID - {profile?.regNo || user?.regNo || 'MEN001'}</p>
                </div>
                <button
                  type="button"
                  onClick={handleLogout}
                  title="Log Out"
                  aria-label="Log Out"
                  className="flex size-9 shrink-0 items-center justify-center rounded-xl text-red-500 hover:bg-red-500/10 cursor-pointer"
                >
                  <LogOut className="w-[18px] h-[18px]" />
                </button>
              </>
            ) : null}
          </div>
          {!isExpandedState ? (
            <button
              type="button"
              onClick={handleLogout}
              title="Log Out"
              aria-label="Log Out"
              className="flex size-10 items-center justify-center text-red-500 rounded-xl hover:bg-red-500/10 cursor-pointer"
            >
              <LogOut className="w-5 h-5" />
            </button>
          ) : null}
        </div>
      </aside>

      {/* Main Content */}
      <main
        className={`${isExpanded ? 'md:ml-64' : 'md:ml-20'} bg-[#F4F6FE] dark:bg-background pt-20 md:pt-8 p-5 sm:p-8 flex-1 min-w-0 min-h-screen transition-[margin] duration-300`}
      >
        <div className="max-w-6xl mx-auto space-y-6">
          {/* Header Row */}
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div>
              <h1 className="text-2xl sm:text-3xl font-bold text-heading">
                {activeTab === 'dashboard'
                  ? `Welcome back, ${profile?.name || user?.name || 'Mentor'}`
                  : activeTab === 'requests'
                  ? 'Student Mentorship Requests'
                  : activeTab === 'mentees'
                  ? 'Active Mentees'
                  : 'Mentor Profile & Credentials'}
              </h1>
              <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-300 mt-1">
                {profile?.profession ? `${profile.profession}${profile.organization ? ` · ${profile.organization}` : ''}` : 'Manage your mentorship workspace'}
              </p>
            </div>

            <div className="flex items-center gap-2.5">
              <button
                type="button"
                onClick={loadDashboard}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-outline-variant bg-surface-container-lowest text-xs font-semibold hover:bg-surface-container cursor-pointer"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
                <span>Refresh</span>
              </button>
              <MentorNotificationBell
                notifications={data?.notifications || []}
                unreadCount={data?.unreadNotificationsCount || 0}
                onMarkAllRead={handleMarkAllRead}
                onSelectNotification={() => {
                  handleMarkAllRead();
                  setActiveTab('requests');
                }}
              />
              <ThemeToggle theme={theme} toggleTheme={toggleTheme} />
            </div>
          </div>

          {error ? (
            <div className="rounded-2xl border border-red-500/30 bg-red-500/10 p-4 text-sm text-red-700 dark:text-red-300">
              {error}
            </div>
          ) : null}

          {banner ? (
            <div className="rounded-2xl border border-emerald-500/30 bg-emerald-500/10 p-3.5 flex items-center justify-between gap-2 text-xs sm:text-sm text-emerald-700 dark:text-emerald-300">
              <span>{banner}</span>
              <button type="button" onClick={() => setBanner('')} className="cursor-pointer">
                <X className="w-4 h-4" />
              </button>
            </div>
          ) : null}

          {/* Verification Status Banner */}
          {profile ? (
            profile.verificationStatus === 'PENDING' ? (
              <div className="rounded-2xl border border-amber-500/35 bg-amber-500/10 p-4 flex items-start gap-3 text-xs sm:text-sm text-amber-800 dark:text-amber-200">
                <Clock className="w-5 h-5 shrink-0 mt-0.5 text-amber-600" />
                <div>
                  <div className="font-bold">Profile Pending Admin Verification</div>
                  <p className="mt-0.5 opacity-90">
                    Your mentor account is verified via OTP! Our team reviews your profession, education, and certifications before listing you in the Student Mentors directory. You can enrich your profile anytime.
                  </p>
                </div>
              </div>
            ) : profile.verificationStatus === 'REJECTED' ? (
              <div className="rounded-2xl border border-red-500/35 bg-red-500/10 p-4 flex items-start gap-3 text-xs sm:text-sm text-red-800 dark:text-red-200">
                <ShieldAlert className="w-5 h-5 shrink-0 mt-0.5 text-red-600" />
                <div>
                  <div className="font-bold">Profile Needs Update</div>
                  <p className="mt-0.5">{profile.verificationNote || 'Please review your credentials and save your Mentor Profile to resubmit for verification.'}</p>
                </div>
              </div>
            ) : null
          ) : null}

          {loading && !data ? (
            <div className="rounded-2xl bg-surface-container-lowest border border-outline-variant p-12 text-center text-sm text-slate-500">
              Loading your Mentor Workspace...
            </div>
          ) : activeTab === 'profile' && profileForm ? (
            <form noValidate onSubmit={handleSaveProfile} className="space-y-6">
              {profileNotice ? (
                <div className="rounded-xl border border-emerald-500/30 bg-emerald-500/10 p-3.5 text-xs sm:text-sm text-emerald-700 dark:text-emerald-300">
                  {profileNotice}
                </div>
              ) : null}
              {profileError ? (
                <div className="rounded-xl border border-red-500/30 bg-red-500/10 p-3.5 text-xs sm:text-sm text-red-700 dark:text-red-300">
                  {profileError}
                </div>
              ) : null}
              <MentorProfileForm
                mode="profile"
                token={token}
                value={profileForm}
                onChange={setProfileForm}
                fieldErrors={profileFieldErrors}
                onClearError={clearProfileFieldError}
                onFieldBlur={handleProfileFieldBlur}
              />
              <div className="flex justify-end">
                <button
                  type="submit"
                  disabled={savingProfile}
                  className="px-6 py-3 rounded-xl bg-primary text-on-primary text-sm font-semibold hover:opacity-95 disabled:opacity-60 cursor-pointer"
                >
                  {savingProfile ? 'Saving Changes...' : 'Save Mentor Profile'}
                </button>
              </div>
            </form>
          ) : activeTab === 'mentees' ? (
            <section className="space-y-4">
              {(data?.mentees || []).length === 0 ? (
                <div className="rounded-2xl bg-surface-container-lowest border border-outline-variant p-10 text-center space-y-2">
                  <Users className="w-8 h-8 text-slate-400 mx-auto" />
                  <h2 className="text-base font-bold text-heading">No Active Mentees Yet</h2>
                  <p className="text-xs sm:text-sm text-slate-500">
                    When you accept incoming student mentorship requests, those students appear here with their contact info and skills.
                  </p>
                </div>
              ) : (
                <div className="grid md:grid-cols-2 gap-4">
                  {(data?.mentees || []).map((m) => (
                    <div key={m.id} className="rounded-2xl bg-surface-container-lowest border border-outline-variant p-5 space-y-4">
                      <div className="flex items-start justify-between gap-3">
                        <div>
                          <div className="font-bold text-heading text-base">{m.student.name}</div>
                          <div className="text-xs text-slate-500">
                            {m.student.educationSummary || m.student.regNo}
                          </div>
                          <div className="text-xs text-primary font-semibold mt-1">Topic: {m.topic}</div>
                        </div>
                        <span className="px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-emerald-500/15 text-emerald-700 border border-emerald-500/30">
                          Active Mentee
                        </span>
                      </div>

                      <div className="rounded-xl bg-background border border-outline-variant p-3 text-xs space-y-1">
                        <div><strong>Email:</strong> {m.student.email || '—'}</div>
                        {m.student.phone ? <div><strong>Phone:</strong> {m.student.phone}</div> : null}
                        {m.mentorResponseNote ? <div><strong>Your Note:</strong> {m.mentorResponseNote}</div> : null}
                      </div>

                      {m.student.verifiedSkills?.length > 0 ? (
                        <div className="flex flex-wrap gap-1.5">
                          {m.student.verifiedSkills.slice(0, 5).map((sk) => (
                            <span
                              key={sk.name}
                              className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-primary/10 text-primary"
                            >
                              <BadgeCheck className="w-3 h-3" />
                              {sk.name} ({sk.rating}/10)
                            </span>
                          ))}
                        </div>
                      ) : null}

                      <div className="flex flex-wrap items-center justify-between gap-2 pt-1 border-t border-outline-variant">
                        {m.student.publicProfile && m.student.username ? (
                          <a
                            href={`/u/${encodeURIComponent(m.student.username)}`}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1 text-xs font-semibold text-primary hover:underline"
                          >
                            <span>View Verified Profile</span>
                            <ExternalLink className="w-3.5 h-3.5" />
                          </a>
                        ) : <span />}
                        <button
                          type="button"
                          onClick={() => openActionModal(m, 'COMPLETE')}
                          className="px-3 py-1.5 rounded-lg border border-outline-variant text-xs font-semibold hover:bg-surface-container cursor-pointer"
                        >
                          Mark Completed
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </section>
          ) : (
            /* Dashboard & Requests View */
            <div className="space-y-6">
              {activeTab === 'dashboard' ? (
                <section className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4">
                  <div className="rounded-2xl bg-surface-container-lowest border border-outline-variant p-5">
                    <div className="flex items-center justify-between text-xs text-slate-500">
                      <span>Pending Requests</span>
                      <Inbox className="w-4 h-4 text-amber-500" />
                    </div>
                    <div className="text-2xl font-bold text-heading mt-2">{stats.pendingCount}</div>
                    <div className="text-[11px] text-slate-500 mt-1">Students waiting on response</div>
                  </div>
                  <div className="rounded-2xl bg-surface-container-lowest border border-outline-variant p-5">
                    <div className="flex items-center justify-between text-xs text-slate-500">
                      <span>Active Mentees</span>
                      <UserCheck className="w-4 h-4 text-emerald-600" />
                    </div>
                    <div className="text-2xl font-bold text-heading mt-2">
                      {stats.activeMenteesCount} / {stats.maxMentees}
                    </div>
                    <div className="text-[11px] text-slate-500 mt-1">{stats.availableSlots} open slot(s) remaining</div>
                  </div>
                  <div className="rounded-2xl bg-surface-container-lowest border border-outline-variant p-5">
                    <div className="flex items-center justify-between text-xs text-slate-500">
                      <span>Completed</span>
                      <Award className="w-4 h-4 text-primary" />
                    </div>
                    <div className="text-2xl font-bold text-heading mt-2">{stats.completedCount}</div>
                    <div className="text-[11px] text-slate-500 mt-1">{stats.totalRequests} lifetime requests</div>
                  </div>
                  <div className="rounded-2xl bg-surface-container-lowest border border-outline-variant p-5">
                    <div className="flex items-center justify-between text-xs text-slate-500">
                      <span>Directory Visibility</span>
                      <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                    </div>
                    <div className="text-lg font-bold text-heading mt-2">
                      {profile?.verificationStatus === 'APPROVED'
                        ? profile.acceptingRequests
                          ? 'Live for Students'
                          : 'Paused'
                        : profile?.verificationStatus || 'PENDING'}
                    </div>
                    <div className="text-[11px] text-slate-500 mt-1">
                      {profile?.experienceYears || 0} yrs exp · {(profile?.certifications || []).length} certs
                    </div>
                  </div>
                </section>
              ) : null}

              {/* Requests Queue */}
              <section className="rounded-2xl bg-surface-container-lowest border border-outline-variant overflow-hidden">
                <div className="flex flex-wrap items-center justify-between gap-3 px-5 py-4 border-b border-outline-variant">
                  <div className="flex flex-wrap gap-2">
                    {['PENDING', 'ACCEPTED', 'DECLINED', 'COMPLETED', 'ALL'].map((f) => (
                      <button
                        key={f}
                        type="button"
                        onClick={() => setRequestFilter(f)}
                        className={`px-3 py-1.5 rounded-xl text-xs font-semibold cursor-pointer transition-colors ${
                          requestFilter === f
                            ? 'bg-primary text-on-primary'
                            : 'bg-background text-on-surface border border-outline-variant'
                        }`}
                      >
                        {f === 'ALL' ? `All (${requests.length})` : `${f[0] + f.slice(1).toLowerCase()} (${requests.filter((r) => r.status === f).length})`}
                      </button>
                    ))}
                  </div>
                </div>

                {filteredRequests.length === 0 ? (
                  <div className="p-10 text-center text-sm text-slate-500">
                    No {requestFilter === 'ALL' ? '' : requestFilter.toLowerCase()} mentorship requests right now.
                  </div>
                ) : (
                  <div className="divide-y divide-outline-variant/60">
                    {filteredRequests.map((reqRow) => (
                      <div key={reqRow.id} className="p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
                        <div className="space-y-2 max-w-3xl">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="font-bold text-heading text-base">{reqRow.student.name}</span>
                            <span className={`px-2.5 py-0.5 rounded-full text-[11px] font-semibold border ${STATUS_BADGE[reqRow.status] || STATUS_BADGE.PENDING}`}>
                              {reqRow.status}
                            </span>
                            <span className="text-xs text-slate-400">· Requested {formatDate(reqRow.createdAt)}</span>
                          </div>

                          <div className="text-xs text-slate-600 dark:text-slate-300">
                            {reqRow.student.educationSummary ? `${reqRow.student.educationSummary} · ` : ''}
                            <strong>Topic:</strong> <span className="text-primary font-semibold">{reqRow.topic}</span>
                          </div>

                          <p className="text-sm text-on-surface bg-background rounded-xl border border-outline-variant p-3">
                            {reqRow.message}
                          </p>

                          <div className="flex flex-wrap gap-2 pt-0.5">
                            {reqRow.student.goalTitles?.map((g) => (
                              <span key={g} className="px-2.5 py-0.5 rounded-full bg-indigo-500/10 text-indigo-700 dark:text-indigo-300 text-[11px] font-semibold">
                                Goal: {g}
                              </span>
                            ))}
                            {reqRow.student.verifiedSkills?.slice(0, 4).map((sk) => (
                              <span key={sk.name} className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 text-[11px] font-semibold">
                                <BadgeCheck className="w-3 h-3" />
                                {sk.name} {sk.rating}/10
                              </span>
                            ))}
                            {reqRow.student.publicProfile && reqRow.student.username ? (
                              <a
                                href={`/u/${encodeURIComponent(reqRow.student.username)}`}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="inline-flex items-center gap-1 text-xs font-semibold text-primary hover:underline px-2 py-0.5"
                              >
                                <span>Student Profile</span>
                                <ExternalLink className="w-3 h-3" />
                              </a>
                            ) : null}
                          </div>
                        </div>

                        {reqRow.status === 'PENDING' ? (
                          <div className="flex items-center gap-2 shrink-0">
                            <button
                              type="button"
                              onClick={() => openActionModal(reqRow, 'ACCEPT')}
                              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-semibold cursor-pointer"
                            >
                              <CheckCircle2 className="w-3.5 h-3.5" />
                              <span>Accept</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => openActionModal(reqRow, 'DECLINE')}
                              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl border border-red-500/40 text-red-600 hover:bg-red-500/10 text-xs font-semibold cursor-pointer"
                            >
                              <XCircle className="w-3.5 h-3.5" />
                              <span>Decline</span>
                            </button>
                          </div>
                        ) : null}
                      </div>
                    ))}
                  </div>
                )}
              </section>
            </div>
          )}
        </div>
      </main>

      {/* Accept / Decline / Complete Response Modal */}
      {actionModal ? (
        <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="w-full max-w-md rounded-2xl bg-surface-container-lowest text-on-surface border border-outline-variant p-6 space-y-4 shadow-xl">
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-bold text-heading">
                {actionModal.action === 'ACCEPT'
                  ? 'Accept Mentorship Request'
                  : actionModal.action === 'DECLINE'
                  ? 'Decline Mentorship Request'
                  : 'Complete Mentorship'}
              </h2>
              <button type="button" onClick={() => setActionModal(null)} className="p-1 cursor-pointer">
                <X className="w-5 h-5" />
              </button>
            </div>

            <p className="text-xs text-slate-600 dark:text-slate-300">
              Student: <strong>{actionModal.req.student.name}</strong> · Topic: <strong>{actionModal.req.topic}</strong>
            </p>

            {actionError ? (
              <div className="rounded-xl border border-red-500/30 bg-red-500/10 p-3 text-xs text-red-700 dark:text-red-300">
                {actionError}
              </div>
            ) : null}

            <form onSubmit={submitAction} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold mb-1.5">
                  {actionModal.action === 'ACCEPT'
                    ? 'Welcome Note / Next Steps (sent via email to student)'
                    : actionModal.action === 'DECLINE'
                    ? 'Reason for Declining *'
                    : 'Completion Note (Optional)'}
                </label>
                <textarea
                  rows={3}
                  required={actionModal.action === 'DECLINE'}
                  value={actionNote}
                  onChange={(e) => setActionNote(e.target.value)}
                  placeholder={
                    actionModal.action === 'ACCEPT'
                      ? 'Share preferred timing, meeting link, or how to contact you...'
                      : 'Let the student know why you cannot take this request right now...'
                  }
                  className="w-full rounded-xl border border-outline-variant bg-background px-3.5 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-primary/30"
                />
              </div>

              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setActionModal(null)}
                  className="px-4 py-2 rounded-xl border border-outline-variant text-xs font-semibold cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={acting}
                  className={`px-5 py-2 rounded-xl text-xs font-semibold text-white cursor-pointer disabled:opacity-60 ${
                    actionModal.action === 'DECLINE' ? 'bg-red-600' : 'bg-primary'
                  }`}
                >
                  {acting ? 'Saving...' : 'Confirm'}
                </button>
              </div>
            </form>
          </div>
        </div>
      ) : null}
    </>
  );
}
