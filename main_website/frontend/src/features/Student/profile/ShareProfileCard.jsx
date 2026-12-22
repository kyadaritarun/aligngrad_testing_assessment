import { useState } from 'react';
import { Check, Copy, Link2 } from 'lucide-react';
import { CARD, HEADING_FONT, INK, MUTED } from './profileTheme';
import { publicProfileUrl } from './profileRules';

/**
 * "Share your verified profile" (sheet case 9): the student turns their public page on or off
 * and views or copies their public URL. Saves through the Profile page's onSaveProfile({ publicProfile }).
 */
export default function ShareProfileCard({ data, onSaveProfile, onNotify }) {
  const [saving, setSaving] = useState(false);
  const [copied, setCopied] = useState(false);
  const [error, setError] = useState('');
  const username = String(data?.username || '').trim();
  const on = Boolean(data?.publicProfile);
  const url = username ? publicProfileUrl(username) : '';

  const toggle = async () => {
    setSaving(true);
    setError('');
    const result = await onSaveProfile({ publicProfile: !on });
    if (result?.ok) onNotify?.(on ? 'Your shareable profile is off.' : 'Your shareable profile is on. Click Share at the top of the page to share it.', 'success');
    else setError(result?.error || 'That didn’t save. Try again.');
    setSaving(false);
  };

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
      onNotify?.('Profile link copied!', 'success');
      setTimeout(() => setCopied(false), 2500);
    } catch {
      setError('Your browser blocked copying.');
    }
  };

  return (
    <section aria-labelledby="share-profile" className={`${CARD} flex flex-col gap-3 p-4`}>
      <div className="flex items-start justify-between gap-3">
        <span className="flex flex-col gap-0.5">
          <h2 id="share-profile" className="m-0 text-[16px]">
            <span className={`${HEADING_FONT} font-bold ${INK}`}>Share your verified profile</span>
          </h2>
          <span className={`text-[13.5px] ${MUTED}`}>Your name, photo, education, bio, badges, passed skills, projects, experience and certificates. Never your contact details.</span>
        </span>
        {username && (
          <button
            type="button"
            role="switch"
            aria-checked={on}
            aria-labelledby="share-profile"
            onClick={toggle}
            disabled={saving}
            className={`relative mt-1 inline-flex h-6 w-11 shrink-0 items-center rounded-full transition-colors disabled:opacity-60 ${on ? 'bg-[#0167F6]' : 'bg-[#C9D1E3]'}`}
          >
            <span className={`inline-block size-5 rounded-full bg-white shadow transition-transform ${on ? 'translate-x-[22px]' : 'translate-x-0.5'}`} />
          </button>
        )}
      </div>
      {!username && <span className={`text-[14px] ${MUTED}`}>Add a username in the General section to get a link.</span>}
      {username && on && (
        <div className="flex min-w-0 items-center gap-2 rounded-[10px] border border-[#D5DEFF] bg-[#F4F6FE] py-1.5 pl-3 pr-1.5 text-[13.5px]">
          <Link2 aria-hidden="true" className="size-4 shrink-0 text-[#0167F6]" />
          <span className={`min-w-0 flex-1 select-all truncate ${INK}`}>{url}</span>
          <button
            type="button"
            onClick={copy}
            title={copied ? 'Copied' : 'Copy profile link'}
            aria-label={copied ? 'Copied' : 'Copy profile link'}
            className="inline-flex size-7 shrink-0 items-center justify-center rounded-[7px] border border-[#D5DEFF] bg-white text-[#0167F6] hover:bg-[#E8EEFF] transition-colors cursor-pointer"
          >
            {copied ? <Check aria-hidden="true" className="size-3.5 text-[#0F7A55]" /> : <Copy aria-hidden="true" className="size-3.5" />}
          </button>
        </div>
      )}
      {error && <span role="alert" className="text-[13px] text-[#B42318]">{error}</span>}
    </section>
  );
}
