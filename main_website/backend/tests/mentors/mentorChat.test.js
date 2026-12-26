process.env.NODE_ENV = 'test';
process.env.DATABASE_URL = '';

const test = require('node:test');
const assert = require('node:assert/strict');

const { prisma } = require('../../src/infrastructure/database');
const {
  getMentorshipMessagesSchema,
  sendMentorshipMessageSchema
} = require('../../src/modules/mentors/mentor.validator');
const {
  assertChatParticipant,
  getMentorshipMessages,
  sendMentorshipMessage
} = require('../../src/modules/mentors/mentorChat.service');
const {
  getMentorDashboard,
  listStudentMentorships
} = require('../../src/modules/mentors/mentor.service');

const createdUserIds = [];
const createdRequestIds = [];

async function seedPair({ status = 'ACCEPTED', tag = Date.now() }) {
  const mentorUser = await prisma.user.create({
    data: {
      email: `chat-mentor-${tag}-${Math.random().toString(36).slice(2, 6)}@test.local`,
      passwordHash: 'hashed',
      role: 'MENTOR',
      regNo: `MEN${Math.floor(Math.random() * 900 + 100)}`,
      isVerified: true
    }
  });
  const studentUser = await prisma.user.create({
    data: {
      email: `chat-student-${tag}-${Math.random().toString(36).slice(2, 6)}@test.local`,
      passwordHash: 'hashed',
      role: 'STUDENT',
      regNo: `CAN${Math.floor(Math.random() * 900 + 100)}`,
      isVerified: true
    }
  });
  createdUserIds.push(mentorUser.id, studentUser.id);

  await prisma.mentorProfile.create({
    data: {
      userId: mentorUser.id,
      fullName: 'Dr. Mentor',
      profession: 'Staff Engineer',
      organization: 'AlignCorp',
      experienceYears: 8,
      verificationStatus: 'APPROVED',
      acceptingRequests: true,
      maxMentees: 5,
      mentorshipTopics: ['System Design']
    }
  });

  await prisma.profile.create({
    data: {
      userId: studentUser.id,
      fullName: 'Student Learner',
      username: `student_${tag}_${Math.random().toString(36).slice(2, 5)}`
    }
  });

  const reqRow = await prisma.mentorshipRequest.create({
    data: {
      studentUserId: studentUser.id,
      mentorUserId: mentorUser.id,
      topic: 'System Design',
      message: 'Would love guidance on distributed systems.',
      status,
      respondedAt: status !== 'PENDING' ? new Date() : null
    }
  });
  createdRequestIds.push(reqRow.id);

  return { mentorUser, studentUser, reqRow };
}

test.after(async () => {
  if (createdRequestIds.length) {
    if (typeof prisma.mentorshipMessage?.deleteMany === 'function') {
      await prisma.mentorshipMessage.deleteMany({ where: { requestId: { in: createdRequestIds } } });
    }
    if (typeof prisma.mentorshipRequest?.deleteMany === 'function') {
      await prisma.mentorshipRequest.deleteMany({ where: { id: { in: createdRequestIds } } });
    }
  }
  if (createdUserIds.length) {
    if (typeof prisma.mentorProfile?.deleteMany === 'function') {
      await prisma.mentorProfile.deleteMany({ where: { userId: { in: createdUserIds } } });
    }
    if (typeof prisma.profile?.deleteMany === 'function') {
      await prisma.profile.deleteMany({ where: { userId: { in: createdUserIds } } });
    }
    if (typeof prisma.user?.deleteMany === 'function') {
      await prisma.user.deleteMany({ where: { id: { in: createdUserIds } } });
    }
  }
});

test('validator rejects empty messages, oversized messages, and non-http file URLs', () => {
  const emptyRes = sendMentorshipMessageSchema.body.safeParse({});
  assert.equal(emptyRes.success, false);

  const tooLongRes = sendMentorshipMessageSchema.body.safeParse({ text: 'a'.repeat(2001) });
  assert.equal(tooLongRes.success, false);

  const unsafeUrlRes = sendMentorshipMessageSchema.body.safeParse({
    fileUrl: 'javascript:alert(1)'
  });
  assert.equal(unsafeUrlRes.success, false);

  const validTextRes = sendMentorshipMessageSchema.body.safeParse({ text: 'Hello mentor!' });
  assert.equal(validTextRes.success, true);

  const validFileRes = sendMentorshipMessageSchema.body.safeParse({
    fileUrl: 'https://cdn.example.com/resume.pdf'
  });
  assert.equal(validFileRes.success, true);

  const validQueryRes = getMentorshipMessagesSchema.query.safeParse({
    after: new Date().toISOString(),
    limit: '25'
  });
  assert.equal(validQueryRes.success, true);
  assert.equal(validQueryRes.data.limit, 25);
});

test('participant and status gates block outsiders, pending, declined, and withdrawn threads', async () => {
  const { reqRow } = await seedPair({ status: 'PENDING', tag: 'gate1' });
  const outsider = await prisma.user.create({
    data: { email: `outsider-${Date.now()}@test.local`, passwordHash: 'h', role: 'STUDENT', isVerified: true }
  });
  createdUserIds.push(outsider.id);

  await assert.rejects(
    () => assertChatParticipant(outsider.id, 'non-existent-id'),
    (err) => err.statusCode === 404
  );

  await assert.rejects(
    () => assertChatParticipant(outsider.id, reqRow.id),
    (err) => err.statusCode === 403
  );

  for (const blockedStatus of ['PENDING', 'DECLINED', 'WITHDRAWN']) {
    const pair = await seedPair({ status: blockedStatus, tag: `blk-${blockedStatus}` });
    await assert.rejects(
      () => getMentorshipMessages(pair.studentUser.id, pair.reqRow.id),
      (err) => err.statusCode === 403
    );
    await assert.rejects(
      () => sendMentorshipMessage(pair.mentorUser.id, pair.reqRow.id, { text: 'Hi' }),
      (err) => err.statusCode === 403
    );
  }
});

