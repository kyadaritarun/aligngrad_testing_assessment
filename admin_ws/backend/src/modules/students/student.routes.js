const express = require('express');
const router = express.Router();
const studentController = require('./student.controller');
const bulkInviteController = require('./bulkInvite.controller');

router.get('/', studentController.getAllStudents);
router.post('/bulk-invite/check', bulkInviteController.checkExistingEmails);
router.post('/bulk-invite', bulkInviteController.bulkInviteStudents);

module.exports = router;
