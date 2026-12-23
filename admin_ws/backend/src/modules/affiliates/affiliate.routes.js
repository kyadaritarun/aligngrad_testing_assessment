const express = require('express');
const validate = require('../../middleware/validate');
const controller = require('./affiliate.controller');
const { reviewAffiliateSchema, reviewWithdrawalSchema } = require('./affiliate.validator');

const router = express.Router();

router.get('/', controller.listAffiliates);
router.get('/signups', controller.listAffiliateSignups);
router.get('/withdrawals', controller.listWithdrawals);
router.get('/:id', controller.getAffiliateDetails);
router.patch('/:id/review', validate(reviewAffiliateSchema), controller.reviewAffiliate);
router.patch('/withdrawals/:id/review', validate(reviewWithdrawalSchema), controller.reviewWithdrawal);

module.exports = router;
