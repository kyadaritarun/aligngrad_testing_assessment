import { useCallback, useEffect, useState } from 'react';
import { Plus, RefreshCw, Trash2 } from 'lucide-react';
import { adminApi } from '../../api/adminApi.js';
import Button from '../../components/ui/Button.jsx';
import Field, { inputClass } from '../../components/ui/Field.jsx';
import { LoadError } from '../../components/ui/Notice.jsx';
import PageHeader from '../../components/ui/PageHeader.jsx';
import { Panel, PanelBody, PanelHeader } from '../../components/ui/Panel.jsx';
import { Loading } from '../../components/ui/States.jsx';
import { lengthText, parseAllowance, parseMonths, parseOptionalRupeesToPaise, toPaise, toRupeeInput } from '../../utils/pricing.js';

const ROLE_LABEL = { STUDENT: 'Students', RECRUITER: 'Recruiters' };
const cell = 'px-3 py-2.5 align-top';

/**
 * Packages (sheet case 18); coupons have their own page (CouponsPage.jsx). The main site reads
 * plans at checkout: prices, lengths, job credits, and the profile view/download allowances
 * (case 16). Admins add as many plans per account type as they like; an empty length means for
 * life (candidates) or no end (recruiters), an empty allowance unlimited. A plan nobody has bought
 * can be deleted. Changes reach the main site within about 30 seconds.
 */
export default function PricingPage() {
  const [packages, setPackages] = useState(null);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const p = await adminApi.getPackages();
      setPackages(p.packages || []);
    } catch (err) {
      setError(err.message);
    }
    setLoading(false);
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  return (
    <>
      <PageHeader
        title="Pricing"
        description="What students and recruiters can buy. Changes reach the main site within about 30 seconds."
        actions={<Button icon={RefreshCw} loading={loading} onClick={load}>Refresh</Button>}
      />
      {error && <LoadError className="mb-4" what="pricing" message={error} onRetry={load} />}
      {!packages && !error ? (
        <Loading />
      ) : packages ? (
        <div className="flex flex-col gap-4">
          <Panel>
            <PanelHeader
              title="Plans"
              subtitle="Student plans give Student Pro (and optional job/gig apply caps); recruiter plans add job credits, views, and downloads. Edit the Free plan rows (STUDENT_FREE / RECRUITER_FREE) for ₹0 limits — paid plans must be at least ₹1 for Razorpay."
            />
            <PanelBody>
              <NewPlanForm onCreated={(created) => setPackages((list) => [...list, created])} />
            </PanelBody>
            <div className="overflow-x-auto border-t border-line">
              <table className="w-full min-w-[1440px] border-separate border-spacing-0 text-left text-sm">
                <thead className="text-xs uppercase tracking-wide text-muted">
                  <tr>
                    <th className={cell}>Plan</th>
                    <th className={cell}>For</th>
                    <th className={cell}>Price (₹)</th>
                    <th className={cell}>Length (months)</th>
                    <th className={cell}>Job + gig credits</th>
                    <th className={cell}>Profile views</th>
                    <th className={cell}>Downloads (Excel + resumes)</th>
                    <th className={cell}>Job apply limit</th>
                    <th className={cell}>Gig apply limit</th>
                    <th className={cell}>Wallet limit (₹)</th>
                    <th className={cell}>On sale</th>
                    <th className={`${cell} sticky right-0 z-10 border-l border-line bg-panel shadow-[-6px_0_12px_-8px_rgba(15,23,42,0.16)]`}>
                      Actions
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {packages.map((pkg) => (
                    <PackageRow
                      key={pkg.code}
                      pkg={pkg}
                      onSaved={(next) => setPackages((list) => list.map((item) => (item.code === next.code ? next : item)))}
                      onDeleted={(code) => setPackages((list) => list.filter((item) => item.code !== code))}
                    />
                  ))}
                </tbody>
              </table>
            </div>
          </Panel>
        </div>
      ) : null}
    </>
  );
}

const EMPTY_PLAN = { role: 'STUDENT', label: '', amount: '', durationMonths: '', jobCredits: '', profileViews: '', profileDownloads: '', jobApplyLimit: '', gigApplyLimit: '', walletLimitRupees: '' };

