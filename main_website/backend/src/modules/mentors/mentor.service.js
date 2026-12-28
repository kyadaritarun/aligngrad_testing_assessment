const env = require('../../config/env');
const { prisma } = require('../../infrastructure/database');
const { sendMail } = require('../../infrastructure/email');
const { notifyUserNotification } = require('../gigs/gigRealtime');
const { mentorProfileBodyShape } = require('./mentor.validator');
const { loadChatSummaryByRequest } = require('./mentorChat.service');
const { buildMentorRequestReceivedEmail, buildMentorshipDecisionEmail } = require('./mentor.email');
const { getQuizSkills } = require('../skills/quizSkills');
const { profileBadges, hiredProfileIds } = require('../students/profileBadges');
const { shapePublicStudentProfile, shapeStudentEducationList } = require('../students/publicProfileShape');

function initialVerificationStatus() {
  return env.MENTOR_AUTO_APPROVE ? 'APPROVED' : 'PENDING';
}

function buildMentorProfileData(raw = {}, fallbackName = 'Mentor') {
  const parsed = mentorProfileBodyShape.safeParse({
    name: raw?.name || fallbackName || 'Mentor',
    phone: raw?.phone || '',
    location: raw?.location || '',
    headline: raw?.headline || '',
    avatarUrl: raw?.avatarUrl || '',
    profession: raw?.profession || 'Industry Mentor',
    organization: raw?.organization || '',
    experienceYears: raw?.experienceYears ?? 0,
    education: Array.isArray(raw?.education) ? raw.education : [],
    mentorshipTopics: Array.isArray(raw?.mentorshipTopics) ? raw.mentorshipTopics : [],
    mentorshipBio: raw?.mentorshipBio || '',
    sessionFormat: raw?.sessionFormat || '1:1 Online',
    targetAudience: Array.isArray(raw?.targetAudience) ? raw.targetAudience : [],
    certifications: Array.isArray(raw?.certifications) ? raw.certifications : [],
    skills: Array.isArray(raw?.skills) ? raw.skills : [],
    languages: Array.isArray(raw?.languages) && raw.languages.length ? raw.languages : ['English'],
    linkedinUrl: raw?.linkedinUrl || '',
    portfolioUrl: raw?.portfolioUrl || '',
    maxMentees: raw?.maxMentees ?? 5,
    acceptingRequests: raw?.acceptingRequests !== undefined ? Boolean(raw.acceptingRequests) : true
  });

  if (parsed.success) return parsed.data;

  return {
    name: String(raw?.name || fallbackName || 'Mentor').trim() || 'Mentor',
    phone: String(raw?.phone || '').trim() || '',
    location: String(raw?.location || '').trim() || '',
    headline: String(raw?.headline || '').trim() || '',
    avatarUrl: '',
    profession: String(raw?.profession || 'Industry Mentor').trim() || 'Industry Mentor',
    organization: String(raw?.organization || '').trim() || '',
    experienceYears: Math.max(0, Math.min(70, parseInt(raw?.experienceYears, 10) || 0)),
    education: [],
    mentorshipTopics: [],
    mentorshipBio: String(raw?.mentorshipBio || '').trim(),
    sessionFormat: '1:1 Online',
    targetAudience: [],
    certifications: [],
    skills: [],
    languages: ['English'],
    linkedinUrl: '',
    portfolioUrl: '',
    maxMentees: 5,
    acceptingRequests: true
  };
}

function summarizeStudentEducation(edu) {
  if (!Array.isArray(edu) || edu.length === 0) return '';
  const latest = edu[edu.length - 1] || edu[0];
  return [latest.degree, latest.fieldOfStudy, latest.institute].filter(Boolean).join(' · ');
}

function isProfileReadyForDirectory(profile) {
  if (!profile) return false;
  return Boolean(profile.name && profile.profession);
}

