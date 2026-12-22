import React, { useState } from 'react';
import {
  Award,
  Briefcase,
  Check,
  Globe,
  GraduationCap,
  Plus,
  Sparkles,
  Trash2,
  Upload,
  User
} from 'lucide-react';
import { uploadMentorFile } from '../mentorApi';

const SUGGESTED_TOPICS = [
  'Career Roadmap',
  'Resume & Portfolio Review',
  'Mock Technical Interviews',
  'System Design',
  'DSA & Coding Prep',
  'Frontend / Full-Stack',
  'Data Science & AI/ML',
  'Cloud & DevOps',
  'Product & Leadership',
  'Higher Studies / Research'
];

const SESSION_FORMATS = ['1:1 Online', 'Weekly Check-ins', 'Async Chat + Call Review', 'Mock Interview Prep'];
const TARGET_AUDIENCE_OPTIONS = ['College Students', 'Fresh Graduates', 'Early Career (0-2 yrs)', 'Career Switchers'];

const EMPTY_EDU = { degree: '', fieldOfStudy: '', institution: '', startYear: '', endYear: '' };
const EMPTY_CERT = { title: '', issuer: '', year: '', credentialId: '', credentialUrl: '', attachmentUrl: '' };

export default function MentorProfileForm({
  value,
  onChange,
  mode = 'profile',
  token = null,
  fieldErrors = {},
  onClearError = null,
  onFieldBlur = null
}) {
  const [skillInput, setSkillInput] = useState('');
  const [topicInput, setTopicInput] = useState('');
  const [languageInput, setLanguageInput] = useState('');
  const [avatarFileName, setAvatarFileName] = useState('');
  const [uploadingAvatar, setUploadingAvatar] = useState(false);
  const [uploadingCertIndex, setUploadingCertIndex] = useState(null);
  const [uploadError, setUploadError] = useState('');

  const update = (key, nextVal) => {
    onChange({ ...value, [key]: nextVal });
    onClearError?.(key);
  };

  const toggleInList = (key, item) => {
    const curr = Array.isArray(value[key]) ? value[key] : [];
    const exists = curr.some((x) => x.toLowerCase() === item.toLowerCase());
    const next = exists ? curr.filter((x) => x.toLowerCase() !== item.toLowerCase()) : [...curr, item];
    update(key, next);
  };

  const addTag = (key, raw, reset) => {
    const clean = raw.trim();
    if (!clean) return;
    const curr = Array.isArray(value[key]) ? value[key] : [];
    if (!curr.some((x) => x.toLowerCase() === clean.toLowerCase())) {
      update(key, [...curr, clean]);
    }
    reset('');
  };

  const updateArrayItem = (key, idx, field, nextFieldVal) => {
    const list = [...(value[key] || [])];
    list[idx] = { ...list[idx], [field]: nextFieldVal };
    onChange({ ...value, [key]: list });
    onClearError?.(`${key}.${idx}.${field}`);
    onClearError?.(key);
  };

  const addArrayItem = (key, blank) => {
    update(key, [...(value[key] || []), { ...blank }]);
  };

  const removeArrayItem = (key, idx) => {
    onChange({
      ...value,
      [key]: (value[key] || []).filter((_, i) => i !== idx)
    });
    onClearError?.(key);
    onClearError?.(`${key}.*`);
  };

  const handleAvatarUpload = async (e) => {
    const file = e.target.files?.[0];
    if (!file || !token) return;
    setUploadError('');
    setUploadingAvatar(true);
    try {
      const publicUrl = await uploadMentorFile(token, file, 'image');
      setAvatarFileName(file.name);
      update('avatarUrl', publicUrl);
    } catch (err) {
      setUploadError(err.message || 'Could not upload photo.');
    } finally {
      setUploadingAvatar(false);
      e.target.value = '';
    }
  };

  const handleCertUpload = async (idx, e) => {
    const file = e.target.files?.[0];
    if (!file || !token) return;
    setUploadError('');
    setUploadingCertIndex(idx);
    try {
      const publicUrl = await uploadMentorFile(token, file, 'doc');
      updateArrayItem('certifications', idx, 'attachmentUrl', publicUrl);
    } catch (err) {
      setUploadError(err.message || 'Could not upload certificate file.');
    } finally {
      setUploadingCertIndex(null);
      e.target.value = '';
    }
  };

  const inputCls = (key) =>
    `w-full rounded-xl border px-3.5 py-2.5 text-sm text-on-surface placeholder:text-slate-400 focus:outline-none focus:ring-2 transition-colors ${
      fieldErrors[key]
        ? 'border-red-500 bg-red-500/[0.04] ring-2 ring-red-500/20 focus:border-red-500 focus:ring-red-500/30'
        : 'border-outline-variant bg-background focus:ring-primary/30 focus:border-primary'
    }`;

  const labelCls = (key) =>
    `block text-xs font-semibold mb-1.5 transition-colors ${
      fieldErrors[key] ? 'text-red-600 dark:text-red-400' : 'text-on-surface'
    }`;

  const errorText = (key) =>
    fieldErrors[key] ? (
      <p className="mt-1 text-xs font-medium text-red-600 dark:text-red-400">{fieldErrors[key]}</p>
    ) : null;

  return (
    <div className="space-y-6">
      {uploadError ? (
        <div className="rounded-xl border border-red-500/30 bg-red-500/10 p-3 text-xs text-red-700 dark:text-red-300">
          {uploadError}
        </div>
      ) : null}

      {/* Section 1: Basic Profile */}
      <section className="rounded-2xl bg-surface-container-lowest border border-outline-variant p-5 sm:p-6 space-y-4">
        <div className="flex items-center gap-2 font-bold text-heading text-base">
          <User className="w-4 h-4 text-primary" />
          <span>Basic Information</span>
        </div>

        <div className="grid sm:grid-cols-2 gap-4">
          {mode === 'profile' && token ? (
            <div className="sm:col-span-2" data-field-error="avatarUrl">
              <label className={labelCls('avatarUrl')}>
                Profile Photo <span className="text-red-500">*</span>{' '}
                <span className="text-slate-400 font-normal">(JPG, PNG, WebP)</span>
              </label>
              <div
                className={`flex flex-wrap items-center justify-between gap-3 rounded-xl border px-3.5 py-2.5 transition-colors ${
                  fieldErrors.avatarUrl
                    ? 'border-red-500 bg-red-500/[0.04] ring-2 ring-red-500/20'
                    : 'border-outline-variant bg-background'
                }`}
              >
                <div className="flex items-center gap-3 min-w-0">
                  <div className="w-10 h-10 rounded-full bg-primary/10 text-primary font-bold flex items-center justify-center overflow-hidden shrink-0 border border-outline-variant">
                    {value.avatarUrl ? (
                      <img src={value.avatarUrl} alt={value.name || 'Mentor'} className="w-full h-full object-cover" />
                    ) : (
                      <User className="w-4 h-4" />
                    )}
                  </div>
                  <div className="min-w-0">
                    <div className="text-sm text-on-surface truncate">
                      {uploadingAvatar
                        ? 'Uploading photo...'
                        : avatarFileName || (value.avatarUrl ? 'Profile photo uploaded' : 'No file chosen (.jpg, .png, .webp)')}
                    </div>
                    <div className="text-[11px] text-slate-400 truncate">
                      Shown on your Mentor dashboard and in the Student Mentors directory
                    </div>
                  </div>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  {value.avatarUrl ? (
                    <button
                      type="button"
                      onClick={() => {
                        setAvatarFileName('');
                        update('avatarUrl', '');
                      }}
                      className="px-3 py-1.5 rounded-lg border border-outline-variant text-xs font-semibold text-red-600 hover:bg-red-500/10 cursor-pointer"
                    >
                      Remove
                    </button>
                  ) : null}
                  <label className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-primary text-on-primary text-xs font-semibold cursor-pointer hover:opacity-95">
                    <Upload className="w-3.5 h-3.5" />
                    <span>{uploadingAvatar ? 'Uploading...' : value.avatarUrl ? 'Change Photo' : 'Choose File'}</span>
                    <input type="file" accept=".jpg,.jpeg,.png,.webp" className="hidden" onChange={handleAvatarUpload} />
                  </label>
                </div>
              </div>
              {errorText('avatarUrl')}
            </div>
          ) : null}
          <div data-field-error="name">
            <label className={labelCls('name')}>
              Full Name <span className="text-red-500">*</span>
            </label>
            <input
              type="text"
              value={value.name || ''}
              onChange={(e) => update('name', e.target.value)}
              onBlur={() => onFieldBlur?.('name')}
              placeholder="e.g., Dr. Vikram Mehta"
              className={inputCls('name')}
              aria-invalid={Boolean(fieldErrors.name)}
            />
            {errorText('name')}
          </div>

          <div data-field-error="headline">
            <label className={labelCls('headline')}>
              Headline <span className="text-slate-400 font-normal">(optional)</span>
            </label>
            <input
              type="text"
              value={value.headline || ''}
              onChange={(e) => update('headline', e.target.value)}
              placeholder="e.g., Principal Engineer · System Design Mentor"
              className={inputCls('headline')}
            />
          </div>

          <div data-field-error="phone">
            <label className={labelCls('phone')}>
              Phone Number <span className="text-slate-400 font-normal">(optional · shared with accepted mentees)</span>
            </label>
            <input
              type="tel"
              value={value.phone || ''}
              onChange={(e) => update('phone', e.target.value)}
              placeholder="+91 9876543210"
              className={inputCls('phone')}
            />
          </div>

          <div data-field-error="location">
            <label className={labelCls('location')}>
              City / Location <span className="text-slate-400 font-normal">(optional)</span>
            </label>
            <input
              type="text"
              value={value.location || ''}
              onChange={(e) => update('location', e.target.value)}
              placeholder="e.g., Bengaluru, India"
              className={inputCls('location')}
            />
          </div>
        </div>
      </section>

      {/* Section 2: Profession & Years of Experience */}
      <section className="rounded-2xl bg-surface-container-lowest border border-outline-variant p-5 sm:p-6 space-y-4">
        <div className="flex items-center gap-2 font-bold text-heading text-base">
          <Briefcase className="w-4 h-4 text-primary" />
          <span>Profession & Experience</span>
        </div>

        <div className="grid sm:grid-cols-3 gap-4">
          <div data-field-error="profession">
            <label className={labelCls('profession')}>
              Current Profession / Title <span className="text-red-500">*</span>
            </label>
            <input
              type="text"
              value={value.profession || ''}
              onChange={(e) => update('profession', e.target.value)}
              onBlur={() => onFieldBlur?.('profession')}
              placeholder="e.g., Senior Software Engineer"
              className={inputCls('profession')}
              aria-invalid={Boolean(fieldErrors.profession)}
            />
            {errorText('profession')}
          </div>

          <div data-field-error="organization">
            <label className={labelCls('organization')}>
              Company / Organization <span className="text-slate-400 font-normal">(optional)</span>
            </label>
            <input
              type="text"
              value={value.organization || ''}
              onChange={(e) => update('organization', e.target.value)}
              placeholder="e.g., Google, TCS, Independent"
              className={inputCls('organization')}
            />
          </div>

          <div data-field-error="experienceYears">
            <label className={labelCls('experienceYears')}>
              Years of Experience <span className="text-red-500">*</span>
            </label>
            <input
              type="number"
              min={0}
              max={70}
              value={value.experienceYears ?? ''}
              onChange={(e) => update('experienceYears', e.target.value === '' ? '' : Number(e.target.value))}
              onBlur={() => onFieldBlur?.('experienceYears')}
              placeholder="e.g., 5"
              className={inputCls('experienceYears')}
              aria-invalid={Boolean(fieldErrors.experienceYears)}
            />
            {errorText('experienceYears')}
          </div>
        </div>
      </section>

      {/* Section 3: Education */}
      <section
        data-field-error="education"
        className={`rounded-2xl bg-surface-container-lowest border p-5 sm:p-6 space-y-4 transition-colors ${
          fieldErrors.education ? 'border-red-500 ring-2 ring-red-500/20' : 'border-outline-variant'
        }`}
      >
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 font-bold text-heading text-base">
            <GraduationCap className={`w-4 h-4 ${fieldErrors.education ? 'text-red-500' : 'text-primary'}`} />
            <span className={fieldErrors.education ? 'text-red-600 dark:text-red-400' : ''}>
              Education <span className="text-red-500">*</span>
            </span>
          </div>
          <button
            type="button"
            onClick={() => addArrayItem('education', EMPTY_EDU)}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-primary/10 text-primary text-xs font-semibold hover:bg-primary/15 cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Add Education</span>
          </button>
        </div>

        {(value.education || []).length === 0 ? (
          <p className={`text-xs ${fieldErrors.education ? 'font-medium text-red-600 dark:text-red-400' : 'text-slate-500'}`}>
            {fieldErrors.education || 'No education entries added yet. Click "Add Education" above.'}
          </p>
        ) : (
          <div className="space-y-3">
            {(value.education || []).map((edu, idx) => {
              const degreeKey = `education.${idx}.degree`;
              const instKey = `education.${idx}.institution`;
              const rowHasErr = Boolean(fieldErrors[degreeKey] || fieldErrors[instKey]);
              return (
                <div
                  key={idx}
                  className={`rounded-xl border p-4 space-y-3 transition-colors ${
                    rowHasErr
                      ? 'border-red-500/60 bg-red-500/[0.02]'
                      : 'border-outline-variant bg-background/60'
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <span className={`text-xs font-semibold ${rowHasErr ? 'text-red-600 dark:text-red-400' : 'text-slate-500'}`}>
                      Education #{idx + 1}
                    </span>
                    <button
                      type="button"
                      onClick={() => removeArrayItem('education', idx)}
                      className="text-red-500 hover:text-red-600 p-1 cursor-pointer"
                      aria-label="Remove education"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                  <div className="grid sm:grid-cols-2 gap-3">
                    <div data-field-error={degreeKey}>
                      <label className={labelCls(degreeKey)}>
                        Degree <span className="text-red-500">*</span>
                      </label>
                      <input
                        type="text"
                        value={edu.degree || ''}
                        onChange={(e) => updateArrayItem('education', idx, 'degree', e.target.value)}
                        onBlur={() => onFieldBlur?.(degreeKey)}
                        placeholder="Degree (e.g., B.Tech, MBA, PhD)"
                        className={inputCls(degreeKey)}
                        aria-invalid={Boolean(fieldErrors[degreeKey])}
                      />
                      {errorText(degreeKey)}
                    </div>
                    <div>
                      <label className={labelCls(`education.${idx}.fieldOfStudy`)}>
                        Field of Study <span className="text-slate-400 font-normal">(optional)</span>
                      </label>
                      <input
                        type="text"
                        value={edu.fieldOfStudy || ''}
                        onChange={(e) => updateArrayItem('education', idx, 'fieldOfStudy', e.target.value)}
                        placeholder="Field of Study (e.g., Computer Science)"
                        className={inputCls(`education.${idx}.fieldOfStudy`)}
                      />
                    </div>
                    <div data-field-error={instKey}>
                      <label className={labelCls(instKey)}>
                        University / Institute <span className="text-red-500">*</span>
                      </label>
                      <input
                        type="text"
                        value={edu.institution || ''}
                        onChange={(e) => updateArrayItem('education', idx, 'institution', e.target.value)}
                        onBlur={() => onFieldBlur?.(instKey)}
                        placeholder="University / Institute"
                        className={inputCls(instKey)}
                        aria-invalid={Boolean(fieldErrors[instKey])}
                      />
                      {errorText(instKey)}
                    </div>
                    <div>
                      <label className="block text-xs font-semibold mb-1.5 text-on-surface">
                        Years <span className="text-slate-400 font-normal">(optional)</span>
                      </label>
                      <div className="grid grid-cols-2 gap-2">
                        <input
                          type="text"
                          value={edu.startYear || ''}
                          onChange={(e) => updateArrayItem('education', idx, 'startYear', e.target.value)}
                          placeholder="Start Year"
                          className={inputCls(`education.${idx}.startYear`)}
                        />
                        <input
                          type="text"
                          value={edu.endYear || ''}
                          onChange={(e) => updateArrayItem('education', idx, 'endYear', e.target.value)}
                          placeholder="End Year"
                          className={inputCls(`education.${idx}.endYear`)}
                        />
                      </div>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* Section 4: Mentorship Details & Focus */}
      <section className="rounded-2xl bg-surface-container-lowest border border-outline-variant p-5 sm:p-6 space-y-4">
        <div className="flex items-center gap-2 font-bold text-heading text-base">
          <Sparkles className="w-4 h-4 text-primary" />
          <span>Mentorship Focus & Availability</span>
        </div>

        <div
          data-field-error="mentorshipTopics"
          className={`rounded-xl p-3 transition-colors ${
            fieldErrors.mentorshipTopics ? 'border border-red-500 bg-red-500/[0.04] ring-2 ring-red-500/20' : ''
          }`}
        >
          <label className={labelCls('mentorshipTopics')}>
            Mentorship Topics <span className="text-red-500">*</span> (Click to select or add custom)
          </label>
          <div className="flex flex-wrap gap-2 mb-2.5">
            {SUGGESTED_TOPICS.map((topic) => {
              const selected = (value.mentorshipTopics || []).some(
                (t) => t.toLowerCase() === topic.toLowerCase()
              );
              return (
                <button
                  key={topic}
                  type="button"
                  onClick={() => toggleInList('mentorshipTopics', topic)}
                  className={`inline-flex items-center gap-1 px-3 py-1.5 rounded-full text-xs font-semibold border transition-colors cursor-pointer ${
                    selected
                      ? 'bg-primary text-on-primary border-primary'
                      : 'bg-background text-on-surface border-outline-variant hover:border-primary/50'
                  }`}
                >
                  {selected ? <Check className="w-3 h-3" /> : null}
                  <span>{topic}</span>
                </button>
              );
            })}
          </div>

          <div className="flex gap-2">
            <input
              type="text"
              value={topicInput}
              onChange={(e) => setTopicInput(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault();
                  addTag('mentorshipTopics', topicInput, setTopicInput);
                }
              }}
              placeholder="Add custom topic (press Enter)"
              className={inputCls('mentorshipTopics')}
            />
            <button
              type="button"
              onClick={() => addTag('mentorshipTopics', topicInput, setTopicInput)}
              className="px-4 py-2 rounded-xl bg-surface-container border border-outline-variant text-xs font-semibold cursor-pointer shrink-0"
            >
              Add
            </button>
          </div>
          {errorText('mentorshipTopics')}
          {(value.mentorshipTopics || []).filter(
            (t) => !SUGGESTED_TOPICS.some((s) => s.toLowerCase() === t.toLowerCase())
          ).length > 0 ? (
            <div className="flex flex-wrap gap-2 mt-2">
              {(value.mentorshipTopics || [])
                .filter((t) => !SUGGESTED_TOPICS.some((s) => s.toLowerCase() === t.toLowerCase()))
                .map((custom) => (
                  <button
                    key={custom}
                    type="button"
                    onClick={() => toggleInList('mentorshipTopics', custom)}
                    className="inline-flex items-center gap-1 px-3 py-1 rounded-full text-xs font-semibold bg-primary text-on-primary cursor-pointer"
                  >
                    <span>{custom}</span>
                    <span>×</span>
                  </button>
                ))}
            </div>
          ) : null}
        </div>

        <div data-field-error="mentorshipBio">
          <label className={labelCls('mentorshipBio')}>
            About Your Mentorship Approach <span className="text-red-500">*</span>
          </label>
          <textarea
            rows={3}
            value={value.mentorshipBio || ''}
            onChange={(e) => update('mentorshipBio', e.target.value)}
            onBlur={() => onFieldBlur?.('mentorshipBio')}
            placeholder="Describe how you guide students, what outcomes they can expect, and how sessions work (at least 10 characters)..."
            className={inputCls('mentorshipBio')}
            aria-invalid={Boolean(fieldErrors.mentorshipBio)}
          />
          {errorText('mentorshipBio')}
        </div>

        <div className="grid sm:grid-cols-3 gap-4">
          <div>
            <label className={labelCls('sessionFormat')}>Session Format</label>
            <select
              value={value.sessionFormat || '1:1 Online'}
              onChange={(e) => update('sessionFormat', e.target.value)}
              className={inputCls('sessionFormat')}
            >
              {SESSION_FORMATS.map((fmt) => (
                <option key={fmt} value={fmt}>
                  {fmt}
                </option>
              ))}
            </select>
          </div>

          <div data-field-error="maxMentees">
            <label className={labelCls('maxMentees')}>Max Active Mentees</label>
            <input
              type="number"
              min={1}
              max={50}
              value={value.maxMentees ?? 5}
              onChange={(e) => update('maxMentees', e.target.value === '' ? '' : Number(e.target.value))}
              onBlur={() => onFieldBlur?.('maxMentees')}
              className={inputCls('maxMentees')}
              aria-invalid={Boolean(fieldErrors.maxMentees)}
            />
            {errorText('maxMentees')}
          </div>

          <div className="flex items-end pb-1">
            <label className="inline-flex items-center gap-2.5 text-xs font-semibold cursor-pointer">
              <input
                type="checkbox"
                checked={value.acceptingRequests !== false}
                onChange={(e) => update('acceptingRequests', e.target.checked)}
                className="w-4 h-4 accent-primary"
              />
              <span>Accepting new student requests</span>
            </label>
          </div>
        </div>

        <div>
          <label className={labelCls('targetAudience')}>Who You Mentor</label>
          <div className="flex flex-wrap gap-2">
            {TARGET_AUDIENCE_OPTIONS.map((aud) => {
              const selected = (value.targetAudience || []).includes(aud);
              return (
                <button
                  key={aud}
                  type="button"
                  onClick={() => toggleInList('targetAudience', aud)}
                  className={`px-3 py-1.5 rounded-full text-xs font-semibold border cursor-pointer transition-colors ${
                    selected
                      ? 'bg-primary text-on-primary border-primary'
                      : 'bg-background text-on-surface border-outline-variant'
                  }`}
                >
                  {aud}
                </button>
              );
            })}
          </div>
        </div>
      </section>

      {/* Section 5: Certifications */}
      <section className="rounded-2xl bg-surface-container-lowest border border-outline-variant p-5 sm:p-6 space-y-4">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 font-bold text-heading text-base">
            <Award className="w-4 h-4 text-primary" />
            <span>Certifications & Credentials</span>
          </div>
          <button
            type="button"
            onClick={() => addArrayItem('certifications', EMPTY_CERT)}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-primary/10 text-primary text-xs font-semibold hover:bg-primary/15 cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Add Certification</span>
          </button>
        </div>

        {(value.certifications || []).length === 0 ? (
          <p className="text-xs text-slate-500">Add certifications, licenses, or awards to boost student trust.</p>
        ) : (
          <div className="space-y-3">
            {(value.certifications || []).map((cert, idx) => {
              const titleKey = `certifications.${idx}.title`;
              const issuerKey = `certifications.${idx}.issuer`;
              const urlKey = `certifications.${idx}.credentialUrl`;
              const certErr = Boolean(fieldErrors[titleKey] || fieldErrors[issuerKey] || fieldErrors[urlKey]);
              return (
                <div
                  key={idx}
                  className={`rounded-xl border p-4 space-y-3 transition-colors ${
                    certErr
                      ? 'border-red-500/60 bg-red-500/[0.02]'
                      : 'border-outline-variant bg-background/60'
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <span className={`text-xs font-semibold ${certErr ? 'text-red-600 dark:text-red-400' : 'text-slate-500'}`}>
                      Certification #{idx + 1}
                    </span>
                    <button
                      type="button"
                      onClick={() => removeArrayItem('certifications', idx)}
                      className="text-red-500 hover:text-red-600 p-1 cursor-pointer"
                      aria-label="Remove certification"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                  <div className="grid sm:grid-cols-2 gap-3">
                    <div data-field-error={titleKey}>
                      <label className={labelCls(titleKey)}>
                        Certification Name <span className="text-red-500">*</span>
                      </label>
                      <input
                        type="text"
                        value={cert.title || ''}
                        onChange={(e) => updateArrayItem('certifications', idx, 'title', e.target.value)}
                        onBlur={() => onFieldBlur?.(titleKey)}
                        placeholder="Certification Name (e.g., AWS Solutions Architect)"
                        className={inputCls(titleKey)}
                        aria-invalid={Boolean(fieldErrors[titleKey])}
                      />
                      {errorText(titleKey)}
                    </div>
                    <div data-field-error={issuerKey}>
                      <label className={labelCls(issuerKey)}>
                        Issuing Organization <span className="text-red-500">*</span>
                      </label>
                      <input
                        type="text"
                        value={cert.issuer || ''}
                        onChange={(e) => updateArrayItem('certifications', idx, 'issuer', e.target.value)}
                        onBlur={() => onFieldBlur?.(issuerKey)}
                        placeholder="Issuing Organization (e.g., Amazon, Coursera)"
                        className={inputCls(issuerKey)}
                        aria-invalid={Boolean(fieldErrors[issuerKey])}
                      />
                      {errorText(issuerKey)}
                    </div>
                    <div>
                      <label className="block text-xs font-semibold mb-1.5 text-on-surface">
                        Year <span className="text-slate-400 font-normal">(optional)</span>
                      </label>
                      <input
                        type="text"
                        value={cert.year || ''}
                        onChange={(e) => updateArrayItem('certifications', idx, 'year', e.target.value)}
                        placeholder="Year (e.g., 2024)"
                        className={inputCls(`certifications.${idx}.year`)}
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold mb-1.5 text-on-surface">
                        Credential ID <span className="text-slate-400 font-normal">(optional)</span>
                      </label>
                      <input
                        type="text"
                        value={cert.credentialId || ''}
                        onChange={(e) => updateArrayItem('certifications', idx, 'credentialId', e.target.value)}
                        placeholder="Credential ID (optional)"
                        className={inputCls(`certifications.${idx}.credentialId`)}
                      />
                    </div>
                    <div data-field-error={urlKey} className="sm:col-span-2">
                      <label className={labelCls(urlKey)}>
                        Credential Verification URL <span className="text-slate-400 font-normal">(optional)</span>
                      </label>
                      <input
                        type="url"
                        value={cert.credentialUrl || ''}
                        onChange={(e) => updateArrayItem('certifications', idx, 'credentialUrl', e.target.value)}
                        onBlur={() => onFieldBlur?.(urlKey)}
                        placeholder="https://www.credly.com/badges/..."
                        className={inputCls(urlKey)}
                        aria-invalid={Boolean(fieldErrors[urlKey])}
                      />
                      {errorText(urlKey)}
                    </div>
                  </div>
                {mode === 'profile' && token ? (
                  <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                    <label className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-surface-container border border-outline-variant text-xs font-semibold cursor-pointer hover:border-primary">
                      <Upload className="w-3.5 h-3.5 text-primary" />
                      <span>
                        {uploadingCertIndex === idx
                          ? 'Uploading...'
                          : cert.attachmentUrl
                            ? 'Replace Certificate File'
                            : 'Upload Certificate PDF/Image'}
                      </span>
                      <input
                        type="file"
                        accept=".pdf,.jpg,.jpeg,.png,.webp"
                        className="hidden"
                        onChange={(e) => handleCertUpload(idx, e)}
                      />
                    </label>
                    {cert.attachmentUrl ? (
                      <a
                        href={cert.attachmentUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="text-xs font-semibold text-primary hover:underline"
                      >
                        View Uploaded File
                      </a>
                    ) : null}
                  </div>
                ) : null}
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* Section 6: Skills, Languages & Links */}
      <section className="rounded-2xl bg-surface-container-lowest border border-outline-variant p-5 sm:p-6 space-y-4">
        <div className="flex items-center gap-2 font-bold text-heading text-base">
          <Globe className="w-4 h-4 text-primary" />
          <span>Skills, Languages & Social Profiles</span>
        </div>

        {/* Skills */}
        <div>
          <label className={labelCls('skills')}>
            Core Expertise Skills <span className="text-slate-400 font-normal">(optional)</span>
          </label>
          <div className="flex gap-2">
            <input
              type="text"
              value={skillInput}
              onChange={(e) => setSkillInput(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault();
                  addTag('skills', skillInput, setSkillInput);
                }
              }}
              placeholder="e.g., React, Node.js, SQL, Product Strategy (press Enter)"
              className={inputCls('skills')}
            />
            <button
              type="button"
              onClick={() => addTag('skills', skillInput, setSkillInput)}
              className="px-4 py-2 rounded-xl bg-surface-container border border-outline-variant text-xs font-semibold cursor-pointer shrink-0"
            >
              Add
            </button>
          </div>
          {(value.skills || []).length > 0 ? (
            <div className="flex flex-wrap gap-2 mt-2.5">
              {(value.skills || []).map((sk) => (
                <button
                  key={sk}
                  type="button"
                  onClick={() => toggleInList('skills', sk)}
                  className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-surface-container border border-outline-variant text-xs font-semibold cursor-pointer hover:border-red-400"
                >
                  <span>{sk}</span>
                  <span className="text-slate-400">×</span>
                </button>
              ))}
            </div>
          ) : null}
        </div>

        {/* Languages */}
        <div>
          <label className={labelCls('languages')}>
            Languages Spoken <span className="text-slate-400 font-normal">(optional)</span>
          </label>
          <div className="flex gap-2">
            <input
              type="text"
              value={languageInput}
              onChange={(e) => setLanguageInput(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault();
                  addTag('languages', languageInput, setLanguageInput);
                }
              }}
              placeholder="e.g., English, Hindi, Telugu (press Enter)"
              className={inputCls('languages')}
            />
            <button
              type="button"
              onClick={() => addTag('languages', languageInput, setLanguageInput)}
              className="px-4 py-2 rounded-xl bg-surface-container border border-outline-variant text-xs font-semibold cursor-pointer shrink-0"
            >
              Add
            </button>
          </div>
          {(value.languages || []).length > 0 ? (
            <div className="flex flex-wrap gap-2 mt-2.5">
              {(value.languages || []).map((lang) => (
                <button
                  key={lang}
                  type="button"
                  onClick={() => toggleInList('languages', lang)}
                  className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-surface-container border border-outline-variant text-xs font-semibold cursor-pointer hover:border-red-400"
                >
                  <span>{lang}</span>
                  <span className="text-slate-400">×</span>
                </button>
              ))}
            </div>
          ) : null}
        </div>

        <div className="grid sm:grid-cols-2 gap-4 pt-1">
          <div data-field-error="linkedinUrl">
            <label className={labelCls('linkedinUrl')}>
              LinkedIn Profile URL <span className="text-slate-400 font-normal">(optional)</span>
            </label>
            <input
              type="url"
              value={value.linkedinUrl || ''}
              onChange={(e) => update('linkedinUrl', e.target.value)}
              onBlur={() => onFieldBlur?.('linkedinUrl')}
              placeholder="https://linkedin.com/in/your-handle"
              className={inputCls('linkedinUrl')}
              aria-invalid={Boolean(fieldErrors.linkedinUrl)}
            />
            {errorText('linkedinUrl')}
          </div>
          <div data-field-error="portfolioUrl">
            <label className={labelCls('portfolioUrl')}>
              Portfolio / Website / GitHub URL <span className="text-slate-400 font-normal">(optional)</span>
            </label>
            <input
              type="url"
              value={value.portfolioUrl || ''}
              onChange={(e) => update('portfolioUrl', e.target.value)}
              onBlur={() => onFieldBlur?.('portfolioUrl')}
              placeholder="https://github.com/your-handle"
              className={inputCls('portfolioUrl')}
              aria-invalid={Boolean(fieldErrors.portfolioUrl)}
            />
            {errorText('portfolioUrl')}
          </div>
        </div>
      </section>
    </div>
  );
}
