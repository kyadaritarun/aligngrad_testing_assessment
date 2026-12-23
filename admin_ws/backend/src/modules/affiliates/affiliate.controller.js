const crypto = require('crypto');
const { getDB } = require('../../config/database');
const { getPresignedGetUrl } = require('../../config/s3');
const { sendMail } = require('../../config/mailer');
const env = require('../../config/env');
const {
  buildApprovalEmail,
  buildRejectionEmail,
  buildWithdrawalPaidEmail,
  buildWithdrawalRejectedEmail
} = require('./affiliate.email');

function maskAccountNumber(num) {
  const s = String(num || '');
  if (s.length <= 4) return s ? `XXXX-${s}` : '—';
  return `XXXX-${s.slice(-4)}`;
}

function generateCandidateCode(name) {
  const prefix = String(name || 'PARTNER')
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, '')
    .slice(0, 6) || 'ALIGN';
  const suffix = crypto.randomBytes(2).toString('hex').toUpperCase();
  return `${prefix}${suffix}`;
}

function createAffiliateController({
  getDb = getDB,
  presignUrl = getPresignedGetUrl,
  sendEmail = sendMail,
  config = env
} = {}) {
  async function generateUniqueAffiliateCode(db, name) {
    for (let attempt = 0; attempt < 8; attempt += 1) {
      const code = generateCandidateCode(name);
      const existing = await db.query(
        'SELECT "id" FROM "Affiliate" WHERE "affiliateCode" = $1 LIMIT 1',
        [code]
      );
      if (existing.rowCount === 0) return code;
    }
    return `AG${crypto.randomBytes(4).toString('hex').toUpperCase()}`;
  }

  async function listAffiliates(req, res, next) {
    try {
      const db = getDb();
      const statusFilter = String(req.query.status || 'ALL').toUpperCase();
      const search = String(req.query.search || '').trim();

      const params = [];
      const where = [];

      if (['PENDING', 'APPROVED', 'REJECTED'].includes(statusFilter)) {
        params.push(statusFilter);
        where.push(`a."status" = $${params.length}`);
      }
      if (search) {
        params.push(`%${search}%`);
        where.push(
          `(a."name" ILIKE $${params.length} OR a."email" ILIKE $${params.length} OR COALESCE(a."affiliateCode", '') ILIKE $${params.length})`
        );
      }

      const whereSql = where.length ? `WHERE ${where.join(' AND ')}` : '';
      const listSql = `
        SELECT
          a."id", a."name", a."email", a."phone", a."affiliateCode", a."status",
          a."rejectionReason", a."reviewedAt", a."reviewedByAdmin",
          a."bankAccountHolder", a."bankAccountNumber", a."bankIfsc", a."bankName", a."upiId",
          a."panNumber", a."aadhaarLast4", a."otherDocs",
          a."availableBalancePaise", a."pendingWithdrawalPaise", a."totalEarnedPaise", a."totalWithdrawnPaise",
          a."createdAt",
          COALESCE(att."signupsCount", 0)::int AS "signupsCount",
          COALESCE(com."commissionsCount", 0)::int AS "commissionsCount"
        FROM "Affiliate" a
        LEFT JOIN (
          SELECT "affiliateId", COUNT(*)::int AS "signupsCount"
          FROM "AffiliateAttribution"
          GROUP BY "affiliateId"
        ) att ON att."affiliateId" = a."id"
        LEFT JOIN (
          SELECT "affiliateId", COUNT(*)::int AS "commissionsCount"
          FROM "AffiliateCommission"
          GROUP BY "affiliateId"
        ) com ON com."affiliateId" = a."id"
        ${whereSql}
        ORDER BY
          CASE WHEN a."status" = 'PENDING' THEN 0 WHEN a."status" = 'APPROVED' THEN 1 ELSE 2 END ASC,
          a."createdAt" DESC
      `;

      const summarySql = `
        SELECT
          COUNT(*)::int AS "totalAffiliates",
          COUNT(*) FILTER (WHERE "status" = 'PENDING')::int AS "pendingCount",
          COUNT(*) FILTER (WHERE "status" = 'APPROVED')::int AS "approvedCount",
          COUNT(*) FILTER (WHERE "status" = 'REJECTED')::int AS "rejectedCount",
          COALESCE(SUM("totalEarnedPaise"), 0)::bigint AS "totalEarnedPaise",
          COALESCE(SUM("availableBalancePaise"), 0)::bigint AS "totalAvailablePaise",
          COALESCE(SUM("totalWithdrawnPaise"), 0)::bigint AS "totalWithdrawnPaise"
        FROM "Affiliate"
      `;

      const pendingWithdrawalsSql = `
        SELECT
          COUNT(*) FILTER (WHERE "status" = 'PENDING')::int AS "pendingWithdrawalsCount",
          COALESCE(SUM("amountPaise") FILTER (WHERE "status" = 'PENDING'), 0)::bigint AS "pendingWithdrawalsPaise"
        FROM "AffiliateWithdrawal"
      `;

      const [rowsRes, sumRes, wSumRes] = await Promise.all([
        db.query(listSql, params),
        db.query(summarySql),
        db.query(pendingWithdrawalsSql)
      ]);

      const affiliates = rowsRes.rows.map((r) => ({
        ...r,
        bankAccountMasked: maskAccountNumber(r.bankAccountNumber),
        otherDocsCount: Array.isArray(r.otherDocs) ? r.otherDocs.length : 0
      }));

      const summaryRow = sumRes.rows[0] || {};
      const wSummaryRow = wSumRes.rows[0] || {};

      return res.json({
        success: true,
        affiliates,
        summary: {
          totalAffiliates: Number(summaryRow.totalAffiliates || 0),
          pendingCount: Number(summaryRow.pendingCount || 0),
          approvedCount: Number(summaryRow.approvedCount || 0),
          rejectedCount: Number(summaryRow.rejectedCount || 0),
          totalEarnedPaise: Number(summaryRow.totalEarnedPaise || 0),
          totalAvailablePaise: Number(summaryRow.totalAvailablePaise || 0),
          totalWithdrawnPaise: Number(summaryRow.totalWithdrawnPaise || 0),
          pendingWithdrawalsCount: Number(wSummaryRow.pendingWithdrawalsCount || 0),
          pendingWithdrawalsPaise: Number(wSummaryRow.pendingWithdrawalsPaise || 0)
        }
      });
    } catch (err) {
      return next(err);
    }
  }

  async function getAffiliateDetails(req, res, next) {
    try {
      const db = getDb();
      const { id } = req.params;

      const affRes = await db.query(
        `SELECT
          "id", "name", "email", "phone", "address", "affiliateCode", "status",
          "rejectionReason", "reviewedAt", "reviewedByAdmin",
          "bankAccountHolder", "bankAccountNumber", "bankIfsc", "bankName", "upiId",
          "panNumber", "panDocKey", "aadhaarLast4", "aadhaarDocKey", "otherDocs",
          "availableBalancePaise", "pendingWithdrawalPaise", "totalEarnedPaise", "totalWithdrawnPaise",
          "createdAt", "updatedAt"
        FROM "Affiliate" WHERE "id" = $1`,
        [id]
      );

      if (affRes.rowCount === 0) {
        return res.status(404).json({ success: false, error: 'Affiliate application not found.' });
      }

      const affiliate = affRes.rows[0];
      const otherDocsList = Array.isArray(affiliate.otherDocs) ? affiliate.otherDocs : [];

      const [panDocUrl, aadhaarDocUrl, otherDocsWithUrls, attRes, comRes, witRes] = await Promise.all([
        presignUrl(affiliate.panDocKey, 600).catch(() => ''),
        presignUrl(affiliate.aadhaarDocKey, 600).catch(() => ''),
        Promise.all(
          otherDocsList.map(async (doc) => ({
            label: doc.label || doc.originalName || 'Supporting Document',
            originalName: doc.originalName || doc.label || 'document',
            mimeType: doc.mimeType || '',
            url: await presignUrl(doc.key, 600).catch(() => '')
          }))
        ),
        db.query(
          `SELECT att."id", att."referredRole", att."createdAt", u."email", u."regNo",
                  COALESCE(p."name", c."name", u."email") AS "name",
                  COALESCE(com."ordersCount", 0)::int AS "ordersCount",
                  COALESCE(com."totalSpendPaise", 0)::bigint AS "totalSpendPaise",
                  COALESCE(com."totalCommissionPaise", 0)::bigint AS "totalCommissionPaise"
           FROM "AffiliateAttribution" att
           LEFT JOIN "User" u ON u."id" = att."referredUserId"
           LEFT JOIN "Profile" p ON p."userId" = u."id"
           LEFT JOIN "Company" c ON c."userId" = u."id"
           LEFT JOIN (
             SELECT "attributionId",
                    COUNT(*)::int AS "ordersCount",
                    COALESCE(SUM("planAmountPaise"), 0)::bigint AS "totalSpendPaise",
                    COALESCE(SUM("commissionPaise"), 0)::bigint AS "totalCommissionPaise"
             FROM "AffiliateCommission"
             GROUP BY "attributionId"
           ) com ON com."attributionId" = att."id"
           WHERE att."affiliateId" = $1
           ORDER BY att."createdAt" DESC
           LIMIT 100`,
          [id]
        ),
        db.query(
          `SELECT "id", "planType", "planAmountPaise", "commissionPercent", "commissionPaise", "createdAt"
           FROM "AffiliateCommission"
           WHERE "affiliateId" = $1
           ORDER BY "createdAt" DESC
           LIMIT 50`,
          [id]
        ),
        db.query(
          `SELECT "id", "amountPaise", "status", "utrReference", "adminNote", "requestedAt", "processedAt"
           FROM "AffiliateWithdrawal"
           WHERE "affiliateId" = $1
           ORDER BY "requestedAt" DESC
           LIMIT 50`,
          [id]
        )
      ]);

      return res.json({
        success: true,
        affiliate: {
          ...affiliate,
          bankAccountMasked: maskAccountNumber(affiliate.bankAccountNumber)
        },
        kycUrls: {
          panDocUrl,
          aadhaarDocUrl,
          otherDocs: otherDocsWithUrls
        },
        referrals: attRes.rows,
        commissions: comRes.rows,
        withdrawals: witRes.rows
      });
    } catch (err) {
      return next(err);
    }
  }

  async function reviewAffiliate(req, res, next) {
    try {
      const db = getDb();
      const { id } = req.params;
      const { action, rejectionReason } = req.body;
      const adminEmail = req.user?.email || 'admin';

      const currentRes = await db.query('SELECT * FROM "Affiliate" WHERE "id" = $1', [id]);
      if (currentRes.rowCount === 0) {
        return res.status(404).json({ success: false, error: 'Affiliate application not found.' });
      }
      const affiliate = currentRes.rows[0];

      if (action === 'APPROVE') {
        const affiliateCode = affiliate.affiliateCode || await generateUniqueAffiliateCode(db, affiliate.name);
        const updRes = await db.query(
          `UPDATE "Affiliate"
           SET "status" = 'APPROVED',
               "affiliateCode" = $1,
               "rejectionReason" = NULL,
               "reviewedAt" = NOW(),
               "reviewedByAdmin" = $2,
               "updatedAt" = NOW()
           WHERE "id" = $3
           RETURNING *`,
          [affiliateCode, adminEmail, id]
        );
        const updated = updRes.rows[0];

        const mail = buildApprovalEmail({
          name: updated.name,
          affiliateCode: updated.affiliateCode,
          candidatePortalUrl: config.CANDIDATE_PORTAL_URL
        });
        Promise.resolve(sendEmail({ to: updated.email, ...mail })).catch((err) => {
          console.error('[affiliates] Approval email failed:', err.message);
        });

        return res.json({
          success: true,
          message: `Approved ${updated.name} (Code: ${updated.affiliateCode}).`,
          affiliate: updated
        });
      }

      const updRes = await db.query(
        `UPDATE "Affiliate"
         SET "status" = 'REJECTED',
             "rejectionReason" = $1,
             "reviewedAt" = NOW(),
             "reviewedByAdmin" = $2,
             "updatedAt" = NOW()
         WHERE "id" = $3
         RETURNING *`,
        [rejectionReason, adminEmail, id]
      );
      const updated = updRes.rows[0];

      const mail = buildRejectionEmail({ name: updated.name, reason: rejectionReason });
      Promise.resolve(sendEmail({ to: updated.email, ...mail })).catch((err) => {
        console.error('[affiliates] Rejection email failed:', err.message);
      });

      return res.json({
        success: true,
        message: `Rejected application for ${updated.name}.`,
        affiliate: updated
      });
    } catch (err) {
      return next(err);
    }
  }

  async function listWithdrawals(req, res, next) {
    try {
      const db = getDb();
      const statusFilter = String(req.query.status || 'ALL').toUpperCase();
      const params = [];
      let whereSql = '';

      if (['PENDING', 'PAID', 'REJECTED'].includes(statusFilter)) {
        params.push(statusFilter);
        whereSql = `WHERE w."status" = $1`;
      }

      const result = await db.query(
        `SELECT
          w."id", w."affiliateId", w."amountPaise", w."status", w."bankSnapshot",
          w."utrReference", w."adminNote", w."requestedAt", w."processedAt",
          a."name" AS "affiliateName", a."email" AS "affiliateEmail",
          a."phone" AS "affiliatePhone", a."affiliateCode"
        FROM "AffiliateWithdrawal" w
        JOIN "Affiliate" a ON a."id" = w."affiliateId"
        ${whereSql}
        ORDER BY
          CASE WHEN w."status" = 'PENDING' THEN 0 WHEN w."status" = 'PAID' THEN 1 ELSE 2 END ASC,
          w."requestedAt" DESC`,
        params
      );

      return res.json({
        success: true,
        withdrawals: result.rows
      });
    } catch (err) {
      return next(err);
    }
  }

  async function reviewWithdrawal(req, res, next) {
    const db = getDb();
    const { id } = req.params;
    const { action, utrReference, adminNote } = req.body;

    const client = await db.connect();
    let committedWithdrawal = null;
    let affiliate = null;

    try {
      await client.query('BEGIN');

      const wRes = await client.query(
        'SELECT * FROM "AffiliateWithdrawal" WHERE "id" = $1 FOR UPDATE',
        [id]
      );
      if (wRes.rowCount === 0) {
        await client.query('ROLLBACK');
        return res.status(404).json({ success: false, error: 'Withdrawal request not found.' });
      }
      const withdrawal = wRes.rows[0];

      if (withdrawal.status !== 'PENDING') {
        await client.query('ROLLBACK');
        return res.status(409).json({
          success: false,
          error: `Withdrawal request has already been marked ${withdrawal.status}.`
        });
      }

      const aRes = await client.query(
        'SELECT * FROM "Affiliate" WHERE "id" = $1 FOR UPDATE',
        [withdrawal.affiliateId]
      );
      affiliate = aRes.rows[0];
      if (!affiliate) {
        await client.query('ROLLBACK');
        return res.status(404).json({ success: false, error: 'Associated affiliate not found.' });
      }

      if (action === 'PAY') {
        const updW = await client.query(
          `UPDATE "AffiliateWithdrawal"
           SET "status" = 'PAID',
               "utrReference" = $1,
               "adminNote" = $2,
               "processedAt" = NOW()
           WHERE "id" = $3
           RETURNING *`,
          [utrReference, adminNote || null, id]
        );
        await client.query(
          `UPDATE "Affiliate"
           SET "pendingWithdrawalPaise" = GREATEST(0, "pendingWithdrawalPaise" - $1),
               "totalWithdrawnPaise" = "totalWithdrawnPaise" + $1,
               "updatedAt" = NOW()
           WHERE "id" = $2`,
          [withdrawal.amountPaise, affiliate.id]
        );
        committedWithdrawal = updW.rows[0];
      } else {
        const updW = await client.query(
          `UPDATE "AffiliateWithdrawal"
           SET "status" = 'REJECTED',
               "adminNote" = $1,
               "processedAt" = NOW()
           WHERE "id" = $2
           RETURNING *`,
          [adminNote, id]
        );
        await client.query(
          `UPDATE "Affiliate"
           SET "pendingWithdrawalPaise" = GREATEST(0, "pendingWithdrawalPaise" - $1),
               "availableBalancePaise" = "availableBalancePaise" + $1,
               "updatedAt" = NOW()
           WHERE "id" = $2`,
          [withdrawal.amountPaise, affiliate.id]
        );
        committedWithdrawal = updW.rows[0];
      }

      await client.query('COMMIT');
    } catch (err) {
      await client.query('ROLLBACK').catch(() => {});
      return next(err);
    } finally {
      client.release();
    }

    if (committedWithdrawal && affiliate) {
      const mail = action === 'PAY'
        ? buildWithdrawalPaidEmail({
            name: affiliate.name,
            amountPaise: committedWithdrawal.amountPaise,
            utrReference,
            adminNote
          })
        : buildWithdrawalRejectedEmail({
            name: affiliate.name,
            amountPaise: committedWithdrawal.amountPaise,
            adminNote
          });
      Promise.resolve(sendEmail({ to: affiliate.email, ...mail })).catch((err) => {
        console.error('[affiliates] Withdrawal email failed:', err.message);
      });
    }

    return res.json({
      success: true,
      message: action === 'PAY'
        ? `Marked payout of ₹${(committedWithdrawal.amountPaise / 100).toFixed(0)} Paid (UTR: ${utrReference}).`
        : 'Withdrawal rejected and amount refunded to affiliate balance.',
      withdrawal: committedWithdrawal
    });
  }

  async function listAffiliateSignups(req, res, next) {
    try {
      const db = getDb();
      const roleFilter = String(req.query.role || 'ALL').toUpperCase();
      const search = String(req.query.search || '').trim();

      const params = [];
      const where = [];
      if (['STUDENT', 'RECRUITER'].includes(roleFilter)) {
        params.push(roleFilter);
        where.push(`att."referredRole" = $${params.length}`);
      }
      if (search) {
        params.push(`%${search}%`);
        where.push(
          `(COALESCE(p."name", c."name", u."email") ILIKE $${params.length} OR COALESCE(u."email", '') ILIKE $${params.length} OR COALESCE(u."regNo", '') ILIKE $${params.length} OR a."name" ILIKE $${params.length} OR COALESCE(a."affiliateCode", '') ILIKE $${params.length})`
        );
      }

      const whereSql = where.length ? `WHERE ${where.join(' AND ')}` : '';
      const signupsSql = `
        SELECT
          att."id",
          att."affiliateId",
          att."referredUserId",
          att."referredRole",
          att."createdAt",
          u."email" AS "referredEmail",
          u."regNo" AS "referredRegNo",
          u."plan" AS "referredPlan",
          COALESCE(p."name", c."name", u."email") AS "referredName",
          a."name" AS "affiliateName",
          a."email" AS "affiliateEmail",
          a."affiliateCode",
          COALESCE(com."ordersCount", 0)::int AS "ordersCount",
          COALESCE(com."totalSpendPaise", 0)::bigint AS "totalSpendPaise",
          COALESCE(com."totalCommissionPaise", 0)::bigint AS "totalCommissionPaise"
        FROM "AffiliateAttribution" att
        JOIN "Affiliate" a ON a."id" = att."affiliateId"
        LEFT JOIN "User" u ON u."id" = att."referredUserId"
        LEFT JOIN "Profile" p ON p."userId" = u."id"
        LEFT JOIN "Company" c ON c."userId" = u."id"
        LEFT JOIN (
          SELECT
            "attributionId",
            COUNT(*)::int AS "ordersCount",
            COALESCE(SUM("planAmountPaise"), 0)::bigint AS "totalSpendPaise",
            COALESCE(SUM("commissionPaise"), 0)::bigint AS "totalCommissionPaise"
          FROM "AffiliateCommission"
          GROUP BY "attributionId"
        ) com ON com."attributionId" = att."id"
        ${whereSql}
        ORDER BY att."createdAt" DESC
        LIMIT 500
      `;

      const summarySql = `
        SELECT
          COUNT(*)::int AS "totalSignups",
          COUNT(*) FILTER (WHERE "referredRole" = 'STUDENT')::int AS "studentSignups",
          COUNT(*) FILTER (WHERE "referredRole" = 'RECRUITER')::int AS "recruiterSignups",
          COALESCE((SELECT SUM("planAmountPaise") FROM "AffiliateCommission"), 0)::bigint AS "totalSpendPaise",
          COALESCE((SELECT SUM("commissionPaise") FROM "AffiliateCommission"), 0)::bigint AS "totalCommissionPaise"
        FROM "AffiliateAttribution"
      `;

      const [rowsRes, sumRes] = await Promise.all([
        db.query(signupsSql, params),
        db.query(summarySql)
      ]);

      const sumRow = sumRes.rows[0] || {};
      const signups = rowsRes.rows.map((r) => ({
        ...r,
        ordersCount: Number(r.ordersCount || 0),
        totalSpendPaise: Number(r.totalSpendPaise || 0),
        totalCommissionPaise: Number(r.totalCommissionPaise || 0)
      }));

      return res.json({
        success: true,
        signups,
        summary: {
          totalSignups: Number(sumRow.totalSignups || 0),
          studentSignups: Number(sumRow.studentSignups || 0),
          recruiterSignups: Number(sumRow.recruiterSignups || 0),
          totalSpendPaise: Number(sumRow.totalSpendPaise || 0),
          totalCommissionPaise: Number(sumRow.totalCommissionPaise || 0)
        }
      });
    } catch (err) {
      return next(err);
    }
  }

  return {
    listAffiliates,
    getAffiliateDetails,
    reviewAffiliate,
    listWithdrawals,
    reviewWithdrawal,
    listAffiliateSignups
  };
}

const defaultController = createAffiliateController();

module.exports = {
  ...defaultController,
  createAffiliateController
};