function computeMentorMatchScore(mentor, studentSkills = [], studentGoalTitles = []) {
  const mentorText = [
    mentor.profession,
    mentor.headline,
    mentor.mentorshipBio,
    ...(mentor.skills || []),
    ...(mentor.mentorshipTopics || [])
  ]
    .join(' ')
    .toLowerCase();

  let score = 0;
  for (const g of studentGoalTitles) {
    if (g && mentorText.includes(String(g).toLowerCase())) score += 25;
  }
  for (const s of studentSkills) {
    const name = String(s?.name || '').toLowerCase();
    if (name && (mentor.skills || []).some((ms) => ms.toLowerCase() === name)) score += 15;
    else if (name && mentorText.includes(name)) score += 5;
  }
  return Math.min(100, score);
}

async function ensureMentorProfileExists(userId, fallbackName = 'Mentor') {
  let profile = await prisma.mentorProfile.findUnique({ where: { userId } });
  if (profile) return profile;

  const user = await prisma.user.findUnique({ where: { id: userId } });
  const defaults = buildMentorProfileData(user?.pendingMentorProfile || {}, user?.pendingName || fallbackName);
  profile = await prisma.mentorProfile.create({
    data: {
      userId,
      ...defaults,
      verificationStatus: initialVerificationStatus()
    }
  });
  return profile;
}

async function getMentorDashboard(mentorUserId) {
  const [user, profile, requests, notifications] = await Promise.all([
    prisma.user.findUnique({ where: { id: mentorUserId } }),
    ensureMentorProfileExists(mentorUserId),
    prisma.mentorshipRequest.findMany({
      where: { mentorUserId },
      orderBy: { createdAt: 'desc' }
    }),
    prisma.notification.findMany({
      where: { userId: mentorUserId },
      orderBy: { createdAt: 'desc' },
      take: 40
    })
  ]);

  const studentIds = [...new Set(requests.map((r) => r.studentUserId))];
  const [studentUsers, studentProfiles, studentGoals] = studentIds.length
    ? await Promise.all([
        prisma.user.findMany({ where: { id: { in: studentIds } } }),
        prisma.profile.findMany({ where: { userId: { in: studentIds } } }),
        prisma.careerGoal.findMany({ where: { userId: { in: studentIds } } })
      ])
    : [[], [], []];

  const userById = new Map(studentUsers.map((u) => [u.id, u]));
  const profileByUserId = new Map(studentProfiles.map((p) => [p.userId, p]));
  const goalByUserId = new Map(studentGoals.map((g) => [g.userId, g]));

  const roleIds = [...new Set(studentGoals.flatMap((g) => (Array.isArray(g.roleIds) ? g.roleIds : [])))];
  const studentProfileIds = studentProfiles.map((p) => p.id).filter(Boolean);
  const [careerRoles, quizSkills, hiredSet] = await Promise.all([
    roleIds.length ? prisma.careerRole.findMany({ where: { id: { in: roleIds } } }) : [],
    studentIds.length ? getQuizSkills() : new Set(),
    studentProfileIds.length ? hiredProfileIds(prisma, studentProfileIds) : new Set()
  ]);
  const roleById = new Map(careerRoles.map((r) => [r.id, r]));

  const chatRequestIds = requests
    .filter((r) => r.status === 'ACCEPTED' || r.status === 'COMPLETED')
    .map((r) => r.id);
  const { unreadByRequest, lastMessageByRequest } = await loadChatSummaryByRequest(chatRequestIds, mentorUserId);

  const enrichedRequests = requests.map((reqRow) => {
    const sUser = userById.get(reqRow.studentUserId);
    const sProf = profileByUserId.get(reqRow.studentUserId);
    const sGoal = goalByUserId.get(reqRow.studentUserId);
    const goalTitles = (Array.isArray(sGoal?.roleIds) ? sGoal.roleIds : [])
      .map((rid) => roleById.get(rid)?.title)
      .filter(Boolean);
    const badges = sProf
      ? profileBadges(sProf, quizSkills, { hired: hiredSet.has(sProf.id) })
      : { completeProfile: false, verifiedSkills: false, hiredOnAlignGrad: false };
    const publicShape = shapePublicStudentProfile(sProf || {}, { badges });
    const educationList = shapeStudentEducationList(sProf?.education);
    const verifiedSkills = publicShape.verifiedSkills.map((sk) => ({
      name: sk.name,
      rating: sk.score,
      score: sk.score
    }));

    return {
      id: reqRow.id,
      studentUserId: reqRow.studentUserId,
      topic: reqRow.topic,
      message: reqRow.message,
      status: reqRow.status,
      mentorResponseNote: reqRow.mentorResponseNote || null,
      respondedAt: reqRow.respondedAt || null,
      createdAt: reqRow.createdAt,
      unreadCount: unreadByRequest.get(reqRow.id) || 0,
      lastMessage: lastMessageByRequest.get(reqRow.id) || null,
      student: {
        name: sProf?.name || 'Candidate',
        email: reqRow.status === 'ACCEPTED' ? (sUser?.email || '') : '',
        phone: reqRow.status === 'ACCEPTED' ? (sProf?.phone || '') : '',
        regNo: sUser?.regNo || '',
        username: sProf?.username || '',
        publicProfile: Boolean(sProf?.publicProfile),
        bio: publicShape.bio,
        educationSummary: summarizeStudentEducation(sProf?.education),
        education: publicShape.education,
        educationList,
        badges: publicShape.badges,
        goalTitles,
        verifiedSkills,
        skills: publicShape.skills,
        projects: publicShape.projects,
        experience: publicShape.experience,
        certificates: publicShape.certificates,
        totalSkillsCount: publicShape.skills.length,
        avatarUrl: sProf?.profilePic || ''
      }
    };
  });

  const pendingCount = requests.filter((r) => r.status === 'PENDING').length;
  const activeMenteesCount = requests.filter((r) => r.status === 'ACCEPTED').length;
  const completedCount = requests.filter((r) => r.status === 'COMPLETED').length;
  const unreadMessagesCount = enrichedRequests.reduce((sum, r) => sum + (r.unreadCount || 0), 0);

  return {
    profile: {
      ...profile,
      email: user?.email || '',
      regNo: user?.regNo || 'MEN001',
      profileReady: isProfileReadyForDirectory(profile)
    },
    stats: {
      pendingCount,
      activeMenteesCount,
      completedCount,
      unreadMessagesCount,
      totalRequests: requests.length,
      maxMentees: profile.maxMentees || 5,
      availableSlots: Math.max(0, (profile.maxMentees || 5) - activeMenteesCount)
    },
    requests: enrichedRequests,
    mentees: enrichedRequests.filter((r) => r.status === 'ACCEPTED'),
    notifications,
    unreadNotificationsCount: notifications.filter((n) => !n.readAt).length
  };
}

