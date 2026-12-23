const test = require('node:test');
const assert = require('node:assert/strict');
const { createAffiliateController } = require('./affiliate.controller');
const { reviewAffiliateSchema, reviewWithdrawalSchema } = require('./affiliate.validator');
const { buildApprovalEmail, buildRejectionEmail, buildWithdrawalPaidEmail } = require('./affiliate.email');

function createRes() {
  const res = {
    statusCode: 200,
    body: null,
    status(code) {
      this.statusCode = code;
      return this;
    },
    json(data) {
      this.body = data;
      return this;
    }
  };
  return res;
}

test('affiliate validators enforce rejectionReason and utrReference rules', () => {
  assert.throws(() =>
    reviewAffiliateSchema.body.parse({ action: 'REJECT', rejectionReason: '' })
  );
  assert.doesNotThrow(() =>
    reviewAffiliateSchema.body.parse({ action: 'REJECT', rejectionReason: 'Blurry PAN photo' })
  );
  assert.throws(() =>
    reviewWithdrawalSchema.body.parse({ action: 'PAY', utrReference: '' })
  );
  assert.doesNotThrow(() =>
    reviewWithdrawalSchema.body.parse({ action: 'PAY', utrReference: 'HDFCR5202612219999' })
  );
});

test('reviewAffiliate APPROVE generates affiliateCode and sends HTML-escaped approval email', async () => {
  const queries = [];
  const emails = [];
  const fakeDb = {
    async query(sql, params) {
      queries.push({ sql, params });
      if (sql.includes('SELECT * FROM "Affiliate"')) {
        return {
          rowCount: 1,
          rows: [{ id: 'aff_1', name: 'Tarun <Partner>', email: 'tarun@example.com', affiliateCode: null, status: 'PENDING' }]
        };
      }
      if (sql.includes('WHERE "affiliateCode" = $1')) {
        return { rowCount: 0, rows: [] };
      }
      if (sql.includes('UPDATE "Affiliate"')) {
        return {
          rowCount: 1,
          rows: [{
            id: 'aff_1',
            name: 'Tarun <Partner>',
            email: 'tarun@example.com',
            affiliateCode: params[0],
            status: 'APPROVED'
          }]
        };
      }
      return { rowCount: 0, rows: [] };
    }
  };

  const controller = createAffiliateController({
    getDb: () => fakeDb,
    sendEmail: async (msg) => emails.push(msg),
    config: { CANDIDATE_PORTAL_URL: 'https://aligngrad.example.com/candidate/login' }
  });

  const req = { params: { id: 'aff_1' }, body: { action: 'APPROVE' }, user: { email: 'admin@aligngrad.com' } };
  const res = createRes();
  await controller.reviewAffiliate(req, res, (e) => { throw e; });

  assert.equal(res.statusCode, 200);
  assert.equal(res.body.affiliate.status, 'APPROVED');
  assert.ok(res.body.affiliate.affiliateCode.startsWith('TARUNP'));
  assert.equal(emails.length, 1);
  assert.match(emails[0].html, /Tarun &lt;Partner&gt;/);
  assert.doesNotMatch(emails[0].html, /<Partner>/);
});

test('reviewWithdrawal PAY marks paid with UTR and updates affiliate totals atomically', async () => {
  const executedSql = [];
  const emails = [];
  let inTx = false;

  const client = {
    async query(sql, params) {
      if (sql === 'BEGIN') { inTx = true; return {}; }
      if (sql === 'COMMIT') { inTx = false; return {}; }
      if (sql === 'ROLLBACK') { inTx = false; return {}; }
      assert.equal(inTx, true);
      executedSql.push({ sql, params });
      if (sql.includes('FROM "AffiliateWithdrawal" WHERE "id" = $1 FOR UPDATE')) {
        return { rowCount: 1, rows: [{ id: 'w_1', affiliateId: 'aff_1', amountPaise: 50000, status: 'PENDING' }] };
      }
      if (sql.includes('FROM "Affiliate" WHERE "id" = $1 FOR UPDATE')) {
        return { rowCount: 1, rows: [{ id: 'aff_1', name: 'Asha', email: 'asha@example.com' }] };
      }
      if (sql.includes('UPDATE "AffiliateWithdrawal"')) {
        return { rowCount: 1, rows: [{ id: 'w_1', amountPaise: 50000, status: 'PAID', utrReference: params[0] }] };
      }
      return { rowCount: 1, rows: [] };
    },
    release() {}
  };

  const controller = createAffiliateController({
    getDb: () => ({ connect: async () => client }),
    sendEmail: async (msg) => emails.push(msg),
    config: {}
  });

  const req = { params: { id: 'w_1' }, body: { action: 'PAY', utrReference: 'UTR123456', adminNote: 'NEFT sent' } };
  const res = createRes();
  await controller.reviewWithdrawal(req, res, (e) => { throw e; });

  assert.equal(res.statusCode, 200);
  assert.equal(res.body.withdrawal.status, 'PAID');
  const affUpdate = executedSql.find((q) => q.sql.includes('UPDATE "Affiliate"'));
  assert.match(affUpdate.sql, /"totalWithdrawnPaise" = "totalWithdrawnPaise" \+ \$1/);
  assert.equal(emails.length, 1);
  assert.match(emails[0].subject, /₹500/);
});

