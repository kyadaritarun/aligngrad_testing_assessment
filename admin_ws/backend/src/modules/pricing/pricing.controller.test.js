// Deleting a plan: only one nobody has bought or is paying for, never the free plan.
// A fake getDB() stands in for PostgreSQL; nothing here reaches a database.
process.env.NODE_ENV = 'test';
process.env.JWT_SECRET = 'test-secret';
process.env.DATABASE_URL = 'postgresql://test:test@127.0.0.1:1/none?schema=test';

const { test } = require('node:test');
const assert = require('node:assert/strict');
const database = require('../../config/database');
const { deletePackage, updatePackage } = require('./pricing.controller');
const { createPackageSchema } = require('./pricing.validator');

/** A fake db holding one plan and its order counts; records whether DELETE ran. */
function fakeDb({ pkg, paid = 0, pending = 0 }) {
  const db = { deleted: false };
  db.query = async (sql) => {
    if (sql.startsWith('SELECT "code"')) return { rows: pkg ? [pkg] : [] };
    if (sql.includes('FROM "PaymentTransaction"')) return { rows: [{ paid, pending }] };
    if (sql.startsWith('DELETE FROM "Package"')) { db.deleted = true; return { rows: [], rowCount: 1 }; }
    throw new Error(`unexpected query: ${sql}`);
  };
  return db;
}

const fakeRes = () => ({
  statusCode: 200,
  body: undefined,
  status(code) { this.statusCode = code; return this; },
  json(payload) { this.body = payload; return this; }
});

async function remove(state) {
  const db = fakeDb(state);
  database.getDB = () => db;
  const res = fakeRes();
  await deletePackage({ params: { code: 'STUDENT_3913A3' } }, res, (err) => { throw err; });
  return { res, deleted: db.deleted };
}

const plan = { code: 'STUDENT_3913A3', label: 'test plan', purchasable: true };

test('a plan nobody has bought is deleted', async () => {
  const { res, deleted } = await remove({ pkg: plan });
  assert.equal(res.statusCode, 200);
  assert.deepEqual(res.body, { success: true, code: 'STUDENT_3913A3' });
  assert.equal(deleted, true);
});

test('a bought plan stays, and the admin is told to take it off sale', async () => {
  const { res, deleted } = await remove({ pkg: plan, paid: 2 });
  assert.equal(res.statusCode, 409);
  assert.match(res.body.error, /bought 2 times/);
  assert.match(res.body.error, /On sale/);
  assert.equal(deleted, false);
});

test('a plan someone started paying for in the last day stays', async () => {
  const { res, deleted } = await remove({ pkg: plan, pending: 1 });
  assert.equal(res.statusCode, 409);
  assert.match(res.body.error, /last day/);
  assert.equal(deleted, false);
});

test('the free plan and a missing plan are refused', async () => {
  const free = await remove({ pkg: { code: 'RECRUITER_FREE', label: 'Free plan', purchasable: false } });
  assert.equal(free.res.statusCode, 400);
  assert.equal(free.deleted, false);
  const missing = await remove({ pkg: null });
  assert.equal(missing.res.statusCode, 404);
  assert.equal(missing.deleted, false);
});

test('student plans support jobApplyLimit/gigApplyLimit, while purchasable paid plans stay >= ₹1', async () => {
  const validStudent = createPackageSchema.body.safeParse({
    role: 'STUDENT',
    label: 'Pro Mini',
    amount: 29900,
    durationMonths: 3,
    jobApplyLimit: 25,
    gigApplyLimit: 10
  });
  assert.equal(validStudent.success, true);

  const zeroPaid = createPackageSchema.body.safeParse({
    role: 'STUDENT',
    label: 'Free Attempt',
    amount: 0
  });
  assert.equal(zeroPaid.success, false);

  const studentFree = { code: 'STUDENT_FREE', role: 'STUDENT', label: 'Free plan', amount: 0, purchasable: false };
  database.getDB = () => ({
    query: async (sql, params) => {
      if (sql.startsWith('UPDATE "Package"')) return { rows: [{ ...studentFree, jobApplyLimit: params[1], gigApplyLimit: params[2] }] };
      if (sql.startsWith('SELECT')) return { rows: [studentFree] };
      throw new Error(`unexpected query: ${sql}`);
    }
  });
  const res = fakeRes();
  await updatePackage({ params: { code: 'STUDENT_FREE' }, body: { jobApplyLimit: 5, gigApplyLimit: 3 } }, res, (err) => { throw err; });
  assert.equal(res.statusCode, 200);
  assert.equal(res.body.package.jobApplyLimit, 5);
  assert.equal(res.body.package.gigApplyLimit, 3);
});

test('student paid plans support optional walletLimitPaise while recruiter/free reject it', async () => {
  const validWithCap = createPackageSchema.body.safeParse({
    role: 'STUDENT',
    label: 'Starter Capped',
    amount: 29900,
    walletLimitPaise: 2000
  });
  assert.equal(validWithCap.success, true);

  const recruiterRes = fakeRes();
  const recruiterPkg = { code: 'RECRUITER_5_PACK', role: 'RECRUITER', label: 'Recruiter', purchasable: true };
  database.getDB = () => ({ query: async () => ({ rows: [recruiterPkg] }) });
  await updatePackage({ params: { code: 'RECRUITER_5_PACK' }, body: { walletLimitPaise: 2000 } }, recruiterRes, (err) => { throw err; });
  assert.equal(recruiterRes.statusCode, 400);

  const paidStudent = { code: 'STUDENT_C39EAD', role: 'STUDENT', label: 'Starter', amount: 29900, purchasable: true };
  database.getDB = () => ({
    query: async (sql, params) => {
      if (sql.startsWith('UPDATE "Package"')) return { rows: [{ ...paidStudent, walletLimitPaise: params[1] }] };
      if (sql.startsWith('SELECT')) return { rows: [paidStudent] };
      throw new Error(`unexpected query: ${sql}`);
    }
  });
  const okRes = fakeRes();
  await updatePackage({ params: { code: 'STUDENT_C39EAD' }, body: { walletLimitPaise: 2000 } }, okRes, (err) => { throw err; });
  assert.equal(okRes.statusCode, 200);
  assert.equal(okRes.body.package.walletLimitPaise, 2000);
});