async function updateMentorProfile(mentorUserId, body) {
  await ensureMentorProfileExists(mentorUserId, body.name);
  const existing = await prisma.mentorProfile.findUnique({ where: { userId: mentorUserId } });

  // Resubmitting after REJECTED moves back into the PENDING admin review queue
  const nextStatus = existing?.verificationStatus === 'REJECTED'
    ? (env.MENTOR_AUTO_APPROVE ? 'APPROVED' : 'PENDING')
    : existing?.verificationStatus || initialVerificationStatus();

  const updated = await prisma.mentorProfile.update({
    where: { userId: mentorUserId },
    data: {
      name: body.name,
      phone: body.phone || null,
      location: body.location || null,
      headline: body.headline || null,
      avatarUrl: body.avatarUrl || null,
      profession: body.profession,
      organization: body.organization || null,
      experienceYears: body.experienceYears,
      education: body.education,
      mentorshipTopics: body.mentorshipTopics,
      mentorshipBio: body.mentorshipBio,
      sessionFormat: body.sessionFormat,
      targetAudience: body.targetAudience,
      certifications: body.certifications,
      skills: body.skills,
      languages: body.languages,
      linkedinUrl: body.linkedinUrl || null,
      portfolioUrl: body.portfolioUrl || null,
      maxMentees: body.maxMentees,
      acceptingRequests: body.acceptingRequests,
      verificationStatus: nextStatus,
      ...(existing?.verificationStatus === 'REJECTED' ? { verificationNote: null } : {})
    }
  });

  return updated;
}

