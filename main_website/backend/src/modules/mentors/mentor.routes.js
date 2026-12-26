const express = require('express');
const router = express.Router();
const authMiddleware = require('../../middleware/auth');
const validate = require('../../middleware/validate');
const { relaxedLimit } = require('../../middleware/rateLimiter');
const controller = require('./mentor.controller');
const {
  updateMentorProfileSchema,
  createMentorshipRequestSchema,
  respondMentorshipSchema,
  withdrawMentorshipSchema,
  markNotificationsSchema,
  getMentorshipMessagesSchema,
  sendMentorshipMessageSchema
} = require('./mentor.validator');

router.use(authMiddleware);

// Mentor Portal routes
router.get('/me/dashboard', relaxedLimit, controller.getMentorDashboard);
router.put('/me/profile', relaxedLimit, validate(updateMentorProfileSchema), controller.updateMentorProfile);
router.patch('/requests/:requestId/respond', relaxedLimit, validate(respondMentorshipSchema), controller.respondToRequest);

// Student Portal Mentor Directory & Requests
router.get('/directory', relaxedLimit, controller.listDirectory);
router.get('/directory/:mentorUserId', relaxedLimit, controller.getMentorDetail);
router.get('/my-requests', relaxedLimit, controller.listMyMentorships);
router.post('/requests', relaxedLimit, validate(createMentorshipRequestSchema), controller.createRequest);
router.patch('/requests/:requestId/withdraw', relaxedLimit, validate(withdrawMentorshipSchema), controller.withdrawRequest);

// Shared user notifications mark-read (Mentor & Student)
router.post('/notifications/read', relaxedLimit, validate(markNotificationsSchema), controller.markNotificationsRead);

// 1:1 Mentorship Chat (Student & Mentor participants after request ACCEPTED)
router.get('/requests/:requestId/messages', relaxedLimit, validate(getMentorshipMessagesSchema), controller.getMentorshipMessages);
router.post('/requests/:requestId/messages', relaxedLimit, validate(sendMentorshipMessageSchema), controller.sendMentorshipMessage);

module.exports = router;
