// Pure Excel/CSV student-row normalization, header alias mapping, DB pre-check evaluation, and chunking helpers.

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

const HEADER_ALIASES = {
  name: ['name', 'studentname', 'fullname', 'candidatename', 'student'],
  college: ['college', 'clg', 'collegename', 'clgname', 'institute', 'institution', 'university'],
  email: ['email', 'emailaddress', 'mail', 'mailid', 'emailid'],
  branch: ['branch', 'department', 'dept', 'stream', 'specialization', 'course', 'discipline'],
  phone: ['phone', 'phonenumber', 'mobile', 'mobilenumber', 'contact', 'contactnumber', 'phno', 'tel']
};

export function normalizeHeaderKey(key) {
  return String(key || '').trim().toLowerCase().replace(/[^a-z0-9]/g, '');
}

/** Resolves which target field (`name`, `college`, `email`, `branch`, `phone`) a column header represents. */
export function resolveColumnField(rawHeader) {
  const norm = normalizeHeaderKey(rawHeader);
  if (!norm) return null;
  for (const [field, aliases] of Object.entries(HEADER_ALIASES)) {
    if (aliases.includes(norm)) return field;
  }
  return null;
}

/** Converts Excel cell value (string or numeric phone) cleanly to trimmed string. */
function cleanCell(value) {
  if (value === null || value === undefined) return '';
  if (typeof value === 'number') {
    return Number.isFinite(value) ? String(Math.trunc(value) === value ? value : value).trim() : '';
  }
  return String(value).replace(/\s+/g, ' ').trim();
}

/**
 * Re-evaluates validation errors, in-sheet email duplicates, and existing-account DB flags
 * across rows (used both after parsing a spreadsheet and after inline edits/deletions).
 */
export function evaluateStudentRows(rows = [], existingMap = {}) {
  const seenEmails = new Set();

  return rows.map((item, idx) => {
    const name = cleanCell(item.name);
    const college = cleanCell(item.college);
    const email = cleanCell(item.email).toLowerCase();
    const branch = cleanCell(item.branch);
    const phone = cleanCell(item.phone);

    const errors = [];
    if (!name) errors.push('Missing name');
    if (!college) errors.push('Missing college');
    if (!email) errors.push('Missing email');
    else if (!EMAIL_REGEX.test(email)) errors.push('Invalid email');
    if (!branch) errors.push('Missing branch');
    if (!phone || phone.length < 6) errors.push('Invalid phone');

    let isDuplicate = false;
    if (email && EMAIL_REGEX.test(email)) {
      if (seenEmails.has(email)) {
        isDuplicate = true;
        errors.push('Duplicate email in sheet');
      } else {
        seenEmails.add(email);
      }
    }

    const existingAccount = !isDuplicate && email ? existingMap[email] || null : null;

    return {
      ...item,
      id: item.id || `row_${idx + 1}_${email || 'blank'}`,
      rowNumber: item.rowNumber || idx + 2,
      name,
      college,
      email,
      branch,
      phone,
      errors,
      isDuplicate,
      existingAccount,
      valid: errors.length === 0 && !existingAccount
    };
  });
}

/** Normalizes raw parsed worksheet objects into validated student invite entries. */
export function normalizeStudentRows(rawRows = [], existingMap = {}) {
  const mapped = [];

  rawRows.forEach((rawRow, index) => {
    if (!rawRow || typeof rawRow !== 'object') return;

    const record = { name: '', college: '', email: '', branch: '', phone: '' };
    for (const [colKey, cellValue] of Object.entries(rawRow)) {
      const target = resolveColumnField(colKey);
      if (target && !record[target]) {
        record[target] = cleanCell(cellValue);
      }
    }

    if (!record.name && !record.college && !record.email && !record.branch && !record.phone) {
      return;
    }

    mapped.push({
      id: `row_${index + 1}_${record.email.toLowerCase() || 'blank'}`,
      rowNumber: index + 2,
      ...record
    });
  });

  return evaluateStudentRows(mapped, existingMap);
}

/** Collects all valid unique lowercase emails for DB pre-check lookup. */
export function collectValidEmails(rows = []) {
  return [...new Set(
    rows
      .map((r) => cleanCell(r.email).toLowerCase())
      .filter((email) => EMAIL_REGEX.test(email))
  )];
}

export function extractBatchStats(rows = []) {
  const ready = rows.filter((r) => r.valid).length;
  const existing = rows.filter((r) => Boolean(r.existingAccount)).length;
  const duplicates = rows.filter((r) => r.isDuplicate).length;
  const invalid = rows.filter((r) => !r.valid && !r.isDuplicate && !r.existingAccount).length;
  return {
    total: rows.length,
    ready,
    existing,
    invalid,
    duplicates
  };
}

export const INVITE_CHUNK_SIZE = 20;

/** Splits an array into fixed-size chunks so each bulk-invite request completes quickly. */
export function chunkRows(rows = [], chunkSize = INVITE_CHUNK_SIZE) {
  const size = Math.max(1, Number(chunkSize) || INVITE_CHUNK_SIZE);
  const chunks = [];
  for (let i = 0; i < rows.length; i += size) {
    chunks.push(rows.slice(i, i + size));
  }
  return chunks;
}

/** Combines multiple chunk responses from /student/bulk-invite into one unified report. */
export function mergeBulkInviteReports(reports = []) {
  const summary = {
    totalSubmitted: 0,
    invited: 0,
    emailFailed: 0,
    skippedExisting: 0,
    duplicates: 0
  };
  const results = [];

  for (const rep of reports) {
    if (!rep) continue;
    const s = rep.summary || {};
    summary.totalSubmitted += Number(s.totalSubmitted) || 0;
    summary.invited += Number(s.invited) || 0;
    summary.emailFailed += Number(s.emailFailed) || 0;
    summary.skippedExisting += Number(s.skippedExisting) || 0;
    summary.duplicates += Number(s.duplicates) || 0;
    if (Array.isArray(rep.results)) {
      results.push(...rep.results);
    }
  }

  return { success: true, summary, results };
}