async function respondToMentorshipRequest(mentorUserId, requestId, { action, note }, { sendEmail = sendMail } = {}) {
  const existing = await prisma.mentorshipRequest.findUnique({ where: { id: requestId } });
  if (!existing || existing.mentorUserId !== mentorUserId) {
    const err = new Error('Mentorship request not found.');
    err.statusCode = 404;
    throw err;
  }

  if (action === 'ACCEPT' || action === 'DECLINE') {
    if (existing.status !== 'PENDING') {
      const err = new Error(`This mentorship request has already been marked ${existing.status}.`);
      err.statusCode = 409;
      throw err;
    }
  } else if (action === 'COMPLETE' && existing.status !== 'ACCEPTED') {
    const err = new Error('Only active mentorships can be marked completed.');
    err.statusCode = 409;
    throw err;
  }

  const mentorProfile = await ensureMentorProfileExists(mentorUserId);

  if (action === 'ACCEPT') {
    const activeCount = await prisma.mentorshipRequest.count({
      where: { mentorUserId, status: 'ACCEPTED' }
    });
    if (activeCount >= (mentorProfile.maxMentees || 5)) {
      const err = new Error(`You have reached your active mentee capacity (${mentorProfile.maxMentees}). Increase capacity in Mentor Profile or complete an existing mentorship first.`);
      err.statusCode = 409;
      throw err;
    }
  }

  const nextStatus = action === 'ACCEPT' ? 'ACCEPTED' : action === 'DECLINE' ? 'DECLINED' : 'COMPLETED';
  const now = new Date();

  const updated = await prisma.$transaction(async (tx) => {
    const row = await tx.mentorshipRequest.update({
      where: { id: requestId },
      data: {
        status: nextStatus,
        mentorResponseNote: note || existing.mentorResponseNote || null,
        respondedAt: action === 'COMPLETE' ? existing.respondedAt || now : now
      }
    });

    if (action === 'ACCEPT' || action === 'DECLINE') {
      const notif = await tx.notification.create({
        data: {
          userId: existing.studentUserId,
          type: action === 'ACCEPT' ? 'MENTORSHIP_ACCEPTED' : 'MENTORSHIP_DECLINED',
          title: action === 'ACCEPT'
            ? `${mentorProfile.name} accepted your mentorship request`
            : `${mentorProfile.name} responded to your mentorship request`,
          body: action === 'ACCEPT'
            ? `Focus: ${existing.topic}.${note ? ` Message: ${note}` : ''}`
            : note || `Declined request for ${existing.topic}.`,
          metadata: {
            requestId: row.id,
            mentorUserId,
            topic: existing.topic,
            route: '/mentors'
          }
        }
      });
      return { row, notif };
    }

    return { row, notif: null };
  });

  if (updated.notif) {
    notifyUserNotification(existing.studentUserId, {
      id: updated.notif.id,
      type: updated.notif.type,
      title: updated.notif.title
    });
  }

  if (action === 'ACCEPT' || action === 'DECLINE') {
    const [studentUser, studentProfile] = await Promise.all([
      prisma.user.findUnique({ where: { id: existing.studentUserId } }),
      prisma.profile.findUnique({ where: { userId: existing.studentUserId } })
    ]);
    if (studentUser?.email) {
      const mail = buildMentorshipDecisionEmail({
        studentName: studentProfile?.name || 'Candidate',
        mentorName: mentorProfile.name,
        mentorProfession: [mentorProfile.profession, mentorProfile.organization].filter(Boolean).join(' at '),
        action,
        topic: existing.topic,
        note
      });
      Promise.resolve(sendEmail({ to: studentUser.email, ...mail })).catch((err) => {
        console.error('[Mentor] Decision email failed:', err.message);
      });
    }
  }

  return updated.row;
}

