process.env.NODE_ENV = 'test';
process.env.DATABASE_URL = '';
process.env.REDIS_URL = '';
process.env.JWT_SECRET = 'test-mentor-secret';
process.env.MENTOR_AUTO_APPROVE = 'false';

const { test } = require('node:test');
const assert = require('node:assert/strict');
const { prisma } = require('../../src/infrastructure/database');
const mentorService = require('../../src/modules/mentors/mentor.service');
const mentorController = require('../../src/modules/mentors/mentor.controller');
const { updateMentorProfileSchema, createMentorshipRequestSchema, respondMentorshipSchema } = require('../../src/modules/mentors/mentor.validator');
const { signupSchema } = require('../../src/modules/auth/auth.validator');
const { buildMentorRequestReceivedEmail, buildMentorshipDecisionEmail } = require('../../src/modules/mentors/mentor.email');

function fakeRes() {
  return {
    statusCode: 200,
    body: null,
    status(c) { this.statusCode = c; return this; },
    json(b) { this.body = b; return this; }
  };
}

test('signupSchema and mentor validators validate MENTOR credentials cleanly', () => {
  const ok = signupSchema.body.safeParse({
    email: 'mentor.test@example.com',
    password: 'Password123',
    role: 'MENTOR',
    name: 'Dr. Vikram Mehta',
    mentorProfile: {
      profession: 'Principal Architect',
      organization: 'CloudScale',
      experienceYears: 12,
      education: [{ degree: 'M.Tech', fieldOfStudy: 'CS', institution: 'IIT Madras', startYear: '2011', endYear: '2013' }],
      mentorshipTopics: ['System Design', 'Career Roadmap'],
      certifications: [{ title: 'AWS Solutions Architect', issuer: 'AWS', year: '2024', credentialUrl: 'https://aws.amazon.com/cert' }],
      skills: ['Distributed Systems', 'Go'],
      languages: ['English', 'Hindi']
    }
  });
  assert.strictEqual(ok.success, true);

  assert.strictEqual(
    respondMentorshipSchema.body.safeParse({ action: 'DECLINE', note: '' }).success,
    false
  );
  assert.strictEqual(
    createMentorshipRequestSchema.body.safeParse({
      mentorUserId: 'u1',
      topic: 'System Design',
      message: 'Need weekly feedback on distributed systems projects.'
    }).success,
    true
  );
  assert.strictEqual(
    updateMentorProfileSchema.body.safeParse({
      name: 'Dr. Vikram Mehta',
      profession: 'Principal Architect',
      experienceYears: -2
    }).success,
    false
  );
});

