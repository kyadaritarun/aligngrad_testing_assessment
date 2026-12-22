const express = require('express');
const router = express.Router();
const { relaxedLimit } = require('../../middleware/rateLimiter');
const controller = require('./visitorAttribution.controller');

router.post('/track', relaxedLimit, controller.trackAttribution);
router.get('/current', relaxedLimit, controller.getCurrentAttribution);
router.delete('/current', relaxedLimit, controller.clearAttribution);

module.exports = router;
