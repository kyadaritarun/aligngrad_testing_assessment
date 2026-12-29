import { useCallback, useEffect, useState } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  Clock,
  CreditCard,
  Inbox,
  LayoutDashboard,
  LogOut,
  Menu,
  RefreshCw,
  ShieldAlert,
  UserCog,
  Users,
  X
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
import MentorshipChatDrawer from '../components/MentorshipChatDrawer';
import MentorMenteesWorkspace from '../components/MentorMenteesWorkspace';
import MentorDashboardView from '../components/MentorDashboardView';
import MentorRequestsView from '../components/MentorRequestsView';
import MentorBillingView from '../components/MentorBillingView';
import {
  applySingleFieldError,
  focusFirstFieldError,
  mapServerValidationErrors,
  removeFieldError,
  validateMentorProfileForm
} from '../mentorFormValidation';

export default function MentorLayout({ user, token, activeTab, setActiveTab, handleLogout, theme, toggleTheme }) {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [isExpanded, setIsExpanded] = useState(true);
  const [sidebarOpen, setSidebarOpen] = useState(false);

  // Requests filter & action modal
  const [requestFilter, setRequestFilter] = useState('PENDING');
  const [actionModal, setActionModal] = useState(null); // { req, action: 'ACCEPT' | 'DECLINE' | 'COMPLETE' }
  const [chatRequest, setChatRequest] = useState(null);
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

  const refreshDashboardQuiet = useCallback(async () => {
    try {
      const res = await fetchMentorDashboard(token);
      setData(res);
    } catch {
      // Non-fatal background refresh
    }
  }, [token]);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const res = await fetchMentorDashboard(token);
        if (cancelled) return;
        setData(res);
        setProfileForm(res.profile);
        setError('');
      } catch (err) {
        if (!cancelled) setError(err.message || 'Could not load mentor dashboard.');
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [token]);

  // Listen for realtime notifications & chat events from Socket.IO
  useEffect(() => {
    const socket = getRealtime(token);
    if (!socket) return undefined;
    const onNotif = () => {
      loadDashboard();
    };
    const onChat = () => {
      refreshDashboardQuiet();
    };
    socket.on('notification:new', onNotif);
    socket.on('mentorship:chat-changed', onChat);
    return () => {
      socket.off('notification:new', onNotif);
      socket.off('mentorship:chat-changed', onChat);
    };
  }, [token, loadDashboard, refreshDashboardQuiet]);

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

  const navItems = [
    { id: 'dashboard', icon: LayoutDashboard, label: 'Dashboard' },
    { id: 'requests', icon: Inbox, label: `Requests${stats.pendingCount ? ` (${stats.pendingCount})` : ''}` },
    { id: 'mentees', icon: Users, label: `My Mentees${stats.unreadMessagesCount ? ` (${stats.unreadMessagesCount})` : ''}` },
    { id: 'profile', icon: UserCog, label: 'Mentor Profile' },
    { id: 'billing', icon: CreditCard, label: 'Billing' }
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

        <nav className="no-scrollbar flex-1 space-y-1 overflow-y-auto px-1">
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
        className={`${isExpanded ? 'md:ml-64' : 'md:ml-20'} bg-[#F4F6FE] bg-[radial-gradient(900px_320px_at_100%_-140px,rgba(250,145,253,0.18),transparent_70%),radial-gradient(800px_300px_at_0%_-120px,rgba(1,103,246,0.12),transparent_70%)] bg-no-repeat dark:bg-background dark:bg-none ${
          activeTab === 'mentees'
            ? 'pt-20 md:pt-5 px-5 sm:px-7 pb-5 lg:h-screen lg:overflow-hidden flex flex-col'
            : 'pt-20 md:pt-8 p-5 sm:p-8 min-h-screen'
        } flex-1 min-w-0 transition-[margin] duration-300`}
      >
        <div
          className={`${
            activeTab === 'mentees'
              ? 'max-w-7xl w-full flex-1 min-h-0 flex flex-col space-y-4'
              : activeTab === 'dashboard'
                ? 'max-w-[1240px] space-y-6'
                : 'max-w-6xl space-y-6'
          } mx-auto`}
        >
          {/* Header Row */}
          <div className="flex flex-wrap items-center justify-between gap-4 shrink-0">
            <div>
              <h1 className="text-2xl sm:text-3xl font-bold text-heading">
                {activeTab === 'dashboard'
                  ? `Welcome back, ${profile?.name || user?.name || 'Mentor'}`
                  : activeTab === 'requests'
                  ? 'Student Mentorship Requests'
                  : activeTab === 'mentees'
                  ? 'Active Mentees'
                  : activeTab === 'billing'
                  ? 'Plan & Billing'
                  : 'Mentor Profile & Credentials'}
              </h1>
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
            <MentorMenteesWorkspace
              requests={requests}
              token={token}
              currentUserId={user?.id}
              onOpenAction={openActionModal}
              onMessagesRead={refreshDashboardQuiet}
              onNotify={setBanner}
            />
          ) : activeTab === 'dashboard' ? (
            <MentorDashboardView
              profile={profile}
              stats={stats}
              requests={requests}
              mentees={data?.mentees || []}
              onNavigate={setActiveTab}
              onOpenRequestFilter={(filter) => {
                setRequestFilter(filter);
                setActiveTab('requests');
              }}
              onOpenChat={(reqRow) => setChatRequest(reqRow)}
              onOpenAction={openActionModal}
            />
          ) : activeTab === 'billing' ? (
            <MentorBillingView
              stats={stats}
              mentees={data?.mentees || []}
              onNotify={setBanner}
            />
          ) : (
            <MentorRequestsView
              requests={requests}
              stats={stats}
              requestFilter={requestFilter}
              onChangeFilter={setRequestFilter}
              onOpenAction={openActionModal}
              onOpenChat={(reqRow) => setChatRequest(reqRow)}
            />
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

      <MentorshipChatDrawer
        open={Boolean(chatRequest)}
        onClose={() => setChatRequest(null)}
        request={chatRequest}
        token={token}
        currentUserId={user?.id}
        theme="mentor"
        onMessagesRead={refreshDashboardQuiet}
      />
    </>
  );
}
