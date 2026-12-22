export function isValidHttpUrl(val) {
  const s = String(val || '').trim();
  if (!s) return true;
  return /^https?:\/\/[^\s/$.?#].[^\s]*$/i.test(s);
}

/**
 * Validates all Mentor profile fields (shared by Mentor Signup and Mentor Profile editor).
 * Returns a map of { [fieldKey]: errorMessage }.
 */
export function validateMentorProfileForm(profile = {}, { requireAvatar = false } = {}) {
  const errs = {};

  if (requireAvatar && !String(profile.avatarUrl || '').trim()) {
    errs.avatarUrl = 'Profile photo is required.';
  }

  if (String(profile.name || '').trim().length < 2) {
    errs.name = 'Full name is required (at least 2 characters).';
  }

  if (String(profile.profession || '').trim().length < 2) {
    errs.profession = 'Current profession / title is required.';
  }

  const rawExp = profile.experienceYears;
  if (rawExp === '' || rawExp === null || rawExp === undefined || Number.isNaN(Number(rawExp))) {
    errs.experienceYears = 'Years of experience is required.';
  } else if (Number(rawExp) < 0 || Number(rawExp) > 70) {
    errs.experienceYears = 'Enter valid years of experience (0–70).';
  }

  const eduList = Array.isArray(profile.education) ? profile.education : [];
  if (eduList.length === 0) {
    errs.education = 'Add at least one education entry.';
  } else {
    eduList.forEach((edu, idx) => {
      if (!String(edu?.degree || '').trim()) {
        errs[`education.${idx}.degree`] = 'Degree is required.';
      }
      if (!String(edu?.institution || '').trim()) {
        errs[`education.${idx}.institution`] = 'University / Institute is required.';
      }
    });
  }

  const topics = Array.isArray(profile.mentorshipTopics) ? profile.mentorshipTopics : [];
  if (topics.length === 0) {
    errs.mentorshipTopics = 'Select or add at least one mentorship topic.';
  }

  const bio = String(profile.mentorshipBio || '').trim();
  if (!bio) {
    errs.mentorshipBio = 'Describe your mentorship approach.';
  } else if (bio.length < 10) {
    errs.mentorshipBio = 'Mentorship approach must be at least 10 characters.';
  }

  const certs = Array.isArray(profile.certifications) ? profile.certifications : [];
  certs.forEach((cert, idx) => {
    if (!String(cert?.title || '').trim()) {
      errs[`certifications.${idx}.title`] = 'Certification name is required.';
    }
    if (!String(cert?.issuer || '').trim()) {
      errs[`certifications.${idx}.issuer`] = 'Issuing organization is required.';
    }
    if (String(cert?.credentialUrl || '').trim() && !isValidHttpUrl(cert.credentialUrl)) {
      errs[`certifications.${idx}.credentialUrl`] = 'Enter a valid http(s) verification URL.';
    }
  });

  if (String(profile.linkedinUrl || '').trim() && !isValidHttpUrl(profile.linkedinUrl)) {
    errs.linkedinUrl = 'Enter a valid http(s) LinkedIn profile URL.';
  }

  if (String(profile.portfolioUrl || '').trim() && !isValidHttpUrl(profile.portfolioUrl)) {
    errs.portfolioUrl = 'Enter a valid http(s) portfolio URL.';
  }

  const maxMentees = profile.maxMentees;
  if (maxMentees === '' || maxMentees === null || maxMentees === undefined || Number.isNaN(Number(maxMentees))) {
    errs.maxMentees = 'Max active mentees is required.';
  } else if (Number(maxMentees) < 1 || Number(maxMentees) > 50) {
    errs.maxMentees = 'Max active mentees must be between 1 and 50.';
  }

  return errs;
}

/**
 * Validates credentials + full Mentor profile for Mentor Account Signup.
 */
export function validateMentorSignupForm({ email, password, mentorDraft }) {
  const errs = {};

  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(email || '').trim())) {
    errs.email = 'Enter a valid email address.';
  }

  if (!password) {
    errs.password = 'Password is required.';
  } else if (password.length < 8) {
    errs.password = 'Password must be at least 8 characters.';
  } else if (/\s/.test(password)) {
    errs.password = 'Password cannot contain spaces.';
  }

  return {
    ...errs,
    ...validateMentorProfileForm(mentorDraft)
  };
}

/**
 * Validates a single Mentor field (for responsive inline onBlur checks).
 * Returns '' when valid or not checked individually, or an error string when invalid.
 */
export function validateSingleMentorField(key, { email, password, profile, requireAvatar = false }) {
  if (key === 'email') {
    return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(email || '').trim()) ? '' : 'Enter a valid email address.';
  }
  if (key === 'password') {
    if (!password) return 'Password is required.';
    if (password.length < 8) return 'Password must be at least 8 characters.';
    if (/\s/.test(password)) return 'Password cannot contain spaces.';
    return '';
  }

  const all = validateMentorProfileForm(profile || {}, { requireAvatar });
  return all[key] || '';
}

/**
 * Maps backend Zod validation errors ({ data: { details: [{ field, message }] } }) into fieldErrors.
 */
export function mapServerValidationErrors(err) {
  const mapped = {};
  const details = err?.data?.details;
  if (Array.isArray(details)) {
    for (const d of details) {
      if (!d?.field || !d?.message) continue;
      const cleanKey = String(d.field).replace(/^mentorProfile\./, '');
      if (cleanKey && !mapped[cleanKey]) {
        mapped[cleanKey] = d.message;
      }
    }
  }
  const msg = String(err?.message || '');
  if (!mapped.email && (err?.status === 409 || /email/i.test(msg))) {
    mapped.email = msg;
  }
  return mapped;
}

/**
 * Smoothly scrolls to and focuses the first invalid field wrapper matching fieldErrors.
 */
export function focusFirstFieldError(errors) {
  const keys = Object.keys(errors || {});
  if (keys.length === 0 || typeof document === 'undefined') return;

  const escaped = typeof CSS !== 'undefined' && typeof CSS.escape === 'function' ? CSS.escape(keys[0]) : keys[0];
  const node = document.querySelector(`[data-field-error="${escaped}"]`);
  if (!node) return;

  node.scrollIntoView({ behavior: 'smooth', block: 'center' });
  const focusable = node.matches('input, textarea, select')
    ? node
    : node.querySelector('input, textarea, select');
  if (focusable && typeof focusable.focus === 'function') {
    focusable.focus({ preventScroll: true });
  }
}

/**
 * Pure React state updater: clears either a single error key or a prefix ending in '.*'.
 */
export function removeFieldError(prev, key) {
  if (!key || !prev) return prev;
  if (key.endsWith('.*')) {
    const prefix = key.slice(0, -1);
    const next = {};
    for (const [k, v] of Object.entries(prev)) {
      if (!k.startsWith(prefix)) next[k] = v;
    }
    return next;
  }
  if (!prev[key]) return prev;
  const next = { ...prev };
  delete next[key];
  return next;
}

/**
 * Pure React state updater: runs single-field validation and updates/clears that key in errors.
 */
export function applySingleFieldError(prev, key, context) {
  const msg = validateSingleMentorField(key, context);
  if (!msg) return removeFieldError(prev, key);
  return { ...prev, [key]: msg };
}
