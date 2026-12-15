import { useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  Download,
  FileSpreadsheet,
  Mail,
  Send,
  Trash2,
  Upload,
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

export default function StudentInvitePage() {
  const { students } = useAdminData();
  const fileInputRef = useRef(null);

  const [dragging, setDragging] = useState(false);
  const [fileName, setFileName] = useState('');
  const [rows, setRows] = useState([]);
  const [filterTab, setFilterTab] = useState('all');
  const [welcomeMessage, setWelcomeMessage] = useState(DEFAULT_WELCOME_NOTE);
  const [parsing, setParsing] = useState(false);
  const [sending, setSending] = useState(false);
  const [progress, setProgress] = useState(null); // { processed, total, currentBatch, totalBatches }
  const [error, setError] = useState('');
  const [report, setReport] = useState(null);

  const stats = useMemo(() => extractBatchStats(rows), [rows]);
  const validRows = useMemo(() => rows.filter((r) => r.valid), [rows]);

  const visibleRows = useMemo(() => {
    if (filterTab === 'ready') return rows.filter((r) => r.valid);
    if (filterTab === 'issues') return rows.filter((r) => !r.valid);
    return rows;
  }, [rows, filterTab]);

  const handleFile = async (file) => {
    if (!file) return;
    setError('');
    setReport(null);
    setParsing(true);
    try {
      const rawRows = await parseSpreadsheetFile(file);
      const parsed = normalizeStudentRows(rawRows);
      if (parsed.length === 0) {
        setError('No student rows were found. Make sure columns match Name, College, Email, Branch, and Phone Number.');
        setRows([]);
        setFileName('');
      } else {
        setFileName(file.name);
        setRows(parsed);
        setFilterTab('all');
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

  const removeRow = (id) => {
    setRows((current) => current.filter((r) => r.id !== id));
  };

  const clearUpload = () => {
    setRows([]);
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
      render: (r) => (
        <div className="min-w-0 max-w-[14rem]">
          <div className="truncate font-semibold" title={r.name}>{r.name || '—'}</div>
          <div className="truncate text-xs text-muted" title={r.email}>{r.email || '—'}</div>
        </div>
      )
    },
    {
      header: 'College & Branch',
      headerClassName: 'font-bold',
      render: (r) => (
        <div className="min-w-0 max-w-[15rem]">
          <div className="truncate text-sm" title={r.college}>{r.college || '—'}</div>
          <div className="truncate text-xs text-muted" title={r.branch}>{r.branch || '—'}</div>
        </div>
      )
    },
    {
      header: 'Phone',
      headerClassName: 'font-bold',
      render: (r) => <span className="whitespace-nowrap text-sm">{r.phone || '—'}</span>
    },
    {
      header: 'Check',
      headerClassName: 'font-bold',
      render: (r) => (
        r.valid
          ? <Pill tone="ok">Ready</Pill>
          : <Pill tone={r.isDuplicate ? 'warn' : 'bad'}>{r.errors.join(', ')}</Pill>
      )
    },
    {
      header: 'Remove',
      hideHeader: true,
      align: 'right',
      render: (r) => (
        <button
          type="button"
          onClick={() => removeRow(r.id)}
          aria-label={`Remove ${r.name || r.email || `row ${r.rowNumber}`}`}
          className="inline-flex size-8 items-center justify-center rounded-lg border border-line bg-panel text-muted hover:border-bad/40 hover:text-bad"
        >
          <Trash2 className="size-4" />
        </button>
      )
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
                Expected columns: <strong>Name</strong>, <strong>College</strong> (or <strong>Clg</strong>), <strong>Email</strong>, <strong>Branch</strong>, and <strong>Phone Number</strong>. Supports up to 300 rows per batch.
              </p>
            </div>
          </Panel>

          {rows.length > 0 && (
            <>
              <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 lg:grid-cols-4">
                <KpiCard icon={FileSpreadsheet} tone="info" label="Rows in file" value={stats.total} hint={fileName} />
                <KpiCard icon={CheckCircle2} tone="ok" label="Ready to invite" value={stats.ready} hint="Will create account & email" />
                <KpiCard icon={AlertCircle} tone="warn" label="Duplicate emails" value={stats.duplicates} hint="Excluded automatically" />
                <KpiCard icon={AlertCircle} tone="bad" label="Invalid rows" value={stats.invalid} hint="Missing fields or bad email" />
              </div>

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
                    Sent automatically in batches of {INVITE_CHUNK_SIZE} so large uploads never time out. Existing accounts are skipped cleanly.
                  </span>
                  <Button
                    onClick={handleSendInvitations}
                    disabled={sending || validRows.length === 0}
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
