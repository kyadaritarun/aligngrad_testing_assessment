import { useEffect, useState } from 'react';
import { CircleCheck, CircleX, ExternalLink, FileText, Landmark, ShieldCheck, User, Users } from 'lucide-react';
import { adminApi } from '../../api/adminApi.js';
import Button from '../../components/ui/Button.jsx';
import DetailList from '../../components/ui/DetailList.jsx';
import Drawer from '../../components/ui/Drawer.jsx';
import Field, { inputClass } from '../../components/ui/Field.jsx';
import Notice from '../../components/ui/Notice.jsx';
import { Panel, PanelBody, PanelHeader } from '../../components/ui/Panel.jsx';
import Pill from '../../components/ui/Pill.jsx';
import { formatDateTime } from '../../utils/format.js';

const STATUS_META = {
  PENDING: { label: 'Pending Review', tone: 'warn' },
  APPROVED: { label: 'Approved Partner', tone: 'ok' },
  REJECTED: { label: 'Rejected', tone: 'bad' }
};

function formatInr(paise) {
  return `₹${(Number(paise || 0) / 100).toLocaleString('en-IN')}`;
}

export default function AffiliateReviewDrawer({ affiliateId, onClose, onUpdated }) {
  const [details, setDetails] = useState(null);
  const [loading, setLoading] = useState(false);
  const [loadError, setLoadError] = useState('');
  const [showReject, setShowReject] = useState(false);
  const [reason, setReason] = useState('');
  const [submitting, setSubmitting] = useState(null);
  const [feedback, setFeedback] = useState(null);

  useEffect(() => {
    if (!affiliateId) return;
    let active = true;
    setLoading(true);
    setLoadError('');
    setShowReject(false);
    setReason('');
    setFeedback(null);

    adminApi
      .getAffiliateDetails(affiliateId)
      .then((res) => {
        if (active) setDetails(res);
      })
      .catch((err) => {
        if (active) setLoadError(err.message || 'Could not load affiliate KYC details.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [affiliateId]);

  if (!affiliateId) return null;

  const aff = details?.affiliate;
  const kycUrls = details?.kycUrls || {};
  const meta = aff ? STATUS_META[aff.status] || STATUS_META.PENDING : STATUS_META.PENDING;

  const decide = async (action) => {
    if (!aff) return;
    if (action === 'REJECT' && reason.trim().length < 3) {
      setFeedback({ type: 'error', text: 'Please enter a rejection reason (at least 3 characters).' });
      return;
    }

    setSubmitting(action);
    setFeedback(null);
    try {
      const res = await adminApi.reviewAffiliate(
        aff.id,
        action,
        action === 'REJECT' ? reason.trim() : undefined
      );
      setDetails((prev) => (prev ? { ...prev, affiliate: { ...prev.affiliate, ...res.affiliate } } : prev));
      setFeedback({ type: 'ok', text: res.message });
      setShowReject(false);
      onUpdated?.();
    } catch (err) {
      setFeedback({ type: 'error', text: err.message || 'Failed to update affiliate application.' });
    } finally {
      setSubmitting(null);
    }
  };

  return (
    <Drawer
      title={aff?.name || 'Affiliate Application'}
      subtitle={aff ? `${aff.email} • Submitted ${formatDateTime(aff.createdAt)}` : 'Loading KYC profile...'}
      onClose={onClose}
      scrollKey={affiliateId}
      closeOnBackdrop={!showReject && !submitting}
    >
      {loading && !aff ? (
        <div className="py-12 text-center text-sm text-muted">Loading affiliate details & signed KYC documents...</div>
      ) : loadError ? (
        <Notice tone="error">{loadError}</Notice>
      ) : aff ? (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <Pill tone={meta.tone}>{meta.label}</Pill>
            {aff.affiliateCode ? (
              <span className="rounded-lg bg-subtle px-2.5 py-1 font-mono text-xs font-bold text-ink">
                Code: {aff.affiliateCode}
              </span>
            ) : null}
          </div>

          {feedback ? (
            <Notice tone={feedback.type === 'ok' ? 'success' : 'error'}>{feedback.text}</Notice>
          ) : null}

          {aff.status === 'REJECTED' && aff.rejectionReason ? (
            <Notice tone="error">
              <strong>Rejection reason:</strong> {aff.rejectionReason}
            </Notice>
          ) : null}

          {/* Decision Controls */}
          <Panel>
            <PanelHeader icon={ShieldCheck} title="Verification Action" />
            <PanelBody className="space-y-3">
              <div className="flex flex-wrap gap-2">
                {aff.status !== 'APPROVED' ? (
                  <Button
                    variant="primary"
                    disabled={Boolean(submitting)}
                    onClick={() => decide('APPROVE')}
                  >
                    <CircleCheck className="size-4" />
                    <span>{submitting === 'APPROVE' ? 'Approving...' : 'Approve Affiliate & Generate Code'}</span>
                  </Button>
                ) : null}
                {aff.status !== 'REJECTED' ? (
                  <Button
                    variant="danger"
                    disabled={Boolean(submitting)}
                    onClick={() => setShowReject((v) => !v)}
                  >
                    <CircleX className="size-4" />
                    <span>Reject Application</span>
                  </Button>
                ) : null}
              </div>

              {showReject ? (
                <div className="space-y-3 rounded-xl border border-line bg-subtle/40 p-3.5">
                  <Field label="Reason for Rejection (emailed to applicant)">
                    <textarea
                      id="aff-reject-reason"
                      rows={3}
                      value={reason}
                      onChange={(e) => setReason(e.target.value)}
                      placeholder="e.g., PAN image is unreadable or IFSC code does not match bank branch."
                      className={inputClass}
                    />
                  </Field>
                  <div className="flex justify-end gap-2">
                    <Button variant="ghost" onClick={() => setShowReject(false)}>
                      Cancel
                    </Button>
                    <Button variant="danger" disabled={Boolean(submitting)} onClick={() => decide('REJECT')}>
                      {submitting === 'REJECT' ? 'Rejecting...' : 'Confirm Reject'}
                    </Button>
                  </div>
                </div>
              ) : null}
            </PanelBody>
          </Panel>

          {/* Personal Details */}
          <Panel>
            <PanelHeader icon={User} title="Contact & Address" />
            <PanelBody>
              <DetailList
                items={[
                  ['Full Name', aff.name],
                  ['Email', aff.email],
                  ['Phone', aff.phone],
                  ['Total Earned', formatInr(aff.totalEarnedPaise)],
                  ['Available / Withdrawn', `${formatInr(aff.availableBalancePaise)} / ${formatInr(aff.totalWithdrawnPaise)}`],
                  ['Address', aff.address, { wide: true }]
                ]}
              />
            </PanelBody>
          </Panel>

          {/* Bank Details */}
          <Panel>
            <PanelHeader icon={Landmark} title="Bank Payout Account" />
            <PanelBody>
              <DetailList
                items={[
                  ['Account Holder', aff.bankAccountHolder],
                  ['Bank Name', aff.bankName],
                  ['Account Number', aff.bankAccountNumber],
                  ['IFSC Code', aff.bankIfsc],
                  ['UPI ID', aff.upiId]
                ]}
              />
            </PanelBody>
          </Panel>

          {/* KYC Documents */}
          <Panel>
            <PanelHeader icon={FileText} title="Submitted KYC Documents (Signed Links)" />
            <PanelBody className="space-y-2.5 text-sm">
              <div className="flex items-center justify-between rounded-lg border border-line px-3 py-2">
                <div>
                  <div className="font-semibold text-ink">PAN Card</div>
                  <div className="font-mono text-xs text-muted">{aff.panNumber}</div>
                </div>
                {kycUrls.panDocUrl ? (
                  <a
                    href={kycUrls.panDocUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 rounded-lg bg-accent-soft px-2.5 py-1 text-xs font-semibold text-accent-ink hover:opacity-90"
                  >
                    <span>View PAN</span>
                    <ExternalLink className="size-3.5" />
                  </a>
                ) : (
                  <span className="text-xs text-muted">No URL (S3 unconfigured)</span>
                )}
              </div>

              <div className="flex items-center justify-between rounded-lg border border-line px-3 py-2">
                <div>
                  <div className="font-semibold text-ink">Aadhaar Card</div>
                  <div className="font-mono text-xs text-muted">XXXX-{aff.aadhaarLast4 || '—'}</div>
                </div>
                {kycUrls.aadhaarDocUrl ? (
                  <a
                    href={kycUrls.aadhaarDocUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 rounded-lg bg-accent-soft px-2.5 py-1 text-xs font-semibold text-accent-ink hover:opacity-90"
                  >
                    <span>View Aadhaar</span>
                    <ExternalLink className="size-3.5" />
                  </a>
                ) : (
                  <span className="text-xs text-muted">No URL (S3 unconfigured)</span>
                )}
              </div>

              {(kycUrls.otherDocs || []).map((doc, idx) => (
                <div
                  key={`${doc.originalName}-${idx}`}
                  className="flex items-center justify-between rounded-lg border border-line px-3 py-2"
                >
                  <div className="min-w-0 pr-2">
                    <div className="truncate font-semibold text-ink">{doc.label || `Supporting File ${idx + 1}`}</div>
                    <div className="truncate text-xs text-muted">{doc.originalName}</div>
                  </div>
                  {doc.url ? (
                    <a
                      href={doc.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex shrink-0 items-center gap-1 rounded-lg bg-accent-soft px-2.5 py-1 text-xs font-semibold text-accent-ink hover:opacity-90"
                    >
                      <span>View File</span>
                      <ExternalLink className="size-3.5" />
                    </a>
                  ) : (
                    <span className="text-xs text-muted">No URL</span>
                  )}
                </div>
              ))}
            </PanelBody>
          </Panel>

          {/* Referred Students & Recruiters */}
          <Panel>
            <PanelHeader
              icon={Users}
              title={`Referred Students & Recruiters (${(details?.referrals || []).length})`}
            />
            <PanelBody className="space-y-2 text-xs">
              {(details?.referrals || []).length === 0 ? (
                <div className="text-muted">No students or recruiters have signed up via this affiliate link yet.</div>
              ) : (
                (details.referrals || []).map((ref) => (
                  <div
                    key={ref.id}
                    className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-line px-3 py-2"
                  >
                    <div className="min-w-0 space-y-0.5">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="font-semibold text-ink">{ref.name || ref.email || '—'}</span>
                        <Pill tone={ref.referredRole === 'RECRUITER' ? 'accent' : 'info'}>
                          {ref.referredRole === 'RECRUITER' ? 'Recruiter' : 'Student'}
                        </Pill>
                      </div>
                      <div className="text-muted">
                        {ref.email || '—'}
                        {ref.regNo ? ` • ${ref.regNo}` : ''} · Joined {formatDateTime(ref.createdAt)}
                      </div>
                    </div>
                    <div className="text-right">
                      {Number(ref.ordersCount || 0) > 0 ? (
                        <>
                          <div className="font-semibold text-ink">
                            Spent {formatInr(ref.totalSpendPaise)} ({ref.ordersCount})
                          </div>
                          <div className="font-semibold text-ok">
                            Comm: {formatInr(ref.totalCommissionPaise)}
                          </div>
                        </>
                      ) : (
                        <span className="text-muted">No purchase yet</span>
                      )}
                    </div>
                  </div>
                ))
              )}
            </PanelBody>
          </Panel>
        </div>
      ) : null}
    </Drawer>
  );
}
