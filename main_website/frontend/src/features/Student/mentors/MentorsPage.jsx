import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  BadgeCheck,
  Bell,
  Briefcase,
  CheckCircle2,
  ChevronDown,
  GraduationCap,
  RefreshCw,
  Search,
  Sparkles,
  UserPlus,
  Users
} from 'lucide-react';
import {
  fetchMentorsDirectory,
  fetchStudentMentorships,
  markMentorshipNotificationsRead,
  withdrawMentorshipRequest
} from '../../Mentor/mentorApi';
import { getRealtime } from '../../../services/realtime';
import MentorProfileModal from './MentorProfileModal';
import MentorshipRequestModal from './MentorshipRequestModal';
import MentorshipRequestsSection from './MentorshipRequestsSection';

const MENTOR_GRID_COLS =
  'md:grid md:grid-cols-[minmax(190px,1.3fr)_minmax(135px,0.85fr)_minmax(145px,0.9fr)_minmax(165px,1.1fr)_minmax(180px,auto)] md:items-center md:gap-4';

export default function MentorsPage({ token, user, profile, onNotify }) {
  const [tab, setTab] = useState('directory');
  const [requestFilter, setRequestFilter] = useState('ALL');
  const [mentors, setMentors] = useState([]);
  const [topics, setTopics] = useState([]);
  const [studentGoals, setStudentGoals] = useState([]);
  const [myRequests, setMyRequests] = useState([]);
  const [notifications, setNotifications] = useState([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  // Directory filters
  const [search, setSearch] = useState('');
  const [topicFilter, setTopicFilter] = useState('');
  const [minExp, setMinExp] = useState(0);
  const [matchedOnly, setMatchedOnly] = useState(false);

  // Modals
  const [viewingMentor, setViewingMentor] = useState(null);
  const [requestingMentor, setRequestingMentor] = useState(null);

  const applyMentorPayload = useCallback((dirRes, myRes) => {
    setMentors(dirRes.mentors || []);
    setTopics(dirRes.topics || []);
    setStudentGoals(dirRes.studentGoals || []);
    setMyRequests(myRes.requests || []);
    setNotifications(myRes.notifications || []);
    setUnreadCount(myRes.unreadNotificationsCount || 0);
    setError('');
  }, []);

  const loadData = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const [dirRes, myRes] = await Promise.all([
        fetchMentorsDirectory(token),
        fetchStudentMentorships(token)
      ]);
      applyMentorPayload(dirRes, myRes);
    } catch (err) {
      setError(err.message || 'Could not load mentors.');
    } finally {
      setLoading(false);
    }
  }, [token, applyMentorPayload]);

  useEffect(() => {
    let active = true;
    Promise.all([fetchMentorsDirectory(token), fetchStudentMentorships(token)])
      .then(([dirRes, myRes]) => {
        if (active) applyMentorPayload(dirRes, myRes);
      })
      .catch((err) => {
        if (active) setError(err.message || 'Could not load mentors.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [token, applyMentorPayload]);

  const refreshRequestsQuiet = useCallback(async () => {
    try {
      const myRes = await fetchStudentMentorships(token);
      setMyRequests(myRes.requests || []);
      setNotifications(myRes.notifications || []);
      setUnreadCount(myRes.unreadNotificationsCount || 0);
    } catch {
      // Non-fatal background refresh
    }
  }, [token]);

  useEffect(() => {
    const socket = getRealtime(token);
    if (!socket) return undefined;
    const onChanged = () => {
      refreshRequestsQuiet();
    };
    socket.on('notification:new', onChanged);
    socket.on('mentorship:chat-changed', onChanged);
    return () => {
      socket.off('notification:new', onChanged);
      socket.off('mentorship:chat-changed', onChanged);
    };
  }, [token, refreshRequestsQuiet]);

  const filteredMentors = useMemo(() => {
    const needle = search.trim().toLowerCase();
    return mentors.filter((m) => {
      if (m.experienceYears < minExp) return false;
      if (topicFilter && !m.mentorshipTopics?.includes(topicFilter)) return false;
      if (matchedOnly && (m.matchScore || 0) === 0) return false;
      if (needle) {
        const hay = [
          m.name,
          m.headline,
          m.profession,
          m.organization,
          m.location,
          ...(m.skills || []),
          ...(m.mentorshipTopics || []),
          ...(m.certifications || []).map((c) => `${c.title} ${c.issuer}`),
          ...(m.education || []).map((e) => `${e.degree} ${e.institution}`)
        ]
          .join(' ')
          .toLowerCase();
        if (!hay.includes(needle)) return false;
      }
      return true;
    });
  }, [mentors, search, topicFilter, minExp, matchedOnly]);

  const acceptedCount = useMemo(
    () => myRequests.filter((r) => r.status === 'ACCEPTED').length,
    [myRequests]
  );
  const pendingCount = useMemo(
    () => myRequests.filter((r) => r.status === 'PENDING').length,
    [myRequests]
  );
  const unreadChatCount = useMemo(
    () => myRequests.reduce((sum, r) => sum + (Number(r.unreadCount) || 0), 0),
    [myRequests]
  );
  const filteredRequests = useMemo(() => {
    if (requestFilter === 'ACCEPTED') return myRequests.filter((r) => r.status === 'ACCEPTED');
    if (requestFilter === 'PENDING') return myRequests.filter((r) => r.status === 'PENDING');
    return myRequests;
  }, [myRequests, requestFilter]);

  const handleMarkNotificationsRead = async () => {
    try {
      await markMentorshipNotificationsRead(token);
      setUnreadCount(0);
    } catch {
      // ignore
    }
  };

  const handleWithdraw = async (reqId) => {
    try {
      await withdrawMentorshipRequest(token, reqId);
      onNotify?.('Mentorship request withdrawn.', 'info');
      await loadData();
    } catch (err) {
      onNotify?.(err.message || 'Could not withdraw request.', 'error');
    }
  };

  return (
    <div className="min-h-screen bg-[#F4F6FE] px-4 sm:px-8 py-6 sm:py-8">
      <div className="max-w-6xl mx-auto space-y-5">
        {/* Page Header */}
        <header className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-[#0F172A]">
              Find &amp; Connect with a Mentor
            </h1>
            <p className="text-sm text-[#475569] mt-1">
              Browse verified professionals, review their education, experience &amp; certifications, and request 1:1 mentorship.
            </p>
          </div>

          <button
            type="button"
            onClick={loadData}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-white border border-[#E2E8F0] text-xs font-semibold text-[#0F172A] hover:bg-[#F8FAFC] self-start shadow-2xs cursor-pointer transition-colors"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
            <span>Refresh</span>
          </button>
        </header>

        {/* Unread Mentor Notifications Alert */}
        {unreadCount > 0 ? (
          <div className="rounded-2xl bg-[#E8EEFF] border border-[#BFDBFE] p-4 flex flex-wrap items-center justify-between gap-3 text-xs sm:text-sm text-[#0B3FA8]">
            <div className="flex items-start gap-2.5">
              <Bell className="w-4 h-4 shrink-0 mt-0.5 text-[#0167F6]" />
              <div>
                <strong>{notifications[0]?.title || 'New Mentor Update'}</strong>
                {notifications[0]?.body ? <p className="mt-0.5 opacity-90">{notifications[0].body}</p> : null}
              </div>
            </div>
            <button
              type="button"
              onClick={() => {
                setTab('mine');
                handleMarkNotificationsRead();
              }}
              className="px-3 py-1.5 rounded-lg bg-[#0167F6] hover:bg-[#0052C8] text-white text-xs font-semibold cursor-pointer transition-colors"
            >
              View Update
            </button>
          </div>
        ) : null}

        {error ? (
          <div className="rounded-2xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">{error}</div>
        ) : null}

        {/* Underline Tabs & Career Goal Match Filter */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#E2E8F0]">
          <div className="flex items-center gap-6">
            <button
              type="button"
              onClick={() => setTab('directory')}
              className={`inline-flex items-center gap-2 pb-3 text-xs sm:text-sm font-bold border-b-2 -mb-px cursor-pointer transition-colors ${
                tab === 'directory'
                  ? 'border-[#0167F6] text-[#0F172A]'
                  : 'border-transparent text-[#64748B] hover:text-[#0F172A]'
              }`}
            >
              <span>Browse Mentors</span>
            </button>

            <button
              type="button"
              onClick={() => {
                setTab('mine');
                if (unreadCount > 0) handleMarkNotificationsRead();
              }}
              className={`inline-flex items-center gap-2 pb-3 text-xs sm:text-sm font-bold border-b-2 -mb-px cursor-pointer transition-colors ${
                tab === 'mine'
                  ? 'border-[#0167F6] text-[#0F172A]'
                  : 'border-transparent text-[#64748B] hover:text-[#0F172A]'
              }`}
            >
              <span>My Mentors &amp; Requests</span>
              {unreadChatCount + unreadCount > 0 ? (
                <span className="px-2 py-0.5 rounded-full bg-[#0167F6] text-white text-[11px] font-bold leading-none">
                  {unreadChatCount + unreadCount} new
                </span>
              ) : null}
            </button>
          </div>

          {studentGoals.length > 0 && tab === 'directory' ? (
            <button
              type="button"
              onClick={() => setMatchedOnly((v) => !v)}
              className={`mb-2 inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl text-xs font-bold border cursor-pointer transition-colors shadow-2xs ${
                matchedOnly
                  ? 'bg-[#0167F6] text-white border-[#0167F6]'
                  : 'bg-white text-[#334155] border-[#E2E8F0] hover:bg-[#F8FAFC]'
              }`}
            >
              <Sparkles className={`w-3.5 h-3.5 ${matchedOnly ? 'text-white' : 'text-[#0167F6]'}`} />
              <span>Matches my Career Goal</span>
            </button>
          ) : null}
        </div>

        {tab === 'directory' ? (
          <>
            {/* Unified Horizontal Search & Filters Bar */}
            <div className="rounded-2xl bg-white border border-[#E2E8F0] flex flex-col sm:flex-row divide-y sm:divide-y-0 sm:divide-x divide-[#E2E8F0] overflow-hidden shadow-2xs">
              <div className="flex-1 flex items-center pl-4 pr-3">
                <Search className="w-4 h-4 text-[#64748B] shrink-0" />
                <input
                  type="text"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Search by mentor name, profession, skill, company, certification..."
                  className="w-full bg-transparent px-3 py-2.5 text-sm text-[#0F172A] placeholder:text-[#94A3B8] focus:outline-none"
                />
              </div>

              <div className="sm:w-56 relative flex items-center">
                <select
                  value={topicFilter}
                  onChange={(e) => setTopicFilter(e.target.value)}
                  aria-label="Filter by mentorship topic"
                  className="appearance-none w-full bg-transparent pl-4 pr-9 py-2.5 text-sm font-medium text-[#0F172A] focus:outline-none cursor-pointer"
                >
                  <option value="">All Mentorship Topics</option>
                  {topics.map((t) => (
                    <option key={t} value={t}>
                      {t}
                    </option>
                  ))}
                </select>
                <ChevronDown className="w-4 h-4 text-[#64748B] pointer-events-none absolute right-3" />
              </div>

              <div className="sm:w-48 relative flex items-center">
                <select
                  value={minExp}
                  onChange={(e) => setMinExp(Number(e.target.value))}
                  aria-label="Filter by minimum experience"
                  className="appearance-none w-full bg-transparent pl-4 pr-9 py-2.5 text-sm font-medium text-[#0F172A] focus:outline-none cursor-pointer"
                >
                  <option value={0}>Any Experience</option>
                  <option value={2}>2+ Years Experience</option>
                  <option value={5}>5+ Years Experience</option>
                  <option value={10}>10+ Years Experience</option>
                </select>
                <ChevronDown className="w-4 h-4 text-[#64748B] pointer-events-none absolute right-3" />
              </div>
            </div>

            {/* Mentors Table */}
            {loading && mentors.length === 0 ? (
              <div className="rounded-2xl bg-white border border-[#E2E8F0] p-12 text-center text-sm text-[#64748B] shadow-2xs">
                Loading verified mentors...
              </div>
            ) : filteredMentors.length === 0 ? (
              <div className="rounded-2xl bg-white border border-[#E2E8F0] p-12 text-center space-y-2 shadow-2xs">
                <Users className="w-8 h-8 text-[#94A3B8] mx-auto" />
                <div className="text-base font-bold text-[#0F172A]">No mentors match these filters</div>
                <p className="text-xs text-[#64748B]">
                  Try clearing your search or topic filter to see all verified AlignGrad mentors.
                </p>
              </div>
            ) : (
              <div className="rounded-2xl bg-white border border-[#E2E8F0] overflow-hidden shadow-2xs">
                {/* Table Header */}
                <div
                  className={`hidden ${MENTOR_GRID_COLS} bg-[#F8FAFC] border-b border-[#E2E8F0] px-6 py-3.5 text-[11px] font-bold uppercase tracking-wider text-[#64748B]`}
                >
                  <div>Mentor</div>
                  <div>Experience</div>
                  <div>Education</div>
                  <div>Mentorship Topics</div>
                  <div className="text-right">Action</div>
                </div>

                {/* Mentor Rows */}
                <div className="divide-y divide-[#E2E8F0]">
                  {filteredMentors.map((mentor) => {
                    const firstEdu = mentor.education?.[0];
                    const isAccepted = mentor.myRequestStatus === 'ACCEPTED';
                    const isPending = mentor.myRequestStatus === 'PENDING';
                    const displayedTopics = mentor.mentorshipTopics?.slice(0, 3) || [];
                    const remainingTopics = (mentor.mentorshipTopics?.length || 0) - displayedTopics.length;

                    return (
                      <article
                        key={mentor.userId}
                        className={`flex flex-col gap-4 ${MENTOR_GRID_COLS} px-5 sm:px-6 py-4 hover:bg-[#F8FAFC]/80 transition-colors`}
                      >
                        {/* Column 1: Mentor identity */}
                        <div className="flex items-start gap-3.5 min-w-0">
                          <div className="w-11 h-11 rounded-full bg-[#E8EEFF] text-[#0167F6] font-bold flex items-center justify-center shrink-0 overflow-hidden border border-[#C7D8FF]">
                            {mentor.avatarUrl ? (
                              <img src={mentor.avatarUrl} alt={mentor.name} className="w-full h-full object-cover" />
                            ) : (
                              (mentor.name || 'M').charAt(0).toUpperCase()
                            )}
                          </div>

                          <div className="min-w-0 flex-1">
                            <div className="flex flex-wrap items-center gap-1.5">
                              <h2 className="font-bold text-sm text-[#0F172A] truncate">{mentor.name}</h2>
                              <BadgeCheck className="w-4 h-4 text-[#0167F6] shrink-0" aria-label="Verified mentor" />
                              {mentor.matchScore > 0 ? (
                                <span
                                  className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-[#EFF6FF] border border-[#BFDBFE] text-[#1D4ED8] text-[11px] font-bold shrink-0"
                                  title={`${mentor.matchScore}% goal match`}
                                >
                                  <Sparkles className="w-3 h-3" />
                                  <span>Goal match</span>
                                </span>
                              ) : null}
                            </div>

                            <p className="text-xs font-medium text-[#334155] truncate mt-0.5">
                              {mentor.profession}
                              {mentor.organization ? ` · ${mentor.organization}` : ''}
                            </p>

                            {mentor.headline ? (
                              <p className="text-xs text-[#64748B] truncate mt-0.5" title={mentor.headline}>
                                {mentor.headline}
                              </p>
                            ) : null}
                          </div>
                        </div>

                        {/* Column 2: Experience */}
                        <div className="flex items-start gap-1.5 text-xs text-[#475569] min-w-0">
                          <Briefcase className="w-3.5 h-3.5 text-[#64748B] shrink-0 mt-0.5" />
                          <div className="min-w-0">
                            <div className="font-semibold text-[#0F172A] truncate">
                              {mentor.experienceYears} yrs exp
                            </div>
                            <div className="text-[11px] text-[#64748B] truncate">{mentor.sessionFormat}</div>
                          </div>
                        </div>

                        {/* Column 3: Education */}
                        <div className="text-xs text-[#475569] min-w-0">
                          {firstEdu ? (
                            <div className="flex items-start gap-1.5 min-w-0">
                              <GraduationCap className="w-3.5 h-3.5 text-[#64748B] shrink-0 mt-0.5" />
                              <div className="min-w-0">
                                <div className="font-semibold text-[#0F172A] truncate">{firstEdu.degree}</div>
                                {firstEdu.institution ? (
                                  <div className="text-[11px] text-[#64748B] truncate">{firstEdu.institution}</div>
                                ) : null}
                              </div>
                            </div>
                          ) : (
                            <span className="text-[#94A3B8]">—</span>
                          )}
                        </div>

                        {/* Column 4: Mentorship Topics */}
                        <div className="flex flex-wrap gap-1.5">
                          {displayedTopics.map((t) => (
                            <span
                              key={t}
                              className="px-2.5 py-1 rounded-lg bg-[#F1F5F9] border border-[#E2E8F0] text-[#334155] text-[11px] font-semibold"
                            >
                              {t}
                            </span>
                          ))}
                          {remainingTopics > 0 ? (
                            <span className="px-2 py-1 rounded-lg bg-[#F8FAFC] border border-[#E2E8F0] text-[#64748B] text-[11px] font-semibold">
                              +{remainingTopics}
                            </span>
                          ) : null}
                        </div>

                        {/* Column 4: Action */}
                        <div className="flex items-center md:justify-end gap-2 shrink-0">
                          <button
                            type="button"
                            onClick={() => setViewingMentor(mentor)}
                            className="whitespace-nowrap px-3.5 py-2 rounded-xl border border-[#CBD5E1] bg-white text-xs font-bold text-[#0F172A] hover:bg-[#F8FAFC] cursor-pointer transition-colors"
                          >
                            Profile
                          </button>

                          {isAccepted ? (
                            <button
                              type="button"
                              onClick={() => setTab('mine')}
                              className="whitespace-nowrap inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#EFF6FF] border border-[#BFDBFE] text-[#1D4ED8] text-xs font-bold hover:bg-[#DBEAFE] cursor-pointer transition-colors"
                            >
                              <CheckCircle2 className="w-3.5 h-3.5" />
                              <span>Your Mentor</span>
                            </button>
                          ) : isPending ? (
                            <span className="whitespace-nowrap inline-flex items-center px-3.5 py-2 rounded-xl bg-[#FEF3C7] text-[#92400E] text-xs font-bold">
                              Request Sent
                            </span>
                          ) : (
                            <button
                              type="button"
                              disabled={!mentor.acceptingRequests}
                              onClick={() => setRequestingMentor(mentor)}
                              className="whitespace-nowrap inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#0167F6] hover:bg-[#0052C8] text-white text-xs font-bold disabled:opacity-50 cursor-pointer transition-colors"
                            >
                              <UserPlus className="w-3.5 h-3.5" />
                              <span>{mentor.acceptingRequests ? 'Request' : 'Full'}</span>
                            </button>
                          )}
                        </div>
                      </article>
                    );
                  })}
                </div>
              </div>
            )}
          </>
        ) : (
          <MentorshipRequestsSection
            requests={filteredRequests}
            allCount={myRequests.length}
            acceptedCount={acceptedCount}
            pendingCount={pendingCount}
            requestFilter={requestFilter}
            onChangeFilter={setRequestFilter}
            onResetFilter={() => setRequestFilter('ALL')}
            onBrowseMentors={() => setTab('directory')}
            onWithdraw={handleWithdraw}
            onNotify={onNotify}
            token={token}
            currentUserId={user?.id || profile?.userId || profile?.id}
            onMessagesRead={refreshRequestsQuiet}
          />
        )}
      </div>

      <MentorProfileModal
        mentor={viewingMentor}
        onClose={() => setViewingMentor(null)}
        onRequestMentor={(mentor) => {
          setViewingMentor(null);
          setRequestingMentor(mentor);
        }}
      />

      <MentorshipRequestModal
        mentor={requestingMentor}
        token={token}
        onClose={() => setRequestingMentor(null)}
        onSent={() => {
          onNotify?.('Mentorship request sent! Your mentor has been notified by email and notification.', 'success');
          loadData();
        }}
      />
    </div>
  );
}
