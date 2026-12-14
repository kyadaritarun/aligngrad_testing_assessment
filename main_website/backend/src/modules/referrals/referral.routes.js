const express = require('express');
const router = express.Router();
const { relaxedLimit } = require('../../middleware/rateLimiter');
const referralController = require('./referral.controller');

router.get('/preview/:code', relaxedLimit, referralController.previewReferralCode);

module.exports = router;