async function listApprovedMentors(studentUserId, { search = '', topic = '', minExperience = 0, matchedOnly = false } = {}) {
  const [mentors, acceptedCountsRows, myRequests, studentProfile, studentGoal] = await Promise.all([
    prisma.mentorProfile.findMany({
      where: { verificationStatus: 'APPROVED' },
      orderBy: { experienceYears: 'desc' }
    }),
    prisma.mentorshipRequest.findMany({ where: { status: 'ACCEPTED' } }),
    prisma.mentorshipRequest.findMany({ where: { studentUserId } }),
    prisma.profile.findUnique({ where: { userId: studentUserId } }),
    prisma.careerGoal.findUnique({ where: { userId: studentUserId } })
  ]);

  const roleIds = Array.isArray(studentGoal?.roleIds) ? studentGoal.roleIds : [];
  const careerRoles = roleIds.length
    ? await prisma.careerRole.findMany({ where: { id: { in: roleIds } } })
    : [];
  const goalTitles = careerRoles.map((r) => r.title).filter(Boolean);
  const studentSkills = Array.isArray(studentProfile?.skills) ? studentProfile.skills : [];

  const activeByMentor = new Map();
  for (const r of acceptedCountsRows) {
    activeByMentor.set(r.mentorUserId, (activeByMentor.get(r.mentorUserId) || 0) + 1);
  }

  const latestReqByMentor = new Map();
  for (const r of [...myRequests].sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt))) {
    if (!latestReqByMentor.has(r.mentorUserId)) {
      latestReqByMentor.set(r.mentorUserId, r);
    }
  }

  const allTopicsSet = new Set();
  for (const m of mentors) {
    for (const t of m.mentorshipTopics || []) allTopicsSet.add(t);
  }

  const needle = String(search || '').trim().toLowerCase();
  const topicFilter = String(topic || '').trim().toLowerCase();
  const minExp = Math.max(0, parseInt(minExperience, 10) || 0);

  let items = mentors
    .map((m) => {
      const activeMentees = activeByMentor.get(m.userId) || 0;
      const availableSlots = Math.max(0, (m.maxMentees || 5) - activeMentees);
      const myReq = latestReqByMentor.get(m.userId);
      const matchScore = computeMentorMatchScore(m, studentSkills, goalTitles);

      return {
        userId: m.userId,
        name: m.name,
        headline: m.headline || '',
        avatarUrl: m.avatarUrl || '',
        location: m.location || '',
        profession: m.profession,
        organization: m.organization || '',
        experienceYears: m.experienceYears || 0,
        education: Array.isArray(m.education) ? m.education : [],
        mentorshipTopics: Array.isArray(m.mentorshipTopics) ? m.mentorshipTopics : [],
        mentorshipBio: m.mentorshipBio || '',
        sessionFormat: m.sessionFormat || '1:1 Online',
        targetAudience: Array.isArray(m.targetAudience) ? m.targetAudience : [],
        certifications: Array.isArray(m.certifications) ? m.certifications : [],
        skills: Array.isArray(m.skills) ? m.skills : [],
        languages: Array.isArray(m.languages) ? m.languages : [],
        linkedinUrl: m.linkedinUrl || '',
        portfolioUrl: m.portfolioUrl || '',
        maxMentees: m.maxMentees || 5,
        activeMentees,
        availableSlots,
        acceptingRequests: Boolean(m.acceptingRequests) && availableSlots > 0,
        matchScore,
        myRequestStatus: myReq?.status || null,
        myRequestId: myReq?.id || null
      };
    })
    .filter((m) => {
      if (m.experienceYears < minExp) return false;
      if (topicFilter && !m.mentorshipTopics.some((t) => t.toLowerCase() === topicFilter)) return false;
      if (matchedOnly && m.matchScore === 0) return false;
      if (needle) {
        const hay = [
          m.name,
          m.headline,
          m.profession,
          m.organization,
          m.location,
          ...m.skills,
          ...m.mentorshipTopics,
          ...m.certifications.map((c) => `${c.title} ${c.issuer}`),
          ...m.education.map((e) => `${e.degree} ${e.institution}`)
        ]
          .join(' ')
          .toLowerCase();
        if (!hay.includes(needle)) return false;
      }
      return true;
    });

  items.sort((a, b) => (b.matchScore - a.matchScore) || (b.experienceYears - a.experienceYears));

  return {
    mentors: items,
    topics: Array.from(allTopicsSet).sort(),
    studentGoals: goalTitles
  };
}

