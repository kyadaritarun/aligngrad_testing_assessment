// Read-only count of credited referrals each candidate made (Referrer -> Friends joined),
// shown in the admin_ws Candidates table. Runs directly against shared PostgreSQL.

const REFERRAL_COUNT_SQL = `
  SELECT "referrerUserId" AS "userId", count(*)::int AS "referrals"
  FROM "Referral"
  WHERE "status" = 'CREDITED'
  GROUP BY "referrerUserId"
`;

/**
 * Returns { [userId]: number } for every student with credited referrals.
 * Gracefully returns {} if the Referral table has not been migrated yet (42P01).
 */
async function loadReferralCountsByUser(db) {
  try {
    const { rows } = await db.query(REFERRAL_COUNT_SQL);
    const counts = {};
    for (const row of rows || []) {
      const n = Number(row.referrals);
      counts[row.userId] = Number.isFinite(n) && n >= 0 ? n : 0;
    }
    return counts;
  } catch (err) {
    if (err?.code === '42P01') return {};
    throw err;
  }
}

/** Attaches `referralCount` (integer >= 0) without mutating source student objects. */
function withReferralCounts(students, counts = {}) {
  return students.map((student) => {
    const n = Number(counts[student.id]);
    return {
      ...student,
      referralCount: Number.isFinite(n) && n >= 0 ? n : 0
    };
  });
}

module.exports = { REFERRAL_COUNT_SQL, loadReferralCountsByUser, withReferralCounts };
