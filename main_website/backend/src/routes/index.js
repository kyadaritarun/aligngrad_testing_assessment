const express = require('express');
const router = express.Router();

// Domain module routers
const authRoutes = require('../modules/auth/auth.routes');
const studentRoutes = require('../modules/students/student.routes');
const recruiterRoutes = require('../modules/recruiters/recruiter.routes');
const uploadRoutes = require('../modules/uploads/upload.routes');
const gigRoutes = require('../modules/gigs/gig.routes');
const communityRoutes = require('../modules/community/community.routes');
const paymentRoutes = require('../modules/payments/payment.routes');
const coursesRoutes = require('../modules/courses/course.routes');
const supportRoutes = require('../modules/support/support.routes');
const jobConfirmRoutes = require('../modules/jobs/jobConfirm.routes');
const internalRoutes = require('../modules/internal/internal.routes');
const referralRoutes = require('../modules/referrals/referral.routes');
const affiliateRoutes = require('../modules/affiliates/affiliate.routes');
const attributionRoutes = require('../modules/attribution/visitorAttribution.routes');
const mentorRoutes = require('../modules/mentors/mentor.routes');

// Mount domain routes under identical URI namespaces
router.use('/auth', authRoutes);
router.use('/student', studentRoutes);
router.use('/recruiter', recruiterRoutes);
router.use('/upload', uploadRoutes);
router.use('/gigs', gigRoutes);
router.use('/community', communityRoutes);
router.use('/payments', paymentRoutes);
router.use('/courses', coursesRoutes);
router.use('/support', supportRoutes);
router.use('/jobs', jobConfirmRoutes); // public "Is this job still open?" links
router.use('/internal', internalRoutes); // server-to-server internal APIs (e.g. learnaligngrad)
router.use('/referrals', referralRoutes); // public referral link preview
router.use('/affiliates', affiliateRoutes); // affiliate program signup, dashboard & attribution
router.use('/attribution', attributionRoutes); // PostgreSQL + HttpOnly cookie tracking for ?aff= & ?ref=
router.use('/mentors', mentorRoutes); // mentor dashboard, directory, requests & notifications

module.exports = router;