test('full mentorship flow: mentor verification gate, student discovery, request notification + email, accept & decline', async () => {
  const mentorUser = await prisma.user.create({
    data: { email: 'mentor1@example.com', password: 'x', role: 'MENTOR', regNo: 'MEN001', emailVerified: true }
  });
  const mentorProfile = await prisma.mentorProfile.create({
    data: {
      userId: mentorUser.id,
      ...mentorService.buildMentorProfileData({
        name: 'Vikram Mehta',
        profession: 'Staff Backend Engineer',
        organization: 'FinTech Labs',
        experienceYears: 9,
        headline: 'Helping students transition into scalable backend systems',
        education: [{ degree: 'B.Tech', fieldOfStudy: 'Computer Science', institution: 'NIT Trichy', startYear: '2013', endYear: '2017' }],
        mentorshipTopics: ['Backend Engineering', 'System Design', 'Mock Interviews'],
        certifications: [{ title: 'CKA Kubernetes', issuer: 'CNCF', year: '2024' }],
        skills: ['Node.js', 'PostgreSQL', 'Docker'],
        languages: ['English', 'Hindi'],
        maxMentees: 2
      }),
      verificationStatus: 'PENDING'
    }
  });

  const studentUser = await prisma.user.create({
    data: { email: 'student1@example.com', password: 'x', role: 'STUDENT', regNo: 'CAN001', emailVerified: true }
  });
  await prisma.profile.create({
    data: {
      userId: studentUser.id,
      name: 'Rohan Kulkarni',
      username: 'rohan_k',
      publicProfile: true,
      bio: 'Backend builder focused on scalable APIs.',
      skills: [
        { name: 'Node.js', rating: 7, verifiedRating: 8 },
        { name: 'PostgreSQL', rating: 7 }
      ],
      education: [{ eduType: 'College', degree: 'B.E.', fieldOfStudy: 'CSE', institute: 'RVCE', endDate: '2026-06' }],
      projects: [{ title: 'Queue Worker', role: 'Lead', startDate: '2025-01', description: 'Async task processor', skills: ['Node.js'], codeUrl: 'https://github.com/rohan/qw' }],
      experience: [{ expType: 'Internship', designation: 'Backend Intern', companyName: 'FinTech Labs', startDate: '2025-05', description: 'Built REST APIs' }],
      certificates: [{ title: 'Honors CS', certType: 'institution', institutionName: 'RVCE', verificationStatus: 'APPROVED', adminNote: 'internal secret note' }]
    }
  });

  // Pending mentor must NOT appear in student directory yet
  let dir = await mentorService.listApprovedMentors(studentUser.id);
  assert.strictEqual(dir.mentors.length, 0);

  // Student cannot request an unapproved mentor
  await assert.rejects(
    () => mentorService.requestMentorship(studentUser.id, {
      mentorUserId: mentorUser.id,
      topic: 'System Design',
      message: 'Please mentor me on backend interviews.'
    }),
    /not available/
  );

  // Admin approves mentor
  await prisma.mentorProfile.update({
    where: { id: mentorProfile.id },
    data: { verificationStatus: 'APPROVED' }
  });

  dir = await mentorService.listApprovedMentors(studentUser.id, { search: 'FinTech' });
  assert.strictEqual(dir.mentors.length, 1);
  assert.strictEqual(dir.mentors[0].name, 'Vikram Mehta');
  assert.ok(dir.mentors[0].matchScore > 0);

  // Student requests mentor -> creates MentorshipRequest + Notification + triggers Email
  const sentEmails = [];
  const reqRow = await mentorService.requestMentorship(
    studentUser.id,
    {
      mentorUserId: mentorUser.id,
      topic: 'System Design',
      message: 'Preparing for backend SDE-1 roles and need architecture guidance.'
    },
    { sendEmail: async (m) => sentEmails.push(m) }
  );
  assert.strictEqual(reqRow.status, 'PENDING');
  assert.strictEqual(sentEmails.length, 1);
  assert.strictEqual(sentEmails[0].to, 'mentor1@example.com');
  assert.match(sentEmails[0].html, /Rohan Kulkarni/);

  // Duplicate request blocked
  await assert.rejects(
    () => mentorService.requestMentorship(studentUser.id, {
      mentorUserId: mentorUser.id,
      topic: 'System Design',
      message: 'Duplicate request should fail cleanly.'
    }),
    /already have a pending/
  );

  // Mentor dashboard shows pending request, student verified skills, and 1 unread notification
  let dash = await mentorService.getMentorDashboard(mentorUser.id);
  assert.strictEqual(dash.stats.pendingCount, 1);
  assert.strictEqual(dash.unreadNotificationsCount, 1);
  assert.strictEqual(dash.requests[0].student.name, 'Rohan Kulkarni');
  assert.strictEqual(dash.requests[0].student.verifiedSkills[0].name, 'Node.js');
  assert.strictEqual(dash.requests[0].student.bio, 'Backend builder focused on scalable APIs.');
  assert.strictEqual(dash.requests[0].student.skills.length, 2);
  assert.strictEqual(dash.requests[0].student.projects.length, 1);
  assert.strictEqual(dash.requests[0].student.experience.length, 1);
  assert.strictEqual(dash.requests[0].student.certificates[0].verificationStatus, 'APPROVED');
  assert.strictEqual(dash.requests[0].student.certificates[0].adminNote, undefined);
  // Student contact details stay hidden until ACCEPTED
  assert.strictEqual(dash.requests[0].student.email, '');

  // Mentor marks notification read
  await mentorService.markNotificationsRead(mentorUser.id);
  dash = await mentorService.getMentorDashboard(mentorUser.id);
  assert.strictEqual(dash.unreadNotificationsCount, 0);

  // Mentor accepts request -> student receives Notification + Email + contact details unlock
  const decisionEmails = [];
  const accepted = await mentorService.respondToMentorshipRequest(
    mentorUser.id,
    reqRow.id,
    { action: 'ACCEPT', note: 'Happy to mentor you! Join on Saturdays at 11 AM.' },
    { sendEmail: async (m) => decisionEmails.push(m) }
  );
  assert.strictEqual(accepted.status, 'ACCEPTED');
  assert.strictEqual(decisionEmails.length, 1);
  assert.strictEqual(decisionEmails[0].to, 'student1@example.com');

  const studentMentorships = await mentorService.listStudentMentorships(studentUser.id);
  assert.strictEqual(studentMentorships.unreadNotificationsCount, 1);
  assert.strictEqual(studentMentorships.requests[0].status, 'ACCEPTED');
  assert.strictEqual(studentMentorships.requests[0].mentor.email, 'mentor1@example.com');

  dash = await mentorService.getMentorDashboard(mentorUser.id);
  assert.strictEqual(dash.stats.activeMenteesCount, 1);
  assert.strictEqual(dash.mentees[0].student.email, 'student1@example.com');

  // Role isolation guard in controller
  const forbiddenRes = fakeRes();
  await mentorController.getMentorDashboard({ user: { id: studentUser.id, role: 'STUDENT' } }, forbiddenRes);
  assert.strictEqual(forbiddenRes.statusCode, 403);
});