test('accepted thread supports 2-way messaging, file attachments, read tracking, and unreadCounts', async () => {
  const { mentorUser, studentUser, reqRow } = await seedPair({ status: 'ACCEPTED', tag: 'twoway' });

  const m1 = await sendMentorshipMessage(studentUser.id, reqRow.id, { text: 'Hi mentor, thanks for accepting!' });
  const m2 = await sendMentorshipMessage(studentUser.id, reqRow.id, {
    text: 'Attaching my resume draft',
    fileUrl: 'https://bucket.s3.amazonaws.com/docs/resume.pdf'
  });
  assert.equal(m1.senderUserId, studentUser.id);
  assert.equal(m2.fileUrl, 'https://bucket.s3.amazonaws.com/docs/resume.pdf');

  // Unread counts & latest message preview before mentor opens chat
  const mentorDashBefore = await getMentorDashboard(mentorUser.id);
  assert.equal(mentorDashBefore.stats.unreadMessagesCount, 2);
  const mentorReqRowBefore = mentorDashBefore.requests.find((r) => r.id === reqRow.id);
  assert.equal(mentorReqRowBefore.unreadCount, 2);
  assert.equal(mentorReqRowBefore.lastMessage?.text, 'Attaching my resume draft');
  assert.equal(mentorReqRowBefore.lastMessage?.fileUrl, 'https://bucket.s3.amazonaws.com/docs/resume.pdf');

  // Student should not see their own outgoing messages as unread
  const studentListBefore = await listStudentMentorships(studentUser.id);
  assert.equal(studentListBefore.requests.find((r) => r.id === reqRow.id).unreadCount, 0);

  // Pagination with `before` does NOT mark messages read
  const olderSlice = await getMentorshipMessages(mentorUser.id, reqRow.id, {
    before: new Date(Date.now() + 60000).toISOString(),
    limit: 10
  });
  assert.equal(olderSlice.markedRead, false);

  // Opening latest slice marks incoming messages read
  const mentorThread = await getMentorshipMessages(mentorUser.id, reqRow.id, {});
  assert.equal(mentorThread.messages.length, 2);
  assert.equal(mentorThread.canSend, true);
  assert.equal(mentorThread.markedRead, true);

  const mentorDashAfter = await getMentorDashboard(mentorUser.id);
  assert.equal(mentorDashAfter.stats.unreadMessagesCount, 0);

  // Mentor replies -> Student gets unreadCount = 1 until reading
  await sendMentorshipMessage(mentorUser.id, reqRow.id, { text: 'Looks solid! Let us review Friday.' });
  const studentListMid = await listStudentMentorships(studentUser.id);
  assert.equal(studentListMid.requests.find((r) => r.id === reqRow.id).unreadCount, 1);

  const studentThread = await getMentorshipMessages(studentUser.id, reqRow.id, {});
  assert.equal(studentThread.messages.length, 3);
  assert.equal(studentThread.markedRead, true);

  const studentListAfter = await listStudentMentorships(studentUser.id);
  assert.equal(studentListAfter.requests.find((r) => r.id === reqRow.id).unreadCount, 0);
});

test('completed mentorship allows reading history but blocks sending new messages', async () => {
  const { mentorUser, studentUser, reqRow } = await seedPair({ status: 'ACCEPTED', tag: 'complete' });
  await sendMentorshipMessage(studentUser.id, reqRow.id, { text: 'First session notes' });

  await prisma.mentorshipRequest.update({
    where: { id: reqRow.id },
    data: { status: 'COMPLETED' }
  });

  const history = await getMentorshipMessages(studentUser.id, reqRow.id, {});
  assert.equal(history.canSend, false);
  assert.equal(history.status, 'COMPLETED');
  assert.equal(history.messages.length, 1);

  await assert.rejects(
    () => sendMentorshipMessage(mentorUser.id, reqRow.id, { text: 'Follow up' }),
    (err) => err.statusCode === 403
  );
});

test('cursor pagination returns chronological slices with accurate hasMore flag', async () => {
  const { studentUser, reqRow } = await seedPair({ status: 'ACCEPTED', tag: 'cursor' });
  const base = Date.now() - 10000;
  for (let i = 1; i <= 4; i += 1) {
    await prisma.mentorshipMessage.create({
      data: {
        requestId: reqRow.id,
        senderUserId: studentUser.id,
        text: `Msg ${i}`,
        createdAt: new Date(base + i * 1000)
      }
    });
  }

  const latestPage = await getMentorshipMessages(studentUser.id, reqRow.id, { limit: 2 });
  assert.equal(latestPage.messages.length, 2);
  assert.deepEqual(
    latestPage.messages.map((m) => m.text),
    ['Msg 3', 'Msg 4']
  );
  assert.equal(latestPage.hasMore, true);

  const afterPage = await getMentorshipMessages(studentUser.id, reqRow.id, {
    after: new Date(base + 2500).toISOString(),
    limit: 10
  });
  assert.deepEqual(
    afterPage.messages.map((m) => m.text),
    ['Msg 3', 'Msg 4']
  );
});