test('reviewWithdrawal REJECT refunds availableBalancePaise and returns 409 if not PENDING', async () => {
  const executedSql = [];
  const clientReject = {
    async query(sql, params) {
      executedSql.push({ sql, params });
      if (sql.includes('FROM "AffiliateWithdrawal" WHERE "id" = $1 FOR UPDATE')) {
        return { rowCount: 1, rows: [{ id: 'w_2', affiliateId: 'aff_1', amountPaise: 60000, status: 'PENDING' }] };
      }
      if (sql.includes('FROM "Affiliate" WHERE "id" = $1 FOR UPDATE')) {
        return { rowCount: 1, rows: [{ id: 'aff_1', name: 'Asha', email: 'asha@example.com' }] };
      }
      if (sql.includes('UPDATE "AffiliateWithdrawal"')) {
        return { rowCount: 1, rows: [{ id: 'w_2', amountPaise: 60000, status: 'REJECTED', adminNote: params[0] }] };
      }
      return { rowCount: 1, rows: [] };
    },
    release() {}
  };

  const controller = createAffiliateController({
    getDb: () => ({ connect: async () => clientReject }),
    sendEmail: async () => {},
    config: {}
  });

  const resReject = createRes();
  await controller.reviewWithdrawal(
    { params: { id: 'w_2' }, body: { action: 'REJECT', adminNote: 'IFSC mismatch' } },
    resReject,
    (e) => { throw e; }
  );
  assert.equal(resReject.statusCode, 200);
  const refundSql = executedSql.find((q) => q.sql.includes('UPDATE "Affiliate"'));
  assert.match(refundSql.sql, /"availableBalancePaise" = "availableBalancePaise" \+ \$1/);

  // 409 guard when already PAID
  const clientDone = {
    async query(sql) {
      if (sql.includes('FROM "AffiliateWithdrawal" WHERE "id" = $1 FOR UPDATE')) {
        return { rowCount: 1, rows: [{ id: 'w_2', affiliateId: 'aff_1', amountPaise: 60000, status: 'PAID' }] };
      }
      return { rowCount: 1, rows: [] };
    },
    release() {}
  };
  const controllerDone = createAffiliateController({ getDb: () => ({ connect: async () => clientDone }) });
  const resDone = createRes();
  await controllerDone.reviewWithdrawal(
    { params: { id: 'w_2' }, body: { action: 'REJECT', adminNote: 'Retry' } },
    resDone,
    (e) => { throw e; }
  );
  assert.equal(resDone.statusCode, 409);
});

