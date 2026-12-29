import { useState } from 'react';
import { BadgeCheck, Plus } from 'lucide-react';
import { apiFetch } from '../../../../services/apiClient';
import { analyzeSkillSearch, classifySkill, isKnownSkillOrKeyword } from '../../../../utils/skillMatcher';
import { LIMITS, cleanSkill, skillHasTest } from '../profileRules';
import { BODY, DANGER_OUTLINE, INK, MUTED, PRIMARY } from '../profileTheme';
import { Dialog, DialogFooter, Dropdown, ErrorBanner, Field, Spinner } from '../ui';
import { formatLongDate } from '../../../../utils/format';

const RATING_OPTIONS = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map((value) => ({ value, label: `${value}/10` }));

const MAX_SKILLS = 60;

/**
 * Manage skills: search from catalog (with typo & alias detection), validate unlisted skills,
 * self-rate soft skills (1-10), or add testable skills starting at 1/10 until verified by test.
 */
export default function SkillsDialog({
  skills,
  techSkills,
  proctorEnabled = false,
  token = '',
  lockedUntil = null,
  changeDays = 0,
  onSave,
  onClose
}) {
  const [list, setList] = useState(() => (skills || []).map((skill) => ({ ...skill })));
  const [query, setQuery] = useState('');
  const [note, setNote] = useState('');
  const [serverSuggestions, setServerSuggestions] = useState([]);
  const [checking, setChecking] = useState(false);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const has = (name) => list.some((skill) => skill.name.trim().toLowerCase() === name.trim().toLowerCase());
  const analysis = analyzeSkillSearch(query, list.map((s) => s.name));

  const appendSkill = (canonicalName, category = null) => {
    const clean = String(canonicalName || '').trim();
    if (!clean) return;
    if (has(clean)) {
      setNote(`${clean} is already added.`);
      return;
    }
    if (list.length >= MAX_SKILLS) {
      setNote(`You can add up to ${MAX_SKILLS} skills.`);
      return;
    }
    const categoryHint = category || classifySkill(clean, null, techSkills);
    const skillType = categoryHint;
    setQuery('');
    setNote('');
    setServerSuggestions([]);
    setList((prev) => [...prev, { name: clean, rating: 1, skillType }]);
  };

  const add = async (raw, { trusted = false } = {}) => {
    const name = cleanSkill(raw).trim();
    if (!name || checking || busy) return;
    if (has(name)) {
      setNote(`${name} is already added.`);
      return;
    }
    if (list.length >= MAX_SKILLS) {
      setNote(`You can add up to ${MAX_SKILLS} skills.`);
      return;
    }

    const resAnalysis = analyzeSkillSearch(name, list.map((s) => s.name));
    if (resAnalysis.isJunk) {
      setNote('Enter a real skill name (for example Java, SQL, Excel, or Communication).');
      return;
    }

    // Known skill / alias -> add canonical name immediately
    if (trusted || resAnalysis.exactMatch) {
      const target = resAnalysis.exactMatch?.skill || name;
      const cat = resAnalysis.exactMatch?.category || classifySkill(target);
      appendSkill(target, cat);
      return;
    }

    // Known technical or non-technical keyword (e.g. "B2B Cold Calling", "Rust Backend") without hitting AI
    if (isKnownSkillOrKeyword(name)) {
      appendSkill(name, classifySkill(name));
      return;
    }

    // Close typo match (e.g. "Jaha" -> "Java") -> guide candidate instead of saving typo
    if (resAnalysis.didYouMean) {
      setNote(`“${name}” looks like a typo for “${resAnalysis.didYouMean}”. Pick a matching skill below.`);
      return;
    }

    // Unlisted skill: verify against backend catalog / AI before adding
    if (token) {
      setChecking(true);
      setNote('');
      setServerSuggestions([]);
      try {
        const res = await apiFetch('/student/skills/validate', {
          method: 'POST',
          token,
          json: { skillName: name }
        });
        const data = await res.json().catch(() => null);
        if (res.ok && data) {
          if (!data.valid) {
            setNote(data.reason || `“${name}” does not look like a recognized skill.`);
            setServerSuggestions(Array.isArray(data.suggestions) ? data.suggestions : []);
            setChecking(false);
            return;
          }
          setChecking(false);
          appendSkill(data.normalized || name, data.category || null);
          return;
        }
        if (res.status !== 404) {
          setNote(data?.error || 'Could not verify that skill name. Pick from suggestions or try again.');
          setChecking(false);
          return;
        }
      } catch {
        setNote('Could not verify custom skill right now. Check spelling or pick a suggestion.');
        setChecking(false);
        return;
      } finally {
        setChecking(false);
      }
    }

    appendSkill(name);
  };

  const save = async () => {
    setBusy(true);
    setError('');
    const result = await onSave(list);
    if (!result.ok) {
      setError(result.error);
      setBusy(false);
    }
  };

  const combinedSuggestions = serverSuggestions.length > 0
    ? serverSuggestions
        .filter((s) => !has(s))
        .map((s) => {
          const cat = classifySkill(s);
          return { skill: s, type: cat === 'technical' ? 'technical' : 'non-technical', category: cat };
        })
    : analysis.matches;

  return (
    <Dialog
      title="Your skills"
      subtitle={`Technical skills (like Java, React, SQL) start at 1/10 and go up when you pass the test. Non-technical & soft skills (like Sales & Marketing, Communication) can be self-rated from 1 to 10.${changeDays > 0 ? ` You can change your skills once every ${changeDays} days; taking a test doesn’t count.` : ''}`}
      onClose={onClose}
      busy={busy || checking}
      width="max-w-[680px]"
      footer={<DialogFooter busy={busy} saveLabel="Save skills" onCancel={onClose} onSave={save} disabled={Boolean(lockedUntil) || checking} />}
    >
      {lockedUntil && (
        <p role="status" className="m-0 rounded-[12px] bg-[#FFF3E0] px-4 py-3 font-semibold text-[#8A3F06]">
          You changed your skills recently. You can change them again on {formatLongDate(lockedUntil)}. Taking a skill test still updates your scores.
        </p>
      )}
      <ErrorBanner message={error} />
      <Field id="skill-search" label="Add a skill" error={note} hint="Search skills or type a valid skill name (typos are flagged automatically).">
        <div className="flex gap-2">
          <input
            id="skill-search"
            data-autofocus
            value={query}
            maxLength={LIMITS.skill}
            disabled={checking || busy}
            onChange={(event) => {
              setNote('');
              setServerSuggestions([]);
              setQuery(cleanSkill(event.target.value));
            }}
            onKeyDown={(event) => {
              if (event.key === 'Enter') {
                event.preventDefault();
                if (analysis.exactMatch) {
                  void add(analysis.exactMatch.skill, { trusted: true });
                } else {
                  void add(query);
                }
              }
            }}
            placeholder="e.g. Java, SQL, Excel, Communication"
            aria-describedby={note ? 'skill-search-error' : 'skill-search-hint'}
            className="h-11 w-full min-w-0 rounded-[10px] border border-[#C9D1E3] bg-white px-3.5 text-[15px] text-[#0E1B3D] placeholder:text-[#6B7591] hover:border-[#9AA6C8] focus:border-[#0167F6] focus:outline-none focus:ring-[3px] focus:ring-[#0167F6]/15 disabled:bg-[#F4F6FE]"
          />
          <button type="button" onClick={() => void add(query)} disabled={!query.trim() || checking || busy} className={`${PRIMARY} h-11 shrink-0 px-4`}>
            {checking ? <Spinner className="size-4 text-white" /> : <Plus aria-hidden="true" className="size-4" />}
            {checking ? 'Checking…' : 'Add'}
          </button>
        </div>
      </Field>
      {combinedSuggestions.length > 0 && (
        <div className="-mt-2 flex flex-wrap items-center gap-1.5">
          {analysis.didYouMean || serverSuggestions.length > 0 ? (
            <span className={`mr-1 text-[12.5px] font-semibold ${MUTED}`}>Did you mean:</span>
          ) : null}
          {combinedSuggestions.map((item) => (
            <button
              key={item.skill}
              type="button"
              onClick={() => void add(item.skill, { trusted: true })}
              className="h-8 rounded-full border border-[#C9D1E3] bg-white px-3 text-[13px] font-semibold text-[#1B2B55] hover:border-[#0167F6] hover:text-[#0167F6]"
            >
              + {item.skill}
              {item.category === 'soft' && <span className={`ml-1 font-medium ${MUTED}`}>· soft skill</span>}
              {item.category === 'domain' && <span className={`ml-1 font-medium ${MUTED}`}>· non-technical</span>}
            </button>
          ))}
        </div>
      )}

      {list.length === 0 ? (
        <p className={`m-0 rounded-[12px] border border-dashed border-[#C9D1E3] bg-[#F4F6FE] p-4 text-center ${BODY}`}>No skills yet. Add the skills you want jobs and gigs to match.</p>
      ) : (
        <ul className="m-0 flex list-none flex-col divide-y divide-[#EEF0F6] rounded-[12px] border border-[#E1E5F2] p-0">
          {list.map((skill) => {
            const category = classifySkill(skill.name, skill, techSkills);
            const tested = skillHasTest(skill.name, techSkills, proctorEnabled, skill);
            const verified = Number(skill.verifiedRating) > 0;
            return (
              <li key={skill.name} className="flex flex-wrap items-center gap-x-3 gap-y-2 px-3.5 py-2.5">
                <span className={`min-w-0 flex-1 font-semibold ${INK}`}>
                  {skill.name}
                  {category === 'soft' && (
                    <span className="ml-2 inline-flex items-center rounded-full bg-[#F1F4FA] px-2 py-0.5 text-[11.5px] font-semibold text-[#475373]">
                      Soft skill
                    </span>
                  )}
                  {category === 'domain' && !tested && (
                    <span className="ml-2 inline-flex items-center rounded-full bg-[#F1F4FA] px-2 py-0.5 text-[11.5px] font-semibold text-[#475373]">
                      Non-technical
                    </span>
                  )}
                </span>
                {tested ? (
                  <span className="flex items-center gap-2">
                    <span className="rounded-[8px] bg-[#E8EEFF] px-2 py-0.5 text-[14px] font-bold text-[#0B3FA8]">{skill.rating || 1}/10</span>
                    {verified ? (
                      <span className="inline-flex items-center gap-1 rounded-full bg-[#E3F5EE] px-2.5 py-0.5 text-[13px] font-semibold text-[#0B5E41]">
                        <BadgeCheck aria-hidden="true" className="size-3.5" /> Verified
                      </span>
                    ) : (
                      <span className="rounded-full bg-[#FFF3E0] px-2.5 py-0.5 text-[13px] font-semibold text-[#8A3F06]">Take the test to verify</span>
                    )}
                  </span>
                ) : (
                  <span className={`flex items-center gap-2 text-[14px] ${BODY}`}>
                    Self-rating
                    <Dropdown
                      id={`skill-rating-${skill.name.replace(/[^\w-]/g, '_')}`}
                      ariaLabel={`Self-rating for ${skill.name}`}
                      size="sm"
                      className="w-[88px]"
                      value={skill.rating || 1}
                      options={RATING_OPTIONS}
                      onChange={(rating) => setList((prev) => prev.map((item) => (item.name === skill.name ? { ...item, rating } : item)))}
                    />
                  </span>
                )}
                <button type="button" aria-label={`Remove ${skill.name}`} onClick={() => setList((prev) => prev.filter((item) => item.name !== skill.name))} className={`${DANGER_OUTLINE} h-9 px-3 text-[14px]!`}>
                  Remove
                </button>
              </li>
            );
          })}
        </ul>
      )}
    </Dialog>
  );
}
