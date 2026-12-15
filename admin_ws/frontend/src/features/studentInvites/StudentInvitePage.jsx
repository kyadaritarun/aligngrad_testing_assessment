import { useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  Check,
  CheckCircle2,
  Download,
  FileSpreadsheet,
  Mail,
  Pencil,
  Send,
  Trash2,
  Upload,
  UserCheck,
  X
} from 'lucide-react';
import { adminApi } from '../../api/adminApi.js';
import { useAdminData } from '../../app/AdminDataContext.jsx';
import Button from '../../components/ui/Button.jsx';
import DataTable from '../../components/ui/DataTable.jsx';
import KpiCard from '../../components/ui/KpiCard.jsx';
import { LoadError } from '../../components/ui/Notice.jsx';
import PageHeader from '../../components/ui/PageHeader.jsx';
import { Panel } from '../../components/ui/Panel.jsx';
import Pill from '../../components/ui/Pill.jsx';
import Tabs from '../../components/ui/Tabs.jsx';
import { downloadSampleStudentTemplate, parseSpreadsheetFile } from '../../utils/excelWorkbook.js';
import {
  INVITE_CHUNK_SIZE,
  chunkRows,
  collectValidEmails,
  evaluateStudentRows,
  extractBatchStats,
  mergeBulkInviteReports,
  normalizeStudentRows
} from '../../utils/studentImport.js';

const DEFAULT_WELCOME_NOTE =
  'Welcome to AlignGrad! Your campus profile has been pre-created so you can verify your skills, apply for jobs and internships, and connect with recruiters.';

const STATUS_META = {
  INVITED: { label: 'Invited & emailed', tone: 'ok' },
  CREATED_EMAIL_FAILED: { label: 'Saved (email failed)', tone: 'warn' },
  SKIPPED_EXISTING: { label: 'Already exists (skipped)', tone: 'info' },
  DUPLICATE_IN_BATCH: { label: 'Duplicate row', tone: 'neutral' }
};

const EDIT_INPUT =
  'w-full rounded-md border border-line-strong bg-panel px-2.5 py-1.5 text-xs text-ink focus:border-accent focus:outline-none';

