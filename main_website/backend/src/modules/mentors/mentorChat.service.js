const { prisma } = require('../../infrastructure/database');
const { notifyMentorshipChat } = require('../gigs/gigRealtime');

const CHAT_READ_STATUSES = new Set(['ACCEPTED', 'COMPLETED']);
const CHAT_WRITE_STATUS = 'ACCEPTED';
const DEFAULT_LIMIT = 50;

function chatError(message, statusCode) {
  const err = new Error(message);
  err.statusCode = statusCode;
  return err;
}

const byChronologicalOrder = (a, b) =>
  new Date(a.createdAt) - new Date(b.createdAt) || String(a.id).localeCompare(String(b.id));

function formatMessage(row) {
  return {
    id: row.id,
    requestId: row.requestId,
    senderUserId: row.senderUserId,
    text: row.text || null,
    fileUrl: row.fileUrl || null,
    readAt: row.readAt || null,
    createdAt: row.createdAt
  };
}

/** Ensures caller is either the student or mentor on an accepted/completed request. */
async function assertChatParticipant(userId, requestId) {
  const reqRow = await prisma.mentorshipRequest.findUnique({ where: { id: requestId } });
  if (!reqRow) {
    throw chatError('Mentorship request not found.', 404);
  }
  if (reqRow.studentUserId !== userId && reqRow.mentorUserId !== userId) {
    throw chatError('You do not have access to this mentorship conversation.', 403);
  }
  if (!CHAT_READ_STATUSES.has(reqRow.status)) {
    throw chatError('Chat unlocks once the mentorship request is accepted.', 403);
  }
  return reqRow;
}

/** Returns Maps `{ unreadByRequest, lastMessageByRequest }` for a set of mentorship request IDs. */
async function loadChatSummaryByRequest(requestIds, viewerUserId) {
  const ids = [...new Set((requestIds || []).filter(Boolean))];
  const unreadByRequest = new Map();
  const lastMessageByRequest = new Map();
  if (ids.length === 0) return { unreadByRequest, lastMessageByRequest };

  const [unreadRows, recentRows] = await Promise.all([
    viewerUserId
      ? prisma.mentorshipMessage.findMany({
          where: {
            requestId: { in: ids },
            readAt: null,
            senderUserId: { not: viewerUserId }
          },
          select: { requestId: true }
        })
      : Promise.resolve([]),
    prisma.mentorshipMessage.findMany({
      where: { requestId: { in: ids } },
      orderBy: { createdAt: 'desc' },
      take: Math.min(250, ids.length * 25),
      select: {
        id: true,
        requestId: true,
        senderUserId: true,
        text: true,
        fileUrl: true,
        createdAt: true
      }
    })
  ]);

  for (const row of unreadRows) {
    unreadByRequest.set(row.requestId, (unreadByRequest.get(row.requestId) || 0) + 1);
  }

  for (const row of [...recentRows].sort((a, b) => byChronologicalOrder(b, a))) {
    if (!lastMessageByRequest.has(row.requestId)) {
      lastMessageByRequest.set(row.requestId, {
        id: row.id,
        senderUserId: row.senderUserId,
        text: row.text || null,
        fileUrl: row.fileUrl || null,
        createdAt: row.createdAt
      });
    }
  }

  return { unreadByRequest, lastMessageByRequest };
}

/** Returns Map<requestId, unreadCount> of unread messages sent by the other participant. */
async function loadUnreadCountsByRequest(requestIds, viewerUserId) {
  const { unreadByRequest } = await loadChatSummaryByRequest(requestIds, viewerUserId);
  return unreadByRequest;
}

async function getMentorshipMessages(userId, requestId, { after, before, limit = DEFAULT_LIMIT } = {}) {
  const reqRow = await assertChatParticipant(userId, requestId);
  const take = Math.min(100, Math.max(1, Number(limit) || DEFAULT_LIMIT));

  let rows;
  let hasMore = false;

  if (after) {
    const raw = await prisma.mentorshipMessage.findMany({
      where: { requestId, createdAt: { gte: new Date(after) } },
      orderBy: { createdAt: 'asc' },
      take: take + 1
    });
    hasMore = raw.length > take;
    rows = raw.slice(0, take);
  } else if (before) {
    const raw = await prisma.mentorshipMessage.findMany({
      where: { requestId, createdAt: { lte: new Date(before) } },
      orderBy: { createdAt: 'desc' },
      take: take + 1
    });
    hasMore = raw.length > take;
    rows = raw.slice(0, take).reverse();
  } else {
    const raw = await prisma.mentorshipMessage.findMany({
      where: { requestId },
      orderBy: { createdAt: 'desc' },
      take: take + 1
    });
    hasMore = raw.length > take;
    rows = raw.slice(0, take).reverse();
  }

  let markedRead = false;
  if (!before) {
    const updated = await prisma.mentorshipMessage.updateMany({
      where: {
        requestId,
        readAt: null,
        senderUserId: { not: userId }
      },
      data: { readAt: new Date() }
    });
    markedRead = (updated?.count || 0) > 0;
  }

  const messages = [...rows].sort(byChronologicalOrder).map(formatMessage);

  return {
    messages,
    hasMore,
    markedRead,
    canSend: reqRow.status === CHAT_WRITE_STATUS,
    status: reqRow.status
  };
}

async function sendMentorshipMessage(userId, requestId, { text, fileUrl } = {}) {
  const reqRow = await assertChatParticipant(userId, requestId);
  if (reqRow.status !== CHAT_WRITE_STATUS) {
    throw chatError('This mentorship is completed. New messages can no longer be sent.', 403);
  }

  const cleanText = typeof text === 'string' ? text.trim() : '';
  const cleanFileUrl = typeof fileUrl === 'string' ? fileUrl.trim() : '';
  if (!cleanText && !cleanFileUrl) {
    throw chatError('Write a message or attach a file.', 400);
  }

  const created = await prisma.mentorshipMessage.create({
    data: {
      requestId,
      senderUserId: userId,
      text: cleanText || null,
      fileUrl: cleanFileUrl || null
    }
  });

  notifyMentorshipChat({
    requestId,
    studentUserId: reqRow.studentUserId,
    mentorUserId: reqRow.mentorUserId
  });

  return formatMessage(created);
}

module.exports = {
  assertChatParticipant,
  loadChatSummaryByRequest,
  loadUnreadCountsByRequest,
  getMentorshipMessages,
  sendMentorshipMessage
};
