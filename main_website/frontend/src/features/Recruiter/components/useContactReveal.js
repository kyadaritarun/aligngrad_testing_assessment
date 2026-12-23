import { useEffect, useMemo, useRef, useState } from 'react';
import { apiFetch } from '../../../services/apiClient';

const DEFAULT_REVEAL_ERROR = 'The contact details couldn’t be shown. Try again.';
const CONCURRENCY = 5;

const candidateIdOf = (candidate) => candidate?.id || candidate?._id || '';

/** Fetches the real phone and email for one applicant (recording one ContactReveal row on the server). */
export async function fetchCandidateContact(candidateId, { token, jobId } = {}) {
  const res = await apiFetch(`/recruiter/candidates/${encodeURIComponent(candidateId)}/contact`, {
    token,
    method: 'POST',
    json: jobId ? { jobId } : {}
  });
  const body = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(body.error || DEFAULT_REVEAL_ERROR);
  }
  return { phone: body.phone || '', email: body.email || '' };
}

/**
 * A candidate's phone and email as recruiters get them: masked by the server ("s•••@gmail.com",
 * "•••••••210", with `contactMasked: true`). The eye asks POST /recruiter/candidates/:id/contact
 * for the real ones, and the server records every press so AlignGrad can see how often and how
 * soon each company looks at contact details. Hiding, or opening the candidate again, masks them.
 *
 * Returns { phone, email, shown, canReveal, busy, error, toggle }.
 */
export function useContactReveal(candidate, { token, jobId } = {}) {
  const [revealed, setRevealed] = useState(null); // { id, phone, email } while shown
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const id = candidateIdOf(candidate);
  const shown = revealed && revealed.id === id ? revealed : null;

  const toggle = async () => {
    if (shown) {
      setRevealed(null);
      return;
    }
    setBusy(true);
    setError('');
    try {
      const data = await fetchCandidateContact(id, { token, jobId });
      setRevealed({ id, ...data });
    } catch (err) {
      setError(err instanceof Error && err.message ? err.message : 'The contact details couldn’t be shown. Check your connection.');
    }
    setBusy(false);
  };

  return {
    phone: shown ? shown.phone : candidate?.phone || '',
    email: shown ? shown.email : candidate?.email || '',
    shown: Boolean(shown),
    canReveal: Boolean(candidate?.contactMasked && id && token),
    busy,
    error,
    toggle
  };
}

const contactRowKey = (row) => `${candidateIdOf(row?.student)}:${row?.job?.id || ''}`;

/** Manages single-row and header-level "Show all / Hide all" contact reveals for ApplicationsTable. */
export function usePageContactReveals(rows, { token } = {}) {
  const [revealedByKey, setRevealedByKey] = useState({});
  const [busyKeys, setBusyKeys] = useState(() => new Set());
  const [errorByKey, setErrorByKey] = useState({});
  const [bulkBusy, setBulkBusy] = useState(false);
  const mountedRef = useRef(true);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
    };
  }, []);

  const revealableRows = useMemo(
    () => (rows || []).filter((row) => Boolean(row?.student?.contactMasked && candidateIdOf(row.student) && token)),
    [rows, token]
  );

  const hasRevealable = revealableRows.length > 0;
  const allShown = hasRevealable && revealableRows.every((row) => Boolean(revealedByKey[contactRowKey(row)]));

  const setKeysBusy = (keys, isBusy) => {
    setBusyKeys((prev) => {
      const next = new Set(prev);
      keys.forEach((k) => (isBusy ? next.add(k) : next.delete(k)));
      return next;
    });
  };

  const revealEntries = async (entries) => {
    if (entries.length === 0) return;
    const keys = entries.map((e) => e.key);
    setKeysBusy(keys, true);
    setErrorByKey((prev) => {
      const next = { ...prev };
      keys.forEach((k) => delete next[k]);
      return next;
    });

    for (let i = 0; i < entries.length; i += CONCURRENCY) {
      const chunk = entries.slice(i, i + CONCURRENCY);
      const settled = await Promise.all(
        chunk.map(async ({ key, candidateId, jobId }) => {
          try {
            const data = await fetchCandidateContact(candidateId, { token, jobId });
            return { key, ok: true, data };
          } catch (err) {
            return { key, ok: false, error: err instanceof Error && err.message ? err.message : DEFAULT_REVEAL_ERROR };
          }
        })
      );
      if (!mountedRef.current) return;

      setRevealedByKey((prev) => {
        const next = { ...prev };
        settled.forEach((item) => {
          if (item.ok) next[item.key] = item.data;
        });
        return next;
      });
      setErrorByKey((prev) => {
        const next = { ...prev };
        settled.forEach((item) => {
          if (!item.ok) next[item.key] = item.error;
        });
        return next;
      });
      setKeysBusy(chunk.map((item) => item.key), false);
    }
  };

  const toggleRow = async (row) => {
    const key = contactRowKey(row);
    const candidateId = candidateIdOf(row?.student);
    if (!candidateId || !token || busyKeys.has(key)) return;

    if (revealedByKey[key]) {
      setRevealedByKey((prev) => {
        const next = { ...prev };
        delete next[key];
        return next;
      });
      setErrorByKey((prev) => {
        const next = { ...prev };
        delete next[key];
        return next;
      });
      return;
    }

    await revealEntries([{ key, candidateId, jobId: row?.job?.id }]);
  };

  const toggleAll = async () => {
    if (!hasRevealable || bulkBusy) return;
    const keys = revealableRows.map(contactRowKey);

    if (allShown) {
      setRevealedByKey((prev) => {
        const next = { ...prev };
        keys.forEach((k) => delete next[k]);
        return next;
      });
      setErrorByKey((prev) => {
        const next = { ...prev };
        keys.forEach((k) => delete next[k]);
        return next;
      });
      return;
    }

    const seen = new Set();
    const pending = [];
    for (const row of revealableRows) {
      const key = contactRowKey(row);
      if (revealedByKey[key] || busyKeys.has(key) || seen.has(key)) continue;
      seen.add(key);
      pending.push({ key, candidateId: candidateIdOf(row.student), jobId: row.job?.id });
    }
    if (pending.length === 0) return;

    setBulkBusy(true);
    try {
      await revealEntries(pending);
    } finally {
      if (mountedRef.current) setBulkBusy(false);
    }
  };

  const contactFor = (row) => {
    const key = contactRowKey(row);
    const candidate = row?.student;
    const shown = revealedByKey[key] || null;
    const id = candidateIdOf(candidate);
    return {
      phone: shown ? shown.phone : candidate?.phone || '',
      email: shown ? shown.email : candidate?.email || '',
      shown: Boolean(shown),
      canReveal: Boolean(candidate?.contactMasked && id && token),
      busy: bulkBusy || busyKeys.has(key),
      error: errorByKey[key] || '',
      toggle: () => toggleRow(row)
    };
  };

  return { contactFor, hasRevealable, allShown, bulkBusy, toggleAll };
}