/** "Add a plan": for candidates (Student Pro for N months or for life) or recruiters (credits and allowances). */
function NewPlanForm({ onCreated }) {
  const [form, setForm] = useState(EMPTY_PLAN);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState({ tone: '', text: '' });
  const set = (key) => (event) => setForm((prev) => ({ ...prev, [key]: event.target.value }));
  const recruiter = form.role === 'RECRUITER';

  const create = async (event) => {
    event.preventDefault();
    const amount = toPaise(form.amount);
    if (amount === null || amount < 100) return setMessage({ tone: 'bad', text: 'Enter the price in rupees, at least ₹1 (use the Free plan row for ₹0).' });
    const months = parseMonths(form.durationMonths);
    if (months.error) return setMessage({ tone: 'bad', text: months.error });
    const plan = { role: form.role, label: form.label.trim(), amount, durationMonths: months.value };
    if (recruiter) {
      for (const key of ['jobCredits', 'profileViews', 'profileDownloads']) {
        const parsed = parseAllowance(form[key]);
        if (parsed.error) return setMessage({ tone: 'bad', text: parsed.error });
        plan[key] = parsed.value;
      }
    } else {
      for (const key of ['jobApplyLimit', 'gigApplyLimit']) {
        const parsed = parseAllowance(form[key]);
        if (parsed.error) return setMessage({ tone: 'bad', text: parsed.error });
        plan[key] = parsed.value;
      }
      const walletCap = parseOptionalRupeesToPaise(form.walletLimitRupees);
      if (walletCap.error) return setMessage({ tone: 'bad', text: walletCap.error });
      plan.walletLimitPaise = walletCap.value;
    }
    setBusy(true);
    setMessage({ tone: '', text: '' });
    try {
      const res = await adminApi.createPackage(plan);
      onCreated(res.package);
      setForm((prev) => ({ ...EMPTY_PLAN, role: prev.role }));
      setMessage({ tone: 'ok', text: `“${res.package.label}” is on sale now.` });
    } catch (err) {
      setMessage({ tone: 'bad', text: err.message });
    }
    setBusy(false);
  };

  return (
    <form onSubmit={create} className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
      <Field label="For" required>
        <select className={inputClass} value={form.role} onChange={set('role')}>
          <option value="STUDENT">Candidates (Student Pro)</option>
          <option value="RECRUITER">Recruiters</option>
        </select>
      </Field>
      <Field label="Plan name" required>
        <input className={inputClass} value={form.label} onChange={set('label')} maxLength={60} required />
      </Field>
      <Field label="Price (₹)" required>
        <input inputMode="decimal" className={inputClass} value={form.amount} onChange={set('amount')} required />
      </Field>
      <Field label="Length (months)" hint={recruiter ? 'Empty = no end date' : 'Empty = for life'}>
        <input inputMode="numeric" className={inputClass} value={form.durationMonths} onChange={set('durationMonths')} />
      </Field>
      {recruiter ? (
        <>
          <Field label="Job + gig credits" hint="Empty = none">
            <input inputMode="numeric" className={inputClass} value={form.jobCredits} onChange={set('jobCredits')} />
          </Field>
          <Field label="Profile views" hint="Empty = unlimited">
            <input inputMode="numeric" className={inputClass} value={form.profileViews} onChange={set('profileViews')} />
          </Field>
          <Field label="Downloads (Excel + resumes)" hint="Empty = unlimited">
            <input inputMode="numeric" className={inputClass} value={form.profileDownloads} onChange={set('profileDownloads')} />
          </Field>
        </>
      ) : (
        <>
          <Field label="Job apply limit" hint="Empty = unlimited">
            <input inputMode="numeric" className={inputClass} value={form.jobApplyLimit} onChange={set('jobApplyLimit')} />
          </Field>
          <Field label="Gig apply limit" hint="Empty = unlimited">
            <input inputMode="numeric" className={inputClass} value={form.gigApplyLimit} onChange={set('gigApplyLimit')} />
          </Field>
          <Field label="Wallet limit (₹)" hint="Empty = unlimited, 0 = off">
            <input inputMode="decimal" className={inputClass} value={form.walletLimitRupees} onChange={set('walletLimitRupees')} placeholder="e.g. 20" />
          </Field>
        </>
      )}
      <div className="flex items-center gap-3 sm:col-span-2 xl:col-span-4">
        <Button type="submit" variant="primary" icon={Plus} loading={busy}>Add plan</Button>
        {message.text && <span role={message.tone === 'bad' ? 'alert' : 'status'} className={`text-sm ${message.tone === 'bad' ? 'text-bad' : 'text-ok'}`}>{message.text}</span>}
      </div>
    </form>
  );
}