test('mentor emails HTML-escape student and mentor text', () => {
  const reqMail = buildMentorRequestReceivedEmail({
    mentorName: '<b>Mentor</b>',
    studentName: '<script>x</script>',
    topic: '<img src=x>',
    message: 'Help & guidance'
  });
  assert.match(reqMail.html, /&lt;script&gt;x&lt;\/script&gt;/);
  const decMail = buildMentorshipDecisionEmail({
    studentName: 'A',
    mentorName: 'M',
    action: 'DECLINE',
    topic: 'Prep',
    note: '<svg/onload=alert(1)>'
  });
  assert.match(decMail.html, /&lt;svg\/onload=alert\(1\)&gt;/);
});

test('mentor routes load cleanly under /api/mentors', () => {
  const mentorRoutes = require('../../src/modules/mentors/mentor.routes');
  const paths = mentorRoutes.stack.filter((l) => l.route).map((l) => l.route.path);
  assert.ok(paths.includes('/me/dashboard'));
  assert.ok(paths.includes('/me/profile'));
  assert.ok(paths.includes('/directory'));
  assert.ok(paths.includes('/requests'));
  assert.ok(paths.includes('/my-requests'));
});

test('emailVerificationService initiateVerification & verifyPin handle pendingMentorProfile without null Json issues', async (t) => {
  const emailTransport = require('../../src/infrastructure/email/emailTransport');
  const sentEmails = [];
  t.mock.method(emailTransport.getTransporter(), 'sendMail', async (mailOptions) => {
    sentEmails.push(mailOptions);
    return { messageId: 'mock-msg-id' };
  });

  const emailVerificationService = require('../../src/modules/auth/services/emailVerification.service');

  // STUDENT signup omits pendingMentorProfile instead of passing raw null
  await emailVerificationService.initiateVerification({
    email: 'student.signup.check@example.com',
    password: 'Password123',
    role: 'STUDENT',
    name: 'Test Student'
  });
  const studentRow = await prisma.user.findUnique({ where: { email: 'student.signup.check@example.com' } });
  assert.ok(studentRow);
  assert.equal(studentRow.pendingMentorProfile, undefined);

  // MENTOR signup stores pendingMentorProfile and verifyPin provisions MentorProfile
  await emailVerificationService.initiateVerification({
    email: 'mentor.signup.check@example.com',
    password: 'Password123',
    role: 'MENTOR',
    name: 'Mentor Signup Check',
    mentorProfile: {
      profession: 'Staff Engineer',
      experienceYears: 7,
      education: [{ degree: 'B.Tech', institution: 'NIT' }],
      mentorshipTopics: ['System Design'],
      mentorshipBio: 'Helping engineers prepare for architecture interviews.'
    }
  });
  const mentorRow = await prisma.user.findUnique({ where: { email: 'mentor.signup.check@example.com' } });
  assert.ok(mentorRow);
  assert.equal(mentorRow.role, 'MENTOR');
  assert.equal(mentorRow.pendingMentorProfile.profession, 'Staff Engineer');

  const mentorPinMatch = String(sentEmails[sentEmails.length - 1]?.text || '').match(/\b(\d{6})\b/);
  assert.ok(mentorPinMatch, 'Expected 6-digit PIN in verification email text');
  const verified = await emailVerificationService.verifyPin({
    email: 'mentor.signup.check@example.com',
    pin: mentorPinMatch[1],
    role: 'MENTOR'
  });
  assert.equal(verified.user.role, 'MENTOR');
  const createdProfile = await prisma.mentorProfile.findUnique({ where: { userId: verified.user.id } });
  assert.ok(createdProfile);
  assert.equal(createdProfile.profession, 'Staff Engineer');
});
