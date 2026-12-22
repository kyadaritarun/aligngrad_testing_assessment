import { useEffect, useState } from 'react';
import { CircleCheck, CircleX, Landmark, X } from 'lucide-react';
import { adminApi } from '../../api/adminApi.js';
import Button from '../../components/ui/Button.jsx';
import Field, { inputClass } from '../../components/ui/Field.jsx';
import Notice from '../../components/ui/Notice.jsx';

function formatInr(paise) {
  return `₹${(Number(paise || 0) / 100).toLocaleString('en-IN')}`;
}

export default function WithdrawalReviewModal({ withdrawal, onClose, onUpdated }) {
  const [mode, setMode] = useState('PAY');
  const [utrReference, setUtrReference] = useState('');
  const [adminNote, setAdminNote] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    setMode('PAY');
    setUtrReference('');
    setAdminNote('');
    setError('');
  }, [withdrawal?.id]);

  if (!withdrawal) return null;

  const bank = withdrawal.bankSnapshot || {};

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    if (mode === 'PAY' && utrReference.trim().length < 3) {
      setError('Enter the bank UTR / Transaction reference number.');
      return;
    }
    if (mode === 'REJECT' && adminNote.trim().length < 3) {
      setError('Enter a reason for rejecting this payout.');
      return;
    }

    setSubmitting(true);
    try {
      await adminApi.reviewAffiliateWithdrawal(withdrawal.id, {
        action: mode,
        utrReference: mode === 'PAY' ? utrReference.trim() : undefined,
        adminNote: adminNote.trim() || undefined
      });
      onUpdated?.();
      onClose();
    } catch (err) {
      setError(err.message || 'Could not process withdrawal decision.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-[70] flex items-center justify-center bg-black/50 p-4 backdrop-blur-xs">
      <div className="w-full max-w-lg rounded-2xl border border-line bg-panel p-6 shadow-xl space-y-4">
        <div className="flex items-start justify-between gap-2">
          <div>
            <h2 className="text-lg font-bold text-ink">Process Affiliate Payout</h2>
            <p className="text-xs text-muted mt-0.5">
              {withdrawal.affiliateName} ({withdrawal.affiliateCode || withdrawal.affiliateEmail}) •{' '}
              <strong className="text-ink">{formatInr(withdrawal.amountPaise)}</strong>
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1 text-muted hover:bg-subtle hover:text-ink"
            aria-label="Close modal"
          >
            <X className="size-5" />
          </button>
        </div>

        {/* Payout Destination */}
        <div className="rounded-xl border border-line bg-subtle/50 p-3.5 text-xs space-y-1">
          <div className="flex items-center gap-1.5 font-semibold text-ink">
            <Landmark className="size-3.5 text-accent-ink" />
            <span>Transfer Destination</span>
          </div>
          <div>
            Holder: <strong>{bank.bankAccountHolder || '—'}</strong> • Bank: <strong>{bank.bankName || '—'}</strong>
          </div>
          <div className="font-mono">
            A/C: <strong>{bank.bankAccountNumber || '—'}</strong> • IFSC: <strong>{bank.bankIfsc || '—'}</strong>
          </div>
          {bank.upiId ? <div className="font-mono">UPI: {bank.upiId}</div> : null}
        </div>

        {/* Action Switch */}
        <div className="grid grid-cols-2 gap-2">
          <button
            type="button"
            onClick={() => setMode('PAY')}
            className={`flex items-center justify-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-semibold transition-colors ${
              mode === 'PAY'
                ? 'border-ok bg-ok-soft text-ok'
                : 'border-line bg-panel text-ink-2 hover:bg-subtle'
            }`}
          >
            <CircleCheck className="size-4" />
            <span>Approve & Mark Paid</span>
          </button>
          <button
            type="button"
            onClick={() => setMode('REJECT')}
            className={`flex items-center justify-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-semibold transition-colors ${
              mode === 'REJECT'
                ? 'border-bad bg-bad-soft text-bad'
                : 'border-line bg-panel text-ink-2 hover:bg-subtle'
            }`}
          >
            <CircleX className="size-4" />
            <span>Reject & Refund</span>
          </button>
        </div>

        {error ? <Notice tone="error">{error}</Notice> : null}

        <form onSubmit={handleSubmit} className="space-y-3">
          {mode === 'PAY' ? (
            <Field label="UTR / Bank Transaction Reference" required>
              <input
                id="w-utr"
                type="text"
                required
                value={utrReference}
                onChange={(e) => setUtrReference(e.target.value)}
                placeholder="e.g., HDFCR520261221004512"
                className={inputClass}
              />
            </Field>
          ) : null}

          <Field
            label={mode === 'PAY' ? 'Transfer Note (Optional)' : 'Rejection Reason (Refunds amount to affiliate wallet)'}
            required={mode === 'REJECT'}
          >
            <textarea
              id="w-note"
              rows={2}
              required={mode === 'REJECT'}
              value={adminNote}
              onChange={(e) => setAdminNote(e.target.value)}
              placeholder={
                mode === 'PAY'
                  ? 'e.g., Paid via IMPS'
                  : 'e.g., Bank IFSC code mismatch, please verify details.'
              }
              className={inputClass}
            />
          </Field>

          <div className="flex justify-end gap-2 pt-2">
            <Button variant="ghost" type="button" onClick={onClose}>
              Cancel
            </Button>
            <Button variant={mode === 'PAY' ? 'primary' : 'danger'} type="submit" disabled={submitting}>
              {submitting
                ? 'Processing...'
                : mode === 'PAY'
                ? `Confirm Paid (${formatInr(withdrawal.amountPaise)})`
                : 'Reject & Refund Balance'}
            </Button>
          </div>
        </form>
      </div>
    </div>
  );
}
