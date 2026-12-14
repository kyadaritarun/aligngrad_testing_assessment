const { test } = require('node:test');
const assert = require('node:assert/strict');
const { REFERRAL_COUNT_SQL, loadReferralCountsByUser, withReferralCounts } = require('./referralCounts');

test('withReferralCounts attaches integer counts without mutating inputs', () => {
  const src = [{ id: 'u1', name: 'Tarun' }, { id: 'u2', name: 'Sohail' }];
  const out = withReferralCounts(src, { u1: '3', u9: 10 });
  assert.equal(out[0].referralCount, 3);
  assert.equal(out[1].referralCount, 0);
  assert.equal(src[0].referralCount, undefined);
});

test('loadReferralCountsByUser handles table rows and gracefully falls back on undefined table (42P01)', async () => {
  const populated = await loadReferralCountsByUser({
    query: async (sql) => {
      assert.match(sql, /FROM "Referral"/);
      assert.match(sql, /'CREDITED'/);
      return { rows: [{ userId: 'u1', referrals: '4' }, { userId: 'u2', referrals: 1 }] };
    }
  });
  assert.deepEqual(populated, { u1: 4, u2: 1 });

  const unmigrated = await loadReferralCountsByUser({
    query: async () => {
      const err = new Error('relation "Referral" does not exist');
      err.code = '42P01';
      throw err;
    }
  });
  assert.deepEqual(unmigrated, {});

  await assert.rejects(
    () => loadReferralCountsByUser({ query: async () => { throw new Error('connection lost'); } }),
    /connection lost/
  );
});

test('REFERRAL_COUNT_SQL is read-only', () => {
  assert.match(REFERRAL_COUNT_SQL.trim(), /^SELECT\b/i);
  assert.doesNotMatch(REFERRAL_COUNT_SQL, /\b(INSERT|UPDATE|DELETE|DROP|ALTER|TRUNCATE|CREATE)\b/i);
});