async function getApprovedMentorById(studentUserId, mentorUserId) {
  const { mentors } = await listApprovedMentors(studentUserId);
  const found = mentors.find((m) => m.userId === mentorUserId);
  if (!found) {
    const err = new Error('Mentor profile not found or not yet verified.');
    err.statusCode = 404;
    throw err;
  }
  return found;
}

async function requestMentorship(studentUserId, { mentorUserId, topic, message }, { sendEmail = sendMail } = {}) {
  if (studentUserId === mentorUserId) {
    const err = new Error('You cannot send a mentorship request to yourself.');
    err.statusCode = 400;
    throw err;
  }

  const [mentorUser, mentorProfile, studentUser, studentProfile] = await Promise.all([
    prisma.user.findUnique({ where: { id: mentorUserId } }),
    prisma.mentorProfile.findUnique({ where: { userId: mentorUserId } }),
    prisma.user.findUnique({ where: { id: studentUserId } }),
    prisma.profile.findUnique({ where: { userId: studentUserId } })
  ]);

  if (!mentorUser || mentorUser.role !== 'MENTOR' || !mentorProfile || mentorProfile.verificationStatus !== 'APPROVED') {
    const err = new Error('This mentor is not available for mentorship requests right now.');
    err.statusCode = 404;
    throw err;
  }

  if (!mentorProfile.acceptingRequests) {
    const err = new Error(`${mentorProfile.name} is currently paused on accepting new mentorship requests.`);
    err.statusCode = 409;
    throw err;
  }

  const [existingActivePair, mentorAcceptedCount, studentActiveRequestsCount] = await Promise.all([
    prisma.mentorshipRequest.findFirst({
      where: {
        studentUserId,
        mentorUserId,
        status: { in: ['PENDING', 'ACCEPTED'] }
      }
    }),
    prisma.mentorshipRequest.count({
      where: { mentorUserId, status: 'ACCEPTED' }
    }),
    prisma.mentorshipRequest.count({
      where: { studentUserId, status: { in: ['PENDING', 'ACCEPTED'] } }
    })
  ]);

  if (existingActivePair) {
    const err = new Error(
      existingActivePair.status === 'ACCEPTED'
        ? `${mentorProfile.name} is already your active mentor.`
        : `You already have a pending mentorship request with ${mentorProfile.name}.`
    );
    err.statusCode = 409;
    throw err;
  }

  if (mentorAcceptedCount >= (mentorProfile.maxMentees || 5)) {
    const err = new Error(`${mentorProfile.name} currently has all mentorship slots filled.`);
    err.statusCode = 409;
    throw err;
  }

  if (studentActiveRequestsCount >= env.MENTOR_MAX_ACTIVE_STUDENT_REQUESTS) {
    const err = new Error(
      `You can have at most ${env.MENTOR_MAX_ACTIVE_STUDENT_REQUESTS} active or pending mentorships at once.`
    );
    err.statusCode = 409;
    throw err;
  }

  const studentName = studentProfile?.name || 'An AlignGrad candidate';

  const result = await prisma.$transaction(async (tx) => {
    const reqRow = await tx.mentorshipRequest.create({
      data: {
        studentUserId,
        mentorUserId,
        topic: String(topic).trim(),
        message: String(message).trim(),
        status: 'PENDING'
      }
    });

    const notif = await tx.notification.create({
      data: {
        userId: mentorUserId,
        type: 'MENTORSHIP_REQUESTED',
        title: `New mentorship request from ${studentName}`,
        body: `Topic: ${String(topic).trim()} — "${String(message).trim().slice(0, 140)}"`,
        metadata: {
          requestId: reqRow.id,
          studentUserId,
          topic: String(topic).trim(),
          route: '/requests'
        }
      }
    });

    return { reqRow, notif };
  });

  notifyUserNotification(mentorUserId, {
    id: result.notif.id,
    type: 'MENTORSHIP_REQUESTED',
    title: result.notif.title
  });

  if (mentorUser.email) {
    const mail = buildMentorRequestReceivedEmail({
      mentorName: mentorProfile.name,
      studentName,
      studentEmail: studentUser?.email || '',
      topic: String(topic).trim(),
      message: String(message).trim()
    });
    Promise.resolve(sendEmail({ to: mentorUser.email, ...mail })).catch((err) => {
      console.error('[Mentor] Request notification email failed:', err.message);
    });
  }

  return result.reqRow;
}

