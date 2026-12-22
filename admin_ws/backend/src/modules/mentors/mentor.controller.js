const { getDB } = require('../../config/database');
const { sendMail } = require('../../config/mailer');
const env = require('../../config/env');
const { buildMentorApprovalEmail, buildMentorRejectionEmail } = require('./mentor.email');

function createMentorController({ getDb = getDB, sendEmail = sendMail, config = env } = {}) {
  async function listMentors(req, res, next) {
    try {
      const db = getDb();
      const status = String(req.query.status || 'ALL').toUpperCase();
      const params = [];
      let whereSql = '';

      if (['PENDING', 'APPROVED', 'REJECTED'].includes(status)) {
        params.push(status);
        whereSql = `WHERE mp."verificationStatus" = $1`;
      }

      const [listRes, summaryRes] = await Promise.all([
        db.query(
          `SELECT
            mp."id", mp."userId", mp."name", mp."phone", mp."location", mp."headline",
            mp."profession", mp."organization", mp."experienceYears",
            mp."education", mp."mentorshipTopics", mp."mentorshipBio", mp."sessionFormat",
            mp."targetAudience", mp."certifications", mp."skills", mp."languages",
            mp."linkedinUrl", mp."portfolioUrl", mp."maxMentees", mp."acceptingRequests",
            mp."verificationStatus", mp."verificationNote", mp."reviewedAt", mp."reviewedByAdmin",
            mp."createdAt",
            u."email", u."regNo", u."emailVerified",
            COALESCE(req_counts."pendingRequests", 0)::int AS "pendingRequestsCount",
            COALESCE(req_counts."activeMentees", 0)::int AS "activeMenteesCount"
          FROM "MentorProfile" mp
          JOIN "User" u ON u."id" = mp."userId"
          LEFT JOIN (
            SELECT
              "mentorUserId",
              COUNT(*) FILTER (WHERE "status" = 'PENDING')::int AS "pendingRequests",
              COUNT(*) FILTER (WHERE "status" = 'ACCEPTED')::int AS "activeMentees"
            FROM "MentorshipRequest"
            GROUP BY "mentorUserId"
          ) req_counts ON req_counts."mentorUserId" = mp."userId"
          ${whereSql}
          ORDER BY
            CASE WHEN mp."verificationStatus" = 'PENDING' THEN 0 WHEN mp."verificationStatus" = 'REJECTED' THEN 1 ELSE 2 END ASC,
            mp."createdAt" DESC`,
          params
        ),
        db.query(
          `SELECT
            COUNT(*)::int AS "totalMentors",
            COUNT(*) FILTER (WHERE "verificationStatus" = 'PENDING')::int AS "pendingCount",
            COUNT(*) FILTER (WHERE "verificationStatus" = 'APPROVED')::int AS "approvedCount",
            COUNT(*) FILTER (WHERE "verificationStatus" = 'REJECTED')::int AS "rejectedCount"
          FROM "MentorProfile"`
        )
      ]);

      return res.json({
        success: true,
        mentors: listRes.rows,
        summary: summaryRes.rows[0] || { totalMentors: 0, pendingCount: 0, approvedCount: 0, rejectedCount: 0 }
      });
    } catch (err) {
      return next(err);
    }
  }

  async function reviewMentorVerification(req, res, next) {
    try {
      const db = getDb();
      const { mentorId } = req.params;
      const { decision, reason } = req.body;
      const adminEmail = req.user?.email || 'admin';

      const currentRes = await db.query(
        `SELECT mp.*, u."email"
         FROM "MentorProfile" mp
         JOIN "User" u ON u."id" = mp."userId"
         WHERE mp."id" = $1 OR mp."userId" = $1
         LIMIT 1`,
        [mentorId]
      );

      if (currentRes.rowCount === 0) {
        return res.status(404).json({ success: false, error: 'Mentor profile not found.' });
      }
      const mentor = currentRes.rows[0];
      const nextStatus = decision === 'APPROVE' ? 'APPROVED' : 'REJECTED';

      const updRes = await db.query(
        `UPDATE "MentorProfile"
         SET "verificationStatus" = $1,
             "verificationNote" = $2,
             "reviewedAt" = NOW(),
             "reviewedByAdmin" = $3,
             "updatedAt" = NOW()
         WHERE "id" = $4
         RETURNING *`,
        [nextStatus, decision === 'APPROVE' ? null : reason, adminEmail, mentor.id]
      );
      const updated = updRes.rows[0];

      // Persist an in-app notification row for the mentor user (decoupled shared PostgreSQL table)
      await db.query(
        `INSERT INTO "Notification" ("userId", "type", "title", "body", "metadata")
         VALUES ($1, $2, $3, $4, $5::jsonb)`,
        [
          mentor.userId,
          decision === 'APPROVE' ? 'MENTOR_VERIFIED' : 'MENTOR_REJECTED',
          decision === 'APPROVE'
            ? 'Your Mentor profile has been verified!'
            : 'Your Mentor profile requires updates',
          decision === 'APPROVE'
            ? 'Your profile is now live in the Student Mentors directory.'
            : reason,
          JSON.stringify({ route: '/profile' })
        ]
      ).catch((notifErr) => {
        console.error('[admin mentors] Could not write notification row:', notifErr.message);
      });

      const mail = decision === 'APPROVE'
        ? buildMentorApprovalEmail({
            name: updated.name,
            profession: [updated.profession, updated.organization].filter(Boolean).join(' · '),
            candidatePortalUrl: config.CANDIDATE_PORTAL_URL
          })
        : buildMentorRejectionEmail({ name: updated.name, reason });

      Promise.resolve(sendEmail({ to: mentor.email, ...mail })).catch((err) => {
        console.error('[admin mentors] Verification email failed:', err.message);
      });

      return res.json({
        success: true,
        message: decision === 'APPROVE'
          ? `Approved ${updated.name} as a Verified Mentor.`
          : `Requested updates for ${updated.name}.`,
        mentor: { ...updated, email: mentor.email }
      });
    } catch (err) {
      return next(err);
    }
  }

  return {
    listMentors,
    reviewMentorVerification
  };
}

const defaultController = createMentorController();

module.exports = {
  ...defaultController,
  createMentorController
};
