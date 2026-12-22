import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Award,
  BadgeCheck,
  Bell,
  Briefcase,
  CheckCircle2,
  ExternalLink,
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
import MentorProfileModal from './MentorProfileModal';
import MentorshipRequestModal from './MentorshipRequestModal';

const REQ_BADGE = {
  PENDING: 'bg-[#FEF3C7] text-[#92400E]',
  ACCEPTED: 'bg-[#DBEAFE] text-[#1D4ED8]',
  DECLINED: 'bg-[#FEE2E2] text-[#991B1B]',
  COMPLETED: 'bg-[#E8EEFF] text-[#0B3FA8]',
  WITHDRAWN: 'bg-[#F1F5F9] text-[#475569]'
};

export default function MentorsPage({ token, onNotify }) {
  const [tab, setTab] = useState('directory');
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

  const loadData = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const [dirRes, myRes] = await Promise.all([
        fetchMentorsDirectory(token),
        fetchStudentMentorships(token)
      ]);
      setMentors(dirRes.mentors || []);
      setTopics(dirRes.topics || []);
      setStudentGoals(dirRes.studentGoals || []);
      setMyRequests(myRes.requests || []);
      setNotifications(myRes.notifications || []);
      setUnreadCount(myRes.unreadNotificationsCount || 0);
    } catch (err) {
      setError(err.message || 'Could not load mentors.');
    } finally {
      setLoading(false);
    }
  }, [token]);

  useEffect(() => {
    loadData();
  }, [loadData]);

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
      <div className="max-w-6xl mx-auto space-y-6">
        {/* Page Header */}
        <header className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#E8EEFF] text-[#0B3FA8] text-xs font-bold mb-2">
              <Users className="w-3.5 h-3.5 text-[#0167F6]" />
              <span>Verified Industry Mentors</span>
            </div>
            <h1 className="text-2xl sm:text-3xl font-bold text-[#0F172A]">Find &amp; Connect with a Mentor</h1>
            <p className="text-sm text-[#475569] mt-1">
              Browse verified professionals, review their education, experience &amp; certifications, and request 1:1 mentorship.
            </p>
          </div>

          <button
            type="button"
            onClick={loadData}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-white border border-[#E1E5F2] text-xs font-semibold text-[#0F172A] hover:bg-[#F8FAFC] self-start cursor-pointer"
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

        {/* Tabs */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#E1E5F2] pb-3">
          <div className="flex gap-2">
            <button
              type="button"
              onClick={() => setTab('directory')}
              className={`px-4 py-2 rounded-xl text-xs sm:text-sm font-bold cursor-pointer transition-colors ${
                tab === 'directory'
                  ? 'bg-[#0167F6] text-white shadow-xs'
                  : 'bg-white text-[#475569] border border-[#E1E5F2] hover:text-[#0167F6]'
              }`}
            >
              Browse Mentors ({mentors.length})
            </button>
            <button
              type="button"
              onClick={() => {
                setTab('mine');
                if (unreadCount > 0) handleMarkNotificationsRead();
              }}
              className={`px-4 py-2 rounded-xl text-xs sm:text-sm font-bold cursor-pointer transition-colors ${
                tab === 'mine'
                  ? 'bg-[#0167F6] text-white shadow-xs'
                  : 'bg-white text-[#475569] border border-[#E1E5F2] hover:text-[#0167F6]'
              }`}
            >
              My Mentors &amp; Requests ({myRequests.length})
            </button>
          </div>

          {studentGoals.length > 0 && tab === 'directory' ? (
            <button
              type="button"
              onClick={() => setMatchedOnly((v) => !v)}
              className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold border cursor-pointer transition-colors ${
                matchedOnly
                  ? 'bg-[#0167F6] text-white border-[#0167F6]'
                  : 'bg-white text-[#334155] border-[#E1E5F2]'
              }`}
            >
              <Sparkles className="w-3.5 h-3.5" />
              <span>Matches my Career Goal</span>
            </button>
          ) : null}
        </div>

        {tab === 'directory' ? (
          <>
            {/* Search & Filters */}
            <div className="rounded-2xl bg-white border border-[#E1E5F2] p-4 grid sm:grid-cols-12 gap-3">
              <div className="sm:col-span-6 relative">
                <Search className="w-4 h-4 text-[#64748B] absolute left-3.5 top-3" />
                <input
                  type="text"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Search by mentor name, profession, skill, company, certification..."
                  className="w-full rounded-xl border border-[#CBD5E1] pl-10 pr-3.5 py-2 text-sm text-[#0F172A] focus:outline-none focus:ring-2 focus:ring-[#0167F6]/25"
                />
              </div>

              <div className="sm:col-span-3">
                <select
                  value={topicFilter}
                  onChange={(e) => setTopicFilter(e.target.value)}
                  className="w-full rounded-xl border border-[#CBD5E1] px-3 py-2 text-sm text-[#0F172A] bg-white focus:outline-none"
                >
                  <option value="">All Mentorship Topics</option>
                  {topics.map((t) => (
                    <option key={t} value={t}>
                      {t}
                    </option>
                  ))}
                </select>
              </div>

              <div className="sm:col-span-3">
                <select
                  value={minExp}
                  onChange={(e) => setMinExp(Number(e.target.value))}
                  className="w-full rounded-xl border border-[#CBD5E1] px-3 py-2 text-sm text-[#0F172A] bg-white focus:outline-none"
                >
                  <option value={0}>Any Experience</option>
                  <option value={2}>2+ Years Experience</option>
                  <option value={5}>5+ Years Experience</option>
                  <option value={10}>10+ Years Experience</option>
                </select>
              </div>
            </div>

            {/* Mentors Grid */}
            {loading && mentors.length === 0 ? (
              <div className="rounded-2xl bg-white border border-[#E1E5F2] p-12 text-center text-sm text-[#64748B]">
                Loading verified mentors...
              </div>
            ) : filteredMentors.length === 0 ? (
              <div className="rounded-2xl bg-white border border-[#E1E5F2] p-12 text-center space-y-2">
                <Users className="w-8 h-8 text-[#94A3B8] mx-auto" />
                <div className="text-base font-bold text-[#0F172A]">No mentors match these filters</div>
                <p className="text-xs text-[#64748B]">
                  Try clearing your search or topic filter to see all verified AlignGrad mentors.
                </p>
              </div>
            ) : (
              <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-5">
                {filteredMentors.map((mentor) => {
                  const firstEdu = mentor.education?.[0];
                  const isAccepted = mentor.myRequestStatus === 'ACCEPTED';
                  const isPending = mentor.myRequestStatus === 'PENDING';

                  return (
                    <article
                      key={mentor.userId}
                      className="rounded-2xl bg-white border border-[#E1E5F2] p-5 flex flex-col justify-between gap-4 hover:border-[#0167F6]/40 transition-colors shadow-2xs"
                    >
                      <div className="space-y-3">
                        <div className="flex items-start gap-3">
                          <div className="w-12 h-12 rounded-2xl bg-[#E8EEFF] text-[#0167F6] font-bold flex items-center justify-center shrink-0 overflow-hidden border border-[#C7D8FF]">
                            {mentor.avatarUrl ? (
                              <img src={mentor.avatarUrl} alt={mentor.name} className="w-full h-full object-cover" />
                            ) : (
                              (mentor.name || 'M').charAt(0).toUpperCase()
                            )}
                          </div>
                          <div className="min-w-0 flex-1">
                            <div className="flex items-center gap-1.5">
                              <h2 className="font-bold text-base text-[#0F172A] truncate">{mentor.name}</h2>
                              <BadgeCheck className="w-4 h-4 text-[#0167F6] shrink-0" />
                            </div>
                            <p className="text-xs font-semibold text-[#334155] truncate">
                              {mentor.profession}
                              {mentor.organization ? ` · ${mentor.organization}` : ''}
                            </p>
                            {mentor.matchScore > 0 ? (
                              <span className="inline-block mt-1 px-2 py-0.5 rounded-full bg-[#F1ECFF] text-[#5B2AA6] text-[10px] font-bold">
                                {mentor.matchScore}% goal match
                              </span>
                            ) : null}
                          </div>
                        </div>

                        {mentor.headline ? (
                          <p className="text-xs text-[#475569] line-clamp-2">{mentor.headline}</p>
                        ) : null}

                        <div className="space-y-1.5 text-xs text-[#475569]">
                          <div className="flex items-center gap-1.5">
                            <Briefcase className="w-3.5 h-3.5 text-[#0167F6] shrink-0" />
                            <span>{mentor.experienceYears} yrs exp · {mentor.sessionFormat}</span>
                          </div>
                          {firstEdu ? (
                            <div className="flex items-center gap-1.5 truncate">
                              <GraduationCap className="w-3.5 h-3.5 text-[#64748B] shrink-0" />
                              <span className="truncate">
                                {firstEdu.degree} · {firstEdu.institution}
                              </span>
                            </div>
                          ) : null}
                          {mentor.certifications?.length > 0 ? (
                            <div className="flex items-center gap-1.5">
                              <Award className="w-3.5 h-3.5 text-[#0167F6] shrink-0" />
                              <span>{mentor.certifications.length} verified certification{mentor.certifications.length === 1 ? '' : 's'}</span>
                            </div>
                          ) : null}
                        </div>

                        {mentor.mentorshipTopics?.length > 0 ? (
                          <div className="flex flex-wrap gap-1.5">
                            {mentor.mentorshipTopics.slice(0, 3).map((t) => (
                              <span
                                key={t}
                                className="px-2.5 py-0.5 rounded-full bg-[#E8EEFF] text-[#0B3FA8] text-[11px] font-semibold"
                              >
                                {t}
                              </span>
                            ))}
                          </div>
                        ) : null}
                      </div>

                      <div className="flex items-center gap-2 pt-3 border-t border-[#EEF0F6]">
                        <button
                          type="button"
                          onClick={() => setViewingMentor(mentor)}
                          className="flex-1 py-2 px-3 rounded-xl border border-[#CBD5E1] text-xs font-bold text-[#0F172A] hover:bg-[#F8FAFC] cursor-pointer"
                        >
                          View Profile
                        </button>

                        {isAccepted ? (
                          <button
                            type="button"
                            onClick={() => setTab('mine')}
                            className="flex-1 inline-flex items-center justify-center gap-1 py-2 px-3 rounded-xl bg-[#DBEAFE] text-[#1D4ED8] text-xs font-bold cursor-pointer"
                          >
                            <CheckCircle2 className="w-3.5 h-3.5" />
                            <span>Your Mentor</span>
                          </button>
                        ) : isPending ? (
                          <span className="flex-1 text-center py-2 px-3 rounded-xl bg-[#FEF3C7] text-[#92400E] text-xs font-bold">
                            Request Sent
                          </span>
                        ) : (
                          <button
                            type="button"
                            disabled={!mentor.acceptingRequests}
                            onClick={() => setRequestingMentor(mentor)}
                            className="flex-1 inline-flex items-center justify-center gap-1 py-2 px-3 rounded-xl bg-[#0167F6] hover:bg-[#0052C8] text-white text-xs font-bold disabled:opacity-50 cursor-pointer transition-colors"
                          >
                            <UserPlus className="w-3.5 h-3.5" />
                            <span>{mentor.acceptingRequests ? 'Make Mentor' : 'Full'}</span>
                          </button>
                        )}
                      </div>
                    </article>
                  );
                })}
              </div>
            )}
          </>
        ) : (
          /* My Mentors & Requests Tab */
          <section className="space-y-4">
            {myRequests.length === 0 ? (
              <div className="rounded-2xl bg-white border border-[#E1E5F2] p-12 text-center space-y-3">
                <Users className="w-8 h-8 text-[#94A3B8] mx-auto" />
                <div className="text-base font-bold text-[#0F172A]">You haven&apos;t requested any mentors yet</div>
                <p className="text-xs text-[#64748B]">
                  Explore verified mentors and send a mentorship request to connect with experienced professionals.
                </p>
                <button
                  type="button"
                  onClick={() => setTab('directory')}
                  className="px-4 py-2 rounded-xl bg-[#0167F6] hover:bg-[#0052C8] text-white text-xs font-bold cursor-pointer transition-colors"
                >
                  Browse Mentors
                </button>
              </div>
            ) : (
              <div className="space-y-3">
                {myRequests.map((reqRow) => (
                  <div
                    key={reqRow.id}
                    className="rounded-2xl bg-white border border-[#E1E5F2] p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
                  >
                    <div className="space-y-2">
                      <div className="flex flex-wrap items-center gap-2">
                        <h3 className="text-base font-bold text-[#0F172A]">{reqRow.mentor.name}</h3>
                        <span className={`px-2.5 py-0.5 rounded-full text-[11px] font-bold ${REQ_BADGE[reqRow.status] || REQ_BADGE.PENDING}`}>
                          {reqRow.status}
                        </span>
                      </div>
                      <div className="text-xs text-[#475569]">
                        {reqRow.mentor.profession}
                        {reqRow.mentor.organization ? ` at ${reqRow.mentor.organization}` : ''} · Topic:{' '}
                        <strong>{reqRow.topic}</strong>
                      </div>
                      <p className="text-xs text-[#334155] bg-[#F8FAFC] rounded-xl p-3 border border-[#E2E8F0]">
                        Your request: {reqRow.message}
                      </p>

                      {reqRow.status === 'ACCEPTED' ? (
                        <div className="rounded-xl bg-[#E8EEFF] border border-[#BFDBFE] p-3 text-xs text-[#0B3FA8] space-y-1">
                          <div className="font-bold">Direct Mentor Contact Unlocked</div>
                          {reqRow.mentor.email ? <div>Email: <strong>{reqRow.mentor.email}</strong></div> : null}
                          {reqRow.mentor.phone ? <div>Phone: <strong>{reqRow.mentor.phone}</strong></div> : null}
                          {reqRow.mentor.linkedinUrl ? (
                            <a
                              href={reqRow.mentor.linkedinUrl}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex items-center gap-1 font-bold underline"
                            >
                              <span>Open LinkedIn</span>
                              <ExternalLink className="w-3 h-3" />
                            </a>
                          ) : null}
                          {reqRow.mentorResponseNote ? (
                            <div className="pt-1">Message: {reqRow.mentorResponseNote}</div>
                          ) : null}
                        </div>
                      ) : reqRow.mentorResponseNote ? (
                        <div className="rounded-xl bg-[#FEF2F2] border border-[#FECACA] p-3 text-xs text-[#991B1B]">
                          <strong>Mentor Note:</strong> {reqRow.mentorResponseNote}
                        </div>
                      ) : null}
                    </div>

                    {reqRow.status === 'PENDING' ? (
                      <button
                        type="button"
                        onClick={() => handleWithdraw(reqRow.id)}
                        className="px-3.5 py-2 rounded-xl border border-[#CBD5E1] text-xs font-semibold text-[#475569] hover:bg-[#F8FAFC] cursor-pointer shrink-0 self-start sm:self-center"
                      >
                        Withdraw Request
                      </button>
                    ) : null}
                  </div>
                ))}
              </div>
            )}
          </section>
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
