const SAMPLE_ROWS = [
  {
    Name: 'Aarav Sharma',
    College: 'CVR College of Engineering',
    Email: 'aarav.sharma@example.edu',
    Branch: 'Computer Science',
    'Phone Number': '9876543210'
  },
  {
    Name: 'Diya Patel',
    College: 'VNR VJIET',
    Email: 'diya.patel@example.edu',
    Branch: 'Electronics & Communication',
    'Phone Number': '9123456789'
  }
];

/** Reads the first sheet of an uploaded .xlsx / .xls / .csv File into raw row objects. */
export async function parseSpreadsheetFile(file) {
  const XLSX = await import('xlsx');
  const buffer = await file.arrayBuffer();
  const workbook = XLSX.read(buffer, { type: 'array' });
  const firstSheetName = workbook.SheetNames?.[0];
  if (!firstSheetName) return [];
  const sheet = workbook.Sheets[firstSheetName];
  return XLSX.utils.sheet_to_json(sheet, { defval: '', raw: false });
}

/** Downloads a ready-to-fill sample Excel workbook with the expected column headers. */
export async function downloadSampleStudentTemplate() {
  const XLSX = await import('xlsx');
  const worksheet = XLSX.utils.json_to_sheet(SAMPLE_ROWS);
  worksheet['!cols'] = [{ wch: 22 }, { wch: 30 }, { wch: 30 }, { wch: 26 }, { wch: 16 }];
  const workbook = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(workbook, worksheet, 'Students');
  XLSX.writeFile(workbook, 'aligngrad_student_invite_template.xlsx');
}
