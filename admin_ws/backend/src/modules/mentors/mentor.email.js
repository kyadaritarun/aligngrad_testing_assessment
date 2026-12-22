function escapeHtml(text) {
  return String(text || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#039;');
}

function mentorPortalUrl(candidatePortalUrl = '') {
  const fromEnv = (process.env.MENTOR_PORTAL_URL || '').trim().replace(/\/+$/, '');
  if (fromEnv) return fromEnv;
  if (!candidatePortalUrl) return '';
  try {
    return `${new URL(candidatePortalUrl).origin}/mentor/login`;
  } catch {
    return '';
  }
}

function buildMentorApprovalEmail({ name, profession, candidatePortalUrl = '' }) {
  const safeName = escapeHtml(name || 'Mentor');
  const safeProf = escapeHtml(profession || 'Industry Mentor');
  const loginUrl = mentorPortalUrl(candidatePortalUrl);

  return {
    subject: 'Your AlignGrad Mentor Profile is Verified!',
    text: `Hi ${name || 'Mentor'},\n\nGreat news! Your AlignGrad Mentor profile (${profession || 'Industry Mentor'}) has been verified.\n\nStudents can now discover your profile and send mentorship requests directly to your Mentor Dashboard.\n${loginUrl ? `\nOpen Mentor Dashboard: ${loginUrl}\n` : ''}\nRegards,\nAlignGrad Team`,
    html: `
      <div style="font-family:Inter,Arial,sans-serif;max-width:600px;margin:0 auto;color:#0f172a;padding:24px;border:1px solid #e2e8f0;border-radius:16px;">
        <h2 style="color:#003527;margin-top:0;">Welcome, Verified AlignGrad Mentor</h2>
        <p>Hi <strong>${safeName}</strong>,</p>
        <p>Your mentor profile (<strong>${safeProf}</strong>) has been approved by our team.</p>
        <p>Your credentials, education, certifications, and mentorship topics are now live in the Student Mentors directory.</p>
        ${loginUrl ? `<p><a href="${escapeHtml(loginUrl)}" style="display:inline-block;background:#003527;color:#ffffff;padding:10px 18px;border-radius:10px;text-decoration:none;font-weight:600;">Open Mentor Dashboard</a></p>` : ''}
        <p style="font-size:12px;color:#64748b;margin-top:24px;">AlignGrad Recruitment &amp; Skill Systems</p>
      </div>
    `
  };
}

function buildMentorRejectionEmail({ name, reason }) {
  const safeName = escapeHtml(name || 'Mentor');
  const safeReason = escapeHtml(reason || 'Please review and update your mentor credentials.');

  return {
    subject: 'Update on Your AlignGrad Mentor Profile',
    text: `Hi ${name || 'Mentor'},\n\nYour AlignGrad Mentor profile could not be verified yet.\n\nReason: ${reason}\n\nYou can sign in to your Mentor Portal, update your credentials, and resubmit for verification.\n\nRegards,\nAlignGrad Team`,
    html: `
      <div style="font-family:Inter,Arial,sans-serif;max-width:600px;margin:0 auto;color:#0f172a;padding:24px;border:1px solid #e2e8f0;border-radius:16px;">
        <h2 style="color:#991b1b;margin-top:0;">Mentor Verification Update</h2>
        <p>Hi <strong>${safeName}</strong>,</p>
        <p>Before publishing your mentor profile in the student directory, we need one update:</p>
        <div style="background:#fef2f2;border:1px solid #fecaca;border-radius:12px;padding:14px;margin:18px 0;color:#991b1b;">
          <strong>Note:</strong> ${safeReason}
        </div>
        <p>Sign in to the Mentor Portal, edit your profile, and save to resubmit for review.</p>
        <p style="font-size:12px;color:#64748b;margin-top:24px;">AlignGrad Recruitment &amp; Skill Systems</p>
      </div>
    `
  };
}

module.exports = {
  buildMentorApprovalEmail,
  buildMentorRejectionEmail
};
