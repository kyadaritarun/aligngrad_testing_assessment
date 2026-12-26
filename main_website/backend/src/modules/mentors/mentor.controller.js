const mentorService = require('./mentor.service');
const mentorChatService = require('./mentorChat.service');
const { sendError } = require('../../shared/http/sendError');

function requireMentor(req, res) {
  if (req.user?.role === 'MENTOR') return true;
  res.status(403).json({ error: 'Mentor access required.' });
  return false;
}

function requireStudent(req, res) {
  if (req.user?.role === 'STUDENT') return true;
  res.status(403).json({ error: 'Student access required.' });
  return false;
}

exports.getMentorDashboard = async (req, res) => {
  if (!requireMentor(req, res)) return;
  try {
    const dashboard = await mentorService.getMentorDashboard(req.user.id);
    res.json({ success: true, ...dashboard });
  } catch (err) {
    sendError(res, err, err.statusCode || 500, 'Failed to load mentor dashboard');
  }
};

exports.updateMentorProfile = async (req, res) => {
  if (!requireMentor(req, res)) return;
  try {
    const profile = await mentorService.updateMentorProfile(req.user.id, req.body);
    res.json({ success: true, profile });
  } catch (err) {
    sendError(res, err, err.statusCode || 500, 'Failed to save mentor profile');
  }
};

exports.respondToRequest = async (req, res) => {
  if (!requireMentor(req, res)) return;
  try {
    const request = await mentorService.respondToMentorshipRequest(req.user.id, req.params.requestId, req.body);
    res.json({ success: true, request });
  } catch (err) {
    sendError(res, err, err.statusCode || 500, 'Failed to update mentorship request');
  }
};

exports.listDirectory = async (req, res) => {
  if (!requireStudent(req, res)) return;
  try {
    const data = await mentorService.listApprovedMentors(req.user.id, {
      search: req.query.search || '',
      topic: req.query.topic || '',
      minExperience: req.query.minExperience || 0,
      matchedOnly: String(req.query.matchedOnly || 'false') === 'true'
    });
    res.json({ success: true, ...data });
  } catch (err) {
    sendError(res, err, err.statusCode || 500, 'Failed to load mentors directory');
  }
};

exports.getMentorDetail = async (req, res) => {
  if (!requireStudent(req, res)) return;
  try {
    const mentor = await mentorService.getApprovedMentorById(req.user.id, req.params.mentorUserId);
    res.json({ success: true, mentor });
  } catch (err) {
    sendError(res, err, err.statusCode || 500, 'Failed to load mentor profile');
  }
};

exports.listMyMentorships = async (req, res) => {
  if (!requireStudent(req, res)) return;
  try {
    const data = await mentorService.listStudentMentorships(req.user.id);
    res.json({ success: true, ...data });
  } catch (err) {
    sendError(res, err, err.statusCode || 500, 'Failed to load your mentorships');
  }
};

exports.createRequest = async (req, res) => {
  if (!requireStudent(req, res)) return;
  try {
    const request = await mentorService.requestMentorship(req.user.id, req.body);
    res.status(201).json({
      success: true,
      message: 'Mentorship request sent! Your mentor has been notified.',
      request
    });
  } catch (err) {
    sendError(res, err, err.statusCode || 500, 'Could not send mentorship request');
  }
};

exports.withdrawRequest = async (req, res) => {
  if (!requireStudent(req, res)) return;
  try {
    const request = await mentorService.withdrawMentorshipRequest(req.user.id, req.params.requestId);
    res.json({ success: true, request });
  } catch (err) {
    sendError(res, err, err.statusCode || 500, 'Could not withdraw mentorship request');
  }
};

exports.markNotificationsRead = async (req, res) => {
  try {
    const result = await mentorService.markNotificationsRead(req.user.id, req.body?.notificationIds || null);
    res.json(result);
  } catch (err) {
    sendError(res, err, err.statusCode || 500, 'Could not update notifications');
  }
};

exports.getMentorshipMessages = async (req, res) => {
  try {
    const data = await mentorChatService.getMentorshipMessages(req.user.id, req.params.requestId, {
      after: req.query.after,
      before: req.query.before,
      limit: req.query.limit
    });
    res.json({ success: true, ...data });
  } catch (err) {
    sendError(res, err, err.statusCode || 500, 'Could not load mentorship chat');
  }
};

exports.sendMentorshipMessage = async (req, res) => {
  try {
    const message = await mentorChatService.sendMentorshipMessage(req.user.id, req.params.requestId, req.body);
    res.status(201).json({ success: true, message });
  } catch (err) {
    sendError(res, err, err.statusCode || 500, 'Could not send message');
  }
};
