import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  chunkRows,
  collectValidEmails,
  evaluateStudentRows,
  extractBatchStats,
  mergeBulkInviteReports,
  normalizeStudentRows,
  resolveColumnField
} from './studentImport.js';

test('resolveColumnField maps common Excel/CSV column header aliases cleanly', () => {
  assert.equal(resolveColumnField('Student Name'), 'name');
  assert.equal(resolveColumnField('clg'), 'college');
  assert.equal(resolveColumnField('College Name'), 'college');
  assert.equal(resolveColumnField('E-Mail'), 'email');
  assert.equal(resolveColumnField('Department / Branch'), null);
  assert.equal(resolveColumnField('Branch'), 'branch');
  assert.equal(resolveColumnField('Phone Number'), 'phone');
  assert.equal(resolveColumnField('Unknown Header'), null);
});

test('normalizeStudentRows trims fields, skips trailing blank rows, and flags duplicates & invalid emails', () => {
  const rows = normalizeStudentRows([
    { 'Student Name': '  Aarav Sharma ', clg: 'CVR College', Email: 'Aarav@Edu.in', Branch: 'CSE', 'Phone Number': 9876543210 },
    { 'Student Name': '', clg: '', Email: '', Branch: '', 'Phone Number': '' },
    { 'Student Name': 'Duplicate Aarav', clg: 'CVR College', Email: 'aarav@edu.in', Branch: 'CSE', 'Phone Number': '9876543210' },
    { 'Student Name': 'Bad Row', clg: 'VNR', Email: 'bad-email', Branch: 'ECE', 'Phone Number': '12' }
  ]);

  assert.equal(rows.length, 3);
  assert.equal(rows[0].valid, true);
  assert.equal(rows[0].email, 'aarav@edu.in');
  assert.equal(rows[0].phone, '9876543210');

  assert.equal(rows[1].isDuplicate, true);
  assert.equal(rows[1].valid, false);

  assert.equal(rows[2].valid, false);
  assert.deepEqual(rows[2].errors, ['Invalid email', 'Invalid phone']);

  assert.deepEqual(extractBatchStats(rows), {
    total: 3,
    ready: 1,
    existing: 0,
    invalid: 1,
    duplicates: 1
  });
});

test('evaluateStudentRows flags existing DB accounts and unlocks row when edited to a new email', () => {
  const existingMap = { 'tarun@edu.in': { role: 'STUDENT', regNo: 'CAN001' } };
  const initial = normalizeStudentRows([
    { Name: 'Tarun', College: 'CVR', Email: 'tarun@edu.in', Branch: 'CSE', Phone: '9876543210' },
    { Name: 'Fresh', College: 'VNR', Email: 'fresh@edu.in', Branch: 'IT', Phone: '9123456789' }
  ], existingMap);

  assert.deepEqual(collectValidEmails(initial), ['tarun@edu.in', 'fresh@edu.in']);
  assert.equal(initial[0].valid, false);
  assert.deepEqual(initial[0].existingAccount, { role: 'STUDENT', regNo: 'CAN001' });
  assert.equal(initial[1].valid, true);
  assert.deepEqual(extractBatchStats(initial), { total: 2, ready: 1, existing: 1, invalid: 0, duplicates: 0 });

  // Admin edits row 0 to a corrected email not in DB
  const edited = evaluateStudentRows(
    initial.map((r, idx) => (idx === 0 ? { ...r, email: 'tarun.new@edu.in' } : r)),
    existingMap
  );
  assert.equal(edited[0].valid, true);
  assert.equal(edited[0].existingAccount, null);
  assert.equal(extractBatchStats(edited).ready, 2);
});

test('chunkRows splits batches evenly and mergeBulkInviteReports combines chunk summaries and results', () => {
  const input = Array.from({ length: 45 }, (_, i) => ({ email: `s${i}@edu.in` }));
  const chunks = chunkRows(input, 20);
  assert.equal(chunks.length, 3);
  assert.equal(chunks[0].length, 20);
  assert.equal(chunks[1].length, 20);
  assert.equal(chunks[2].length, 5);

  const merged = mergeBulkInviteReports([
    {
      summary: { totalSubmitted: 20, invited: 18, emailFailed: 1, skippedExisting: 1, duplicates: 0 },
      results: [{ email: 'a@edu.in', status: 'INVITED' }]
    },
    {
      summary: { totalSubmitted: 25, invited: 24, emailFailed: 0, skippedExisting: 1, duplicates: 0 },
      results: [{ email: 'b@edu.in', status: 'INVITED' }]
    }
  ]);

  assert.deepEqual(merged.summary, {
    totalSubmitted: 45,
    invited: 42,
    emailFailed: 1,
    skippedExisting: 2,
    duplicates: 0
  });
  assert.equal(merged.results.length, 2);
});
