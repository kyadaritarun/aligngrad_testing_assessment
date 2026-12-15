// Pure Excel/CSV student-row normalization, header alias mapping, and validation helpers.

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

/** Normalizes raw parsed worksheet objects into validated student invite entries. */
export function normalizeStudentRows(rawRows = []) {
  const seenEmails = new Set();
  const normalized = [];

  rawRows.forEach((rawRow, index) => {
    if (!rawRow || typeof rawRow !== 'object') return;

    const record = { name: '', college: '', email: '', branch: '', phone: '' };
    for (const [colKey, cellValue] of Object.entries(rawRow)) {
      const target = resolveColumnField(colKey);
      if (target && !record[target]) {
        record[target] = cleanCell(cellValue);
      }
    }

    // Ignore completely blank trailing spreadsheet rows
    if (!record.name && !record.college && !record.email && !record.branch && !record.phone) {
      return;
    }

    record.email = record.email.toLowerCase();

    const errors = [];
    if (!record.name) errors.push('Missing name');
    if (!record.college) errors.push('Missing college');
    if (!record.email) errors.push('Missing email');
    else if (!EMAIL_REGEX.test(record.email)) errors.push('Invalid email');
    if (!record.branch) errors.push('Missing branch');
    if (!record.phone || record.phone.length < 6) errors.push('Invalid phone');

    let isDuplicate = false;
    if (record.email && EMAIL_REGEX.test(record.email)) {
      if (seenEmails.has(record.email)) {
        isDuplicate = true;
        errors.push('Duplicate email in sheet');
      } else {
        seenEmails.add(record.email);
      }
    }

    normalized.push({
      id: `row_${index + 1}_${record.email || 'blank'}`,
      rowNumber: index + 2, // 1-indexed spreadsheet row assuming header on row 1
      ...record,
      errors,
      isDuplicate,
      valid: errors.length === 0
    });
  });

  return normalized;
}

export function extractBatchStats(rows = []) {
  const ready = rows.filter((r) => r.valid).length;
  const duplicates = rows.filter((r) => r.isDuplicate).length;
  const invalid = rows.filter((r) => !r.valid && !r.isDuplicate).length;
  return {
    total: rows.length,
    ready,
    invalid,
    duplicates
  };
}
