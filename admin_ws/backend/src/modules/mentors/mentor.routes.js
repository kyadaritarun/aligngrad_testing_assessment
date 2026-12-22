const express = require('express');
const validate = require('../../middleware/validate');
const controller = require('./mentor.controller');
const { reviewMentorSchema } = require('./mentor.validator');

const router = express.Router();

router.get('/', controller.listMentors);
router.patch('/:mentorId/verification', validate(reviewMentorSchema), controller.reviewMentorVerification);

module.exports = router;