async function listStudentMentorships(studentUserId) {
  const [requests, notifications] = await Promise.all([
    prisma.mentorshipRequest.findMany({
      where: { studentUserId },
      orderBy: { createdAt: 'desc' }
    }),
    prisma.notification.findMany({
      where: { userId: studentUserId },
      orderBy: { createdAt: 'desc' },
      take: 30
    })
  ]);

  const mentorIds = [...new Set(requests.map((r) => r.mentorUserId))];
  const [mentorProfiles, mentorUsers] = mentorIds.length
    ? await Promise.all([
        prisma.mentorProfile.findMany({ where: { userId: { in: mentorIds } } }),
        prisma.user.findMany({ where: { id: { in: mentorIds } } })
      ])
    : [[], []];

  const profById = new Map(mentorProfiles.map((m) => [m.userId, m]));
  const userById = new Map(mentorUsers.map((u) => [u.id, u]));
  const chatRequestIds = requests
    .filter((r) => r.status === 'ACCEPTED' || r.status === 'COMPLETED')
    .map((r) => r.id);
  const { unreadByRequest, lastMessageByRequest } = await loadChatSummaryByRequest(chatRequestIds, studentUserId);

  const items = requests.map((r) => {
    const mp = profById.get(r.mentorUserId);
    const mu = userById.get(r.mentorUserId);
    return {
      id: r.id,
      mentorUserId: r.mentorUserId,
      topic: r.topic,
      message: r.message,
      status: r.status,
      mentorResponseNote: r.mentorResponseNote || null,
      respondedAt: r.respondedAt || null,
      createdAt: r.createdAt,
      unreadCount: unreadByRequest.get(r.id) || 0,
      lastMessage: lastMessageByRequest.get(r.id) || null,
      mentor: {
        name: mp?.name || 'Mentor',
        profession: mp?.profession || '',
        organization: mp?.organization || '',
        experienceYears: mp?.experienceYears || 0,
        sessionFormat: mp?.sessionFormat || '1:1 Online',
        avatarUrl: mp?.avatarUrl || '',
        linkedinUrl: mp?.linkedinUrl || '',
        email: r.status === 'ACCEPTED' ? (mu?.email || '') : '',
        phone: r.status === 'ACCEPTED' ? (mp?.phone || '') : ''
      }
    };
  });

  return {
    requests: items,
    notifications,
    unreadNotificationsCount: notifications.filter((n) => !n.readAt).length
  };
}

async function withdrawMentorshipRequest(studentUserId, requestId) {
  const existing = await prisma.mentorshipRequest.findUnique({ where: { id: requestId } });
  if (!existing || existing.studentUserId !== studentUserId) {
    const err = new Error('Mentorship request not found.');
    err.statusCode = 404;
    throw err;
  }
  if (existing.status !== 'PENDING') {
    const err = new Error('Only pending requests can be withdrawn.');
    err.statusCode = 409;
    throw err;
  }
  return prisma.mentorshipRequest.update({
    where: { id: requestId },
    data: { status: 'WITHDRAWN' }
  });
}

async function markNotificationsRead(userId, notificationIds = null) {
  const where = {
    userId,
    readAt: null,
    ...(Array.isArray(notificationIds) && notificationIds.length > 0 ? { id: { in: notificationIds } } : {})
  };
  await prisma.notification.updateMany({
    where,
    data: { readAt: new Date() }
  });
  return { success: true };
}

module.exports = {
  buildMentorProfileData,
  initialVerificationStatus,
  ensureMentorProfileExists,
  getMentorDashboard,
  updateMentorProfile,
  respondToMentorshipRequest,
  listApprovedMentors,
  getApprovedMentorById,
  requestMentorship,
  listStudentMentorships,
  withdrawMentorshipRequest,
  markNotificationsRead
};