export default function StudentInvitePage() {
  const { students } = useAdminData();
  const fileInputRef = useRef(null);

  const [dragging, setDragging] = useState(false);
  const [fileName, setFileName] = useState('');
  const [rows, setRows] = useState([]);
  const [existingMap, setExistingMap] = useState({});
  const [checkingExisting, setCheckingExisting] = useState(false);
  const [filterTab, setFilterTab] = useState('all');
  const [editingId, setEditingId] = useState(null);
  const [draft, setDraft] = useState(null);
  const [savingEdit, setSavingEdit] = useState(false);
  const [welcomeMessage, setWelcomeMessage] = useState(DEFAULT_WELCOME_NOTE);
  const [parsing, setParsing] = useState(false);
  const [sending, setSending] = useState(false);
  const [progress, setProgress] = useState(null);
  const [error, setError] = useState('');
  const [report, setReport] = useState(null);

  const stats = useMemo(() => extractBatchStats(rows), [rows]);
  const validRows = useMemo(() => rows.filter((r) => r.valid), [rows]);

  const visibleRows = useMemo(() => {
    if (filterTab === 'ready') return rows.filter((r) => r.valid);
    if (filterTab === 'existing') return rows.filter((r) => Boolean(r.existingAccount));
    if (filterTab === 'issues') return rows.filter((r) => !r.valid && !r.existingAccount);
    return rows;
  }, [rows, filterTab]);

  const checkEmailsAgainstDb = async (emailsToCheck, currentMap = {}) => {
    const clean = emailsToCheck.filter((email) => email && !Object.prototype.hasOwnProperty.call(currentMap, email));
    if (clean.length === 0) return currentMap;
    const chunks = chunkRows(clean, 500);
    const merged = { ...currentMap };
    for (const batch of chunks) {
      const res = await adminApi.checkExistingInviteEmails(batch);
      if (res?.existing) {
        Object.assign(merged, res.existing);
      }
    }
    return merged;
  };

  const handleFile = async (file) => {
    if (!file) return;
    setError('');
    setReport(null);
    setEditingId(null);
    setDraft(null);
    setParsing(true);
    try {
      const rawRows = await parseSpreadsheetFile(file);
      const parsed = normalizeStudentRows(rawRows, {});
      if (parsed.length === 0) {
        setError('No student rows were found. Make sure columns match Name, College, Email, Branch, and Phone Number.');
        setRows([]);
        setExistingMap({});
        setFileName('');
        return;
      }

      setFileName(file.name);
      setRows(parsed);
      setExistingMap({});
      setFilterTab('all');

      const emails = collectValidEmails(parsed);
      if (emails.length > 0) {
        setCheckingExisting(true);
        try {
          const dbExisting = await checkEmailsAgainstDb(emails, {});
          setExistingMap(dbExisting);
          setRows((current) => evaluateStudentRows(current, dbExisting));
        } catch (checkErr) {
          console.warn('[StudentInvitePage] Pre-check failed:', checkErr);
        } finally {
          setCheckingExisting(false);
        }
      }
    } catch (err) {
      console.error('[StudentInvitePage] Failed to parse spreadsheet:', err);
      setError('Could not read that file. Please upload a valid .xlsx, .xls, or .csv spreadsheet.');
    } finally {
      setParsing(false);
    }
  };

  const onDrop = (event) => {
    event.preventDefault();
    setDragging(false);
    const file = event.dataTransfer?.files?.[0];
    if (file) handleFile(file);
  };

  const startEdit = (row) => {
    setEditingId(row.id);
    setDraft({
      name: row.name,
      college: row.college,
      email: row.email,
      branch: row.branch,
      phone: row.phone
    });
  };

  const cancelEdit = () => {
    setEditingId(null);
    setDraft(null);
  };

  const saveEdit = async (rowId) => {
    if (!draft || savingEdit) return;
    setSavingEdit(true);
    try {
      const nextRaw = rows.map((r) => (r.id === rowId ? { ...r, ...draft } : r));
      const candidateEmail = String(draft.email || '').trim().toLowerCase();
      let nextMap = existingMap;

      if (/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(candidateEmail) && !Object.prototype.hasOwnProperty.call(existingMap, candidateEmail)) {
        nextMap = await checkEmailsAgainstDb([candidateEmail], existingMap).catch(() => existingMap);
        setExistingMap(nextMap);
      }

      setRows(evaluateStudentRows(nextRaw, nextMap));
      setEditingId(null);
      setDraft(null);
    } finally {
      setSavingEdit(false);
    }
  };

  const removeRow = (id) => {
    if (editingId === id) cancelEdit();
    setRows((current) => evaluateStudentRows(current.filter((r) => r.id !== id), existingMap));
  };

  const clearUpload = () => {
    setRows([]);
    setExistingMap({});
    setEditingId(null);
    setDraft(null);
    setFileName('');
    setProgress(null);
    setError('');
    setReport(null);
    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  const handleSendInvitations = async () => {
    if (validRows.length === 0 || sending) return;
    setSending(true);
    setError('');
    setEditingId(null);
    setDraft(null);

    const batches = chunkRows(validRows, INVITE_CHUNK_SIZE);
    const totalStudents = validRows.length;
    const partialReports = [];
    let processed = 0;

    setProgress({
      processed: 0,
      total: totalStudents,
      currentBatch: 1,
      totalBatches: batches.length
    });

    try {
      const trimmedWelcome = welcomeMessage.trim();
      for (let i = 0; i < batches.length; i += 1) {
        const batch = batches[i];
        setProgress({
          processed,
          total: totalStudents,
          currentBatch: i + 1,
          totalBatches: batches.length
        });

        const payload = {
          rows: batch.map(({ name, college, email, branch, phone }) => ({
            name,
            college,
            email,
            branch,
            phone
          })),
          welcomeMessage: trimmedWelcome
        };
        const res = await adminApi.bulkInviteStudents(payload);
        partialReports.push(res);
        processed += batch.length;

        setProgress({
          processed,
          total: totalStudents,
          currentBatch: Math.min(i + 2, batches.length),
          totalBatches: batches.length
        });
      }

      setReport(mergeBulkInviteReports(partialReports));
      students.reload();
    } catch (err) {
      if (partialReports.length > 0) {
        setReport(mergeBulkInviteReports(partialReports));
        students.reload();
        setError(
          `Processed ${processed} of ${totalStudents} students before a batch failed: ${err?.message || 'Network or server error.'}`
        );
      } else {
        setError(err?.message || 'Unable to send student invitations right now.');
      }
    } finally {
      setSending(false);
      setProgress(null);
    }
  };

  const previewColumns = [
    {
      header: 'Row',
      render: (r) => <span className="text-xs font-medium text-muted">#{r.rowNumber}</span>
    },
    {
      header: 'Student',
      headerClassName: 'font-bold',
      className: 'min-w-[13rem]',
      render: (r) => {
        if (editingId === r.id && draft) {
          return (
            <div className="space-y-1.5">
              <input
                type="text"
                aria-label="Student name"
                value={draft.name}
                onChange={(e) => setDraft((d) => ({ ...d, name: e.target.value }))}
                placeholder="Student name"
                className={EDIT_INPUT}
              />
              <input
                type="email"
                aria-label="Student email"
                value={draft.email}
                onChange={(e) => setDraft((d) => ({ ...d, email: e.target.value }))}
                placeholder="Email address"
                className={EDIT_INPUT}
              />
            </div>
          );
        }
        return (
          <div className="min-w-0 max-w-[14rem]">
            <div className="truncate font-semibold" title={r.name}>{r.name || '—'}</div>
            <div className="truncate text-xs text-muted" title={r.email}>{r.email || '—'}</div>
          </div>
        );
      }
    },
    {
      header: 'College & Branch',
      headerClassName: 'font-bold',
      className: 'min-w-[13rem]',
      render: (r) => {
        if (editingId === r.id && draft) {
          return (
            <div className="space-y-1.5">
              <input
                type="text"
                aria-label="College name"
                value={draft.college}
                onChange={(e) => setDraft((d) => ({ ...d, college: e.target.value }))}
                placeholder="College name"
                className={EDIT_INPUT}
              />
              <input
                type="text"
                aria-label="Branch"
                value={draft.branch}
                onChange={(e) => setDraft((d) => ({ ...d, branch: e.target.value }))}
                placeholder="Branch"
                className={EDIT_INPUT}
              />
            </div>
          );
        }
        return (
          <div className="min-w-0 max-w-[15rem]">
            <div className="truncate text-sm" title={r.college}>{r.college || '—'}</div>
            <div className="truncate text-xs text-muted" title={r.branch}>{r.branch || '—'}</div>
          </div>
        );
      }
    },
    {
      header: 'Phone',
      headerClassName: 'font-bold',
      render: (r) => {
        if (editingId === r.id && draft) {
          return (
            <input
              type="text"
              aria-label="Phone number"
              value={draft.phone}
              onChange={(e) => setDraft((d) => ({ ...d, phone: e.target.value }))}
              placeholder="Phone number"
              className={`${EDIT_INPUT} min-w-[7.5rem]`}
            />
          );
        }
        return <span className="whitespace-nowrap text-sm">{r.phone || '—'}</span>;
      }
    },
    {
      header: 'Check',
      headerClassName: 'font-bold',
      render: (r) => {
        if (r.existingAccount) {
          const idTag = r.existingAccount.regNo ? ` · ${r.existingAccount.regNo}` : '';
          return (
            <div className="flex flex-col items-start gap-1 rounded-lg border border-warn/40 bg-warn-soft/50 px-2.5 py-1.5">
              <Pill tone="warn">Already in AlignGrad</Pill>
              <span className="text-[11px] font-medium text-warn">
                {r.existingAccount.role}{idTag} · Will skip unless edited
              </span>
            </div>
          );
        }
        if (r.valid) {
          return <Pill tone="ok">Ready</Pill>;
        }
        return <Pill tone={r.isDuplicate ? 'warn' : 'bad'}>{r.errors.join(', ')}</Pill>;
      }
    },
    {
      header: 'Row actions',
      hideHeader: true,
      align: 'right',
      render: (r) => {
        if (editingId === r.id) {
          return (
            <div className="inline-flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => saveEdit(r.id)}
                disabled={savingEdit}
                aria-label={`Save row ${r.rowNumber}`}
                className="inline-flex size-8 items-center justify-center rounded-lg border border-ok/40 bg-ok-soft text-ok hover:bg-ok hover:text-white disabled:opacity-50"
              >
                <Check className="size-4" />
              </button>
              <button
                type="button"
                onClick={cancelEdit}
                aria-label={`Cancel editing row ${r.rowNumber}`}
                className="inline-flex size-8 items-center justify-center rounded-lg border border-line bg-panel text-muted hover:text-ink"
              >
                <X className="size-4" />
              </button>
            </div>
          );
        }

        return (
          <div className="inline-flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => startEdit(r)}
              disabled={sending}
              aria-label={`Edit ${r.name || r.email || `row ${r.rowNumber}`}`}
              title={r.existingAccount ? 'Edit row to change email or details' : 'Edit row'}
              className="inline-flex size-8 items-center justify-center rounded-lg border border-line bg-panel text-ink-2 hover:border-accent/50 hover:text-accent-ink disabled:opacity-50"
            >
              <Pencil className="size-3.5" />
            </button>
            <button
              type="button"
              onClick={() => removeRow(r.id)}
              disabled={sending}
              aria-label={`Remove ${r.name || r.email || `row ${r.rowNumber}`}`}
              title="Remove row"
              className="inline-flex size-8 items-center justify-center rounded-lg border border-line bg-panel text-muted hover:border-bad/40 hover:text-bad disabled:opacity-50"
            >
              <Trash2 className="size-4" />
            </button>
          </div>
        );
      }
    }
  ];

  const reportColumns = [
    {
      header: 'Candidate',
      headerClassName: 'font-bold',
      render: (r) => (
        <div className="min-w-0 max-w-[15rem]">
          <div className="truncate font-semibold">{r.name}</div>
          <div className="truncate text-xs text-muted">{r.email}</div>
        </div>
      )
    },
    {
      header: 'ID',
      headerClassName: 'font-bold',
      render: (r) => <span className="font-mono text-xs text-ink-2">{r.regNo || '—'}</span>
    },
    {
      header: 'College / Branch',
      headerClassName: 'font-bold',
      render: (r) => (
        <div className="text-xs text-ink-2">
          <div>{r.college}</div>
          <div className="text-muted">{r.branch}</div>
        </div>
      )
    },
    {
      header: 'Phone',
      headerClassName: 'font-bold',
      render: (r) => <span className="text-xs">{r.phone}</span>
    },
    {
      header: 'Status',
      headerClassName: 'font-bold',
      render: (r) => {
        const meta = STATUS_META[r.status] || { label: r.status, tone: 'neutral' };
        return (
          <div className="flex flex-col items-start gap-1">
            <Pill tone={meta.tone}>{meta.label}</Pill>
            {(r.emailError || r.reason) && (
              <span className="text-[11px] text-muted">{r.emailError || r.reason}</span>
            )}
          </div>
        );
      }
    }
  ];

  return (
    <>
      <PageHeader
        title="Upload students & invitations"
        description="Import an Excel or CSV sheet of campus students to create verified AlignGrad accounts and email their login credentials."
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <Button variant="secondary" onClick={downloadSampleStudentTemplate}>
              <Download className="size-4" aria-hidden="true" />
              Sample Excel template
            </Button>
            {rows.length > 0 && (
              <Button variant="secondary" onClick={clearUpload} disabled={sending}>
                <X className="size-4" aria-hidden="true" />
                Clear
              </Button>
            )}
          </div>
        }
      />

      {error && <LoadError message={error} />}

      {report ? (
        <div className="space-y-4">
          <Panel className="border-ok/40 bg-ok-soft/40 p-5">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-start gap-3">
                <CheckCircle2 className="mt-0.5 size-5 shrink-0 text-ok" aria-hidden="true" />
                <div>
                  <h2 className="m-0 text-base font-bold text-ink">Invitation batch completed</h2>
                  <p className="m-0 mt-0.5 text-sm text-ink-2">
                    {report.summary.invited} student{report.summary.invited === 1 ? '' : 's'} created &amp; emailed
                    {report.summary.skippedExisting > 0 ? ` · ${report.summary.skippedExisting} already registered (skipped)` : ''}
                    {report.summary.emailFailed > 0 ? ` · ${report.summary.emailFailed} email failed` : ''}
                  </p>
                </div>
              </div>
              <Button onClick={clearUpload}>Upload another sheet</Button>
            </div>
          </Panel>

          <Panel className="overflow-hidden">
            <DataTable
              columns={reportColumns}
              rows={report.results || []}
              rowKey={(r) => `${r.status}-${r.userId || ''}-${r.email}-${r.regNo || ''}`}
              caption="Student invitation batch results"
              empty="No results returned"
            />
          </Panel>
        </div>
      ) : (
        <div className="space-y-5">
          <Panel className="p-5">
            <div
              onDragOver={(e) => { e.preventDefault(); setDragging(true); }}
              onDragLeave={() => setDragging(false)}
              onDrop={onDrop}
              onClick={() => fileInputRef.current?.click()}
              role="button"
              tabIndex={0}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault();
                  fileInputRef.current?.click();
                }
              }}
              className={`flex cursor-pointer flex-col items-center justify-center rounded-xl border-2 border-dashed px-6 py-10 text-center transition-colors ${
                dragging
                  ? 'border-accent bg-accent-soft/40'
                  : 'border-line-strong bg-subtle/40 hover:border-accent/60 hover:bg-subtle'
              }`}
            >
              <input
                ref={fileInputRef}
                type="file"
                accept=".xlsx,.xls,.csv"
                className="hidden"
                onChange={(e) => handleFile(e.target.files?.[0])}
              />
              <span className="mb-3 flex size-12 items-center justify-center rounded-full bg-accent-soft text-accent-ink">
                {parsing ? <Upload className="size-5 animate-bounce" /> : <FileSpreadsheet className="size-6" />}
              </span>
              <div className="text-sm font-bold text-ink">
                {fileName ? `Loaded: ${fileName}` : 'Drop your Excel or CSV file here, or click to browse'}
              </div>
              <p className="m-0 mt-1 max-w-lg text-xs text-muted">
                Expected columns: <strong>Name</strong>, <strong>College</strong> (or <strong>Clg</strong>), <strong>Email</strong>, <strong>Branch</strong>, and <strong>Phone Number</strong>.
              </p>
            </div>
          </Panel>

          {rows.length > 0 && (
            <>
              <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 lg:grid-cols-4">
                <KpiCard icon={FileSpreadsheet} tone="info" label="Rows in file" value={stats.total} hint={fileName} />
                <KpiCard icon={CheckCircle2} tone="ok" label="Ready to invite" value={stats.ready} hint="Will receive email invite" />
                <KpiCard
                  icon={UserCheck}
                  tone="warn"
                  label="Already in AlignGrad"
                  value={checkingExisting ? '…' : stats.existing}
                  hint={stats.existing > 0 ? 'Skipped unless edited' : 'No conflicts in database'}
                />
                <KpiCard
                  icon={AlertCircle}
                  tone="bad"
                  label="Issues & duplicates"
                  value={stats.invalid + stats.duplicates}
                  hint={`${stats.duplicates} duplicate · ${stats.invalid} invalid`}
                />
              </div>

              {stats.existing > 0 && (
                <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-warn/40 bg-warn-soft/50 px-4 py-3 text-xs text-warn">
                  <span>
                    <strong>{stats.existing} student{stats.existing === 1 ? ' email is' : ' emails are'} already registered in AlignGrad</strong> (flagged in orange below). Edit a flagged row to fix its email, or leave it as-is to skip it automatically and email only the <strong>{stats.ready}</strong> new student{stats.ready === 1 ? '' : 's'}.
                  </span>
                </div>
              )}

              <Panel className="p-5">
                <label htmlFor="invite-welcome-msg" className="mb-1.5 flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-ink-2">
                  <Mail className="size-3.5 text-accent-ink" aria-hidden="true" />
                  Welcome message included in every email
                </label>
                <textarea
                  id="invite-welcome-msg"
                  rows={2}
                  maxLength={1000}
                  value={welcomeMessage}
                  onChange={(e) => setWelcomeMessage(e.target.value)}
                  className="w-full rounded-lg border border-line bg-panel px-3.5 py-2 text-sm text-ink focus:border-accent focus:outline-none"
                />
                <div className="mt-3 flex flex-wrap items-center justify-between gap-3">
                  <span className="text-xs text-muted">
                    {checkingExisting
                      ? 'Checking which emails already exist in AlignGrad…'
                      : `Sent in batches of ${INVITE_CHUNK_SIZE}. Existing AlignGrad accounts (${stats.existing}) will NOT receive emails unless edited.`}
                  </span>
                  <Button
                    onClick={handleSendInvitations}
                    disabled={sending || checkingExisting || validRows.length === 0}
                  >
                    <Send className="size-4" aria-hidden="true" />
                    {sending && progress
                      ? `Sending ${progress.processed} / ${progress.total}…`
                      : `Save & Send ${validRows.length} Invitation${validRows.length === 1 ? '' : 's'}`}
                  </Button>
                </div>

                {sending && progress && (
                  <div className="mt-4 rounded-lg border border-line bg-subtle/50 p-3.5" role="status" aria-live="polite">
                    <div className="mb-1.5 flex items-center justify-between text-xs font-semibold text-ink-2">
                      <span>
                        Sending batch {progress.currentBatch} of {progress.totalBatches}…
                      </span>
                      <span className="tabular-nums">
                        {progress.processed} / {progress.total} students (
                        {progress.total > 0 ? Math.round((progress.processed / progress.total) * 100) : 0}%)
                      </span>
                    </div>
                    <div className="h-2 w-full overflow-hidden rounded-full bg-line">
                      <div
                        className="h-full rounded-full bg-accent transition-[width] duration-300"
                        style={{
                          width: `${progress.total > 0 ? Math.round((progress.processed / progress.total) * 100) : 0}%`
                        }}
                      />
                    </div>
                  </div>
                )}
              </Panel>

              <Panel className="overflow-hidden">
                <Tabs
                  label="Uploaded student rows"
                  value={filterTab}
                  onChange={setFilterTab}
                  tabs={[
                    { key: 'all', label: 'All rows', count: stats.total },
                    { key: 'ready', label: 'Ready', count: stats.ready },
                    { key: 'existing', label: 'Already in AlignGrad', count: stats.existing },
                    { key: 'issues', label: 'Issues & duplicates', count: stats.invalid + stats.duplicates }
                  ]}
                />
                <DataTable
                  columns={previewColumns}
                  rows={visibleRows}
                  rowKey={(r) => r.id}
                  caption="Uploaded student preview rows"
                  empty="No rows match this filter"
                />
              </Panel>
            </>
          )}
        </div>
      )}
    </>
  );
}