test('getAffiliateDetails generates presigned URLs for PAN, Aadhaar, and otherDocs without querying u.name', async () => {
  const presignedKeys = [];
  const seenSql = [];
  const fakeDb = {
    async query(sql) {
      seenSql.push(sql);
      if (sql.includes('FROM "Affiliate" WHERE "id" = $1')) {
        return {
          rowCount: 1,
          rows: [{
            id: 'aff_1',
            name: 'Riya',
            email: 'riya@example.com',
            bankAccountNumber: '123456789012',
            panDocKey: 'kyc-affiliates/aff_1/pan.pdf',
            aadhaarDocKey: 'kyc-affiliates/aff_1/aadhaar.jpg',
            otherDocs: [{ label: 'Cheque', key: 'kyc-affiliates/aff_1/cheque.png' }]
          }]
        };
      }
      return { rowCount: 0, rows: [] };
    }
  };

  const controller = createAffiliateController({
    getDb: () => fakeDb,
    presignUrl: async (key) => {
      presignedKeys.push(key);
      return `https://signed.example.com/${key}`;
    }
  });

  const res = createRes();
  await controller.getAffiliateDetails({ params: { id: 'aff_1' } }, res, (e) => { throw e; });

  assert.equal(res.statusCode, 200);
  const attSql = seenSql.find((s) => s.includes('FROM "AffiliateAttribution"'));
  assert.ok(attSql);
  assert.doesNotMatch(attSql, /u\."name"/);
  assert.match(attSql, /COALESCE\(p\."name", c\."name", u\."email"\)/);
  assert.deepEqual(presignedKeys, [
    'kyc-affiliates/aff_1/pan.pdf',
    'kyc-affiliates/aff_1/aadhaar.jpg',
    'kyc-affiliates/aff_1/cheque.png'
  ]);
  assert.equal(res.body.kycUrls.panDocUrl, 'https://signed.example.com/kyc-affiliates/aff_1/pan.pdf');
  assert.equal(res.body.kycUrls.otherDocs[0].url, 'https://signed.example.com/kyc-affiliates/aff_1/cheque.png');
  assert.equal(res.body.affiliate.bankAccountMasked, 'XXXX-9012');
});

test('listAffiliateSignups returns referred students and recruiters with role filter, partner attribution, and commission totals', async () => {
  const seenQueries = [];
  const fakeDb = {
    async query(sql, params) {
      seenQueries.push({ sql, params });
      if (sql.includes('FROM "AffiliateAttribution" att')) {
        return {
          rowCount: 2,
          rows: [
            {
              id: 'att_1',
              affiliateId: 'aff_1',
              referredUserId: 'u_stu',
              referredRole: 'STUDENT',
              referredName: 'Rohan Kulkarni',
              referredEmail: 'rohan@example.com',
              referredRegNo: 'CAN010',
              affiliateName: 'Vikram Partner',
              affiliateEmail: 'vikram@example.com',
              affiliateCode: 'VIKR1A2B',
              ordersCount: 1,
              totalSpendPaise: 129900,
              totalCommissionPaise: 12990,
              createdAt: '2026-12-22T10:00:00Z'
            },
            {
              id: 'att_2',
              affiliateId: 'aff_1',
              referredUserId: 'u_rec',
              referredRole: 'RECRUITER',
              referredName: 'NovaClouds Technologies',
              referredEmail: 'hr@novaclouds.example',
              referredRegNo: 'REC004',
              affiliateName: 'Vikram Partner',
              affiliateEmail: 'vikram@example.com',
              affiliateCode: 'VIKR1A2B',
              ordersCount: 0,
              totalSpendPaise: 0,
              totalCommissionPaise: 0,
              createdAt: '2026-12-21T09:00:00Z'
            }
          ]
        };
      }
      return {
        rowCount: 1,
        rows: [{
          totalSignups: 2,
          studentSignups: 1,
          recruiterSignups: 1,
          totalSpendPaise: 129900,
          totalCommissionPaise: 12990
        }]
      };
    }
  };

  const controller = createAffiliateController({ getDb: () => fakeDb });
  const res = createRes();
  await controller.listAffiliateSignups({ query: { role: 'STUDENT', search: 'Rohan' } }, res, (e) => { throw e; });

  assert.equal(res.statusCode, 200);
  assert.equal(res.body.signups.length, 2);
  assert.equal(res.body.summary.totalSignups, 2);
  assert.equal(res.body.summary.studentSignups, 1);
  assert.equal(res.body.summary.recruiterSignups, 1);
  const mainQuery = seenQueries.find((q) => q.sql.includes('FROM "AffiliateAttribution" att'));
  assert.ok(mainQuery);
  assert.doesNotMatch(mainQuery.sql, /u\."name"/);
  assert.deepEqual(mainQuery.params, ['STUDENT', '%Rohan%']);
});

test('email builders escape HTML special characters', () => {
  const appr = buildApprovalEmail({ name: '<b>Bob</b>', affiliateCode: 'BOB1', candidatePortalUrl: 'https://x.test' });
  assert.match(appr.html, /&lt;b&gt;Bob&lt;\/b&gt;/);
  const rej = buildRejectionEmail({ name: 'A', reason: '<script>x</script>' });
  assert.match(rej.html, /&lt;script&gt;x&lt;\/script&gt;/);
  const paid = buildWithdrawalPaidEmail({ name: 'A', amountPaise: 50000, utrReference: '<u>123</u>' });
  assert.match(paid.html, /&lt;u&gt;123&lt;\/u&gt;/);
});