function PackageRow({ pkg, onSaved, onDeleted }) {
  const recruiter = pkg.role === 'RECRUITER';
  const [form, setForm] = useState(() => ({
    label: pkg.label,
    amount: toRupeeInput(pkg.amount),
    durationMonths: pkg.durationMonths ?? '',
    jobCredits: pkg.jobCredits ?? '',
    profileViews: pkg.profileViews ?? '',
    profileDownloads: pkg.profileDownloads ?? '',
    jobApplyLimit: pkg.jobApplyLimit ?? '',
    gigApplyLimit: pkg.gigApplyLimit ?? '',
    walletLimitRupees: toRupeeInput(pkg.walletLimitPaise),
    active: pkg.active
  }));
  const [busy, setBusy] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [message, setMessage] = useState({ tone: '', text: '' });
  const set = (key) => (event) => setForm((prev) => ({ ...prev, [key]: event.target.type === 'checkbox' ? event.target.checked : event.target.value }));

  const save = async () => {
    const changes = { label: form.label.trim(), active: form.active };
    if (pkg.purchasable) {
      const amount = toPaise(form.amount);
      if (amount === null) return setMessage({ tone: 'bad', text: 'Enter the price in rupees, like 2500.' });
      if (amount < 100) return setMessage({ tone: 'bad', text: 'Paid plans must be at least ₹1. Use the Free plan row for ₹0 limits.' });
      changes.amount = amount;
      const months = parseMonths(form.durationMonths);
      if (months.error) return setMessage({ tone: 'bad', text: months.error });
      changes.durationMonths = months.value;
      const credits = parseAllowance(form.jobCredits);
      if (credits.error) return setMessage({ tone: 'bad', text: credits.error });
      if (recruiter) changes.jobCredits = credits.value;
    }
    if (recruiter) {
      for (const key of ['profileViews', 'profileDownloads']) {
        const parsed = parseAllowance(form[key]);
        if (parsed.error) return setMessage({ tone: 'bad', text: parsed.error });
        changes[key] = parsed.value;
      }
    } else {
      for (const key of ['jobApplyLimit', 'gigApplyLimit']) {
        const parsed = parseAllowance(form[key]);
        if (parsed.error) return setMessage({ tone: 'bad', text: parsed.error });
        changes[key] = parsed.value;
      }
      if (pkg.purchasable) {
        const walletCap = parseOptionalRupeesToPaise(form.walletLimitRupees);
        if (walletCap.error) return setMessage({ tone: 'bad', text: walletCap.error });
        changes.walletLimitPaise = walletCap.value;
      }
    }
    setBusy(true);
    setMessage({ tone: '', text: '' });
    try {
      const res = await adminApi.updatePackage(pkg.code, changes);
      onSaved(res.package);
      setMessage({ tone: 'ok', text: 'Saved' });
    } catch (err) {
      setMessage({ tone: 'bad', text: err.message });
    }
    setBusy(false);
  };

  // The server refuses a plan someone has bought (or is paying for) and says why.
  const remove = async () => {
    if (!window.confirm(`Delete the plan “${pkg.label}”? It can’t be undone.`)) return;
    setDeleting(true);
    setMessage({ tone: '', text: '' });
    try {
      await adminApi.deletePackage(pkg.code);
      onDeleted(pkg.code);
    } catch (err) {
      setMessage({ tone: 'bad', text: err.message });
      setDeleting(false);
    }
  };

  const input = `${inputClass} py-1.5`;
  const rowCell = `${cell} border-t border-line`;
  return (
    <tr>
      <td className={rowCell}>
        <input aria-label={`Name of ${pkg.code}`} className={`${input} min-w-[190px] w-48`} value={form.label} onChange={set('label')} maxLength={60} />
        <span className="mt-1 block whitespace-nowrap text-xs text-muted">
          {pkg.code}
          {!recruiter && pkg.purchasable ? ` · Student Pro, ${lengthText(form.durationMonths === '' ? null : Number(form.durationMonths), pkg.role).toLowerCase()}` : ''}
          {!recruiter && !pkg.purchasable ? ' · Default free tier' : ''}
        </span>
      </td>
      <td className={`${rowCell} whitespace-nowrap pt-4`}>{ROLE_LABEL[pkg.role] || pkg.role}</td>
      <td className={rowCell}>
        {pkg.purchasable ? <input aria-label={`Price of ${pkg.label} in rupees`} inputMode="decimal" className={`${input} w-28`} value={form.amount} onChange={set('amount')} /> : <span className="block pt-2 text-muted">Free</span>}
      </td>
      <td className={rowCell}>
        {pkg.purchasable ? (
          <input aria-label={`Length of ${pkg.label} in months`} inputMode="numeric" className={`${input} w-24`} value={form.durationMonths} onChange={set('durationMonths')} placeholder={recruiter ? 'No end' : 'For life'} />
        ) : (
          <span className="block whitespace-nowrap pt-2 text-muted">No end</span>
        )}
      </td>
      <td className={rowCell}>
        {recruiter && pkg.purchasable ? <input aria-label={`Job credits in ${pkg.label}`} inputMode="numeric" className={`${input} w-24`} value={form.jobCredits} onChange={set('jobCredits')} placeholder="None" /> : <span className="block whitespace-nowrap pt-2 text-muted">{recruiter ? 'From the account' : '—'}</span>}
      </td>
      <td className={rowCell}>
        {recruiter ? <input aria-label={`Profile views in ${pkg.label}`} inputMode="numeric" className={`${input} w-28`} value={form.profileViews} onChange={set('profileViews')} placeholder="Unlimited" /> : <span className="block pt-2 text-muted">—</span>}
      </td>
      <td className={rowCell}>
        {recruiter ? <input aria-label={`Profile downloads in ${pkg.label}`} inputMode="numeric" className={`${input} w-28`} value={form.profileDownloads} onChange={set('profileDownloads')} placeholder="Unlimited" /> : <span className="block pt-2 text-muted">—</span>}
      </td>
      <td className={rowCell}>
        {!recruiter ? <input aria-label={`Job apply limit in ${pkg.label}`} inputMode="numeric" className={`${input} w-28`} value={form.jobApplyLimit} onChange={set('jobApplyLimit')} placeholder="Unlimited" /> : <span className="block pt-2 text-muted">—</span>}
      </td>
      <td className={rowCell}>
        {!recruiter ? <input aria-label={`Gig apply limit in ${pkg.label}`} inputMode="numeric" className={`${input} w-28`} value={form.gigApplyLimit} onChange={set('gigApplyLimit')} placeholder="Unlimited" /> : <span className="block pt-2 text-muted">—</span>}
      </td>
      <td className={rowCell}>
        {!recruiter && pkg.purchasable ? <input aria-label={`Wallet limit in ${pkg.label} in rupees`} inputMode="decimal" className={`${input} w-28`} value={form.walletLimitRupees} onChange={set('walletLimitRupees')} placeholder="Unlimited" /> : <span className="block pt-2 text-muted">—</span>}
      </td>
      <td className={`${rowCell} pt-4`}>
        {pkg.purchasable ? <input type="checkbox" aria-label={`${pkg.label} is on sale`} checked={form.active} onChange={set('active')} className="size-4 accent-[var(--color-accent)]" /> : <span className="text-muted">—</span>}
      </td>
      <td className={`${rowCell} sticky right-0 z-10 border-l border-line bg-panel shadow-[-6px_0_12px_-8px_rgba(15,23,42,0.16)]`}>
        <div className="flex flex-col items-start gap-1">
          <div className="flex gap-1.5 whitespace-nowrap">
            <Button size="sm" variant="primary" loading={busy} onClick={save}>Save</Button>
            {pkg.purchasable && (
              <Button size="sm" variant="danger" icon={Trash2} loading={deleting} onClick={remove} aria-label={`Delete ${pkg.label}`}>
                Delete
              </Button>
            )}
          </div>
          {message.text && <span role={message.tone === 'bad' ? 'alert' : 'status'} className={`text-xs ${message.tone === 'bad' ? 'text-bad' : 'text-ok'}`}>{message.text}</span>}
        </div>
      </td>
    </tr>
  );
}
