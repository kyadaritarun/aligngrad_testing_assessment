const env = require('../../config/env');

function escapeHtml(text) {
  return String(text || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#039;');
}

function mentorPortalUrl() {
  const base = (env.MENTOR_PORTAL_URL || env.CLIENT_URL || '').replace(/\/+$/, '');
  return base ? `${base}/requests` : '/requests';
}

function studentMentorsUrl() {
  const base = (env.CANDIDATE_PORTAL_URL || env.CLIENT_URL || '').replace(/\/+$/, '');
  return base ? `${base}/mentors` : '/mentors';
}

function buildMentorRequestReceivedEmail({ mentorName, studentName, studentEmail, topic, message }) {
  const portalUrl = mentorPortalUrl();
  const safeMentor = escapeHtml(mentorName || 'Mentor');
  const safeStudent = escapeHtml(studentName || 'A student');
  const safeEmail = escapeHtml(studentEmail || '');
  const safeTopic = escapeHtml(topic);
  const safeMsg = escapeHtml(message);

  return {
    subject: `New Mentorship Request from ${studentName || 'a Student'} — AlignGrad`,
    text: `Hello ${mentorName || 'Mentor'},\n\n${studentName || 'A student'}${studentEmail ? ` (${studentEmail})` : ''} has requested you as their mentor on AlignGrad.\n\nFocus Topic: ${topic}\nMessage: ${message}\n\nReview and respond in your Mentor Dashboard:\n${portalUrl}\n\nRegards,\nAlignGrad Team`,
    html: `
      <div style="font-family:Inter,Arial,sans-serif;max-width:600px;margin:0 auto;color:#0f172a;padding:24px;border:1px solid #e2e8f0;border-radius:16px;">
        <h2 style="color:#003527;margin-top:0;">New Student Mentorship Request</h2>
        <p>Hello <strong>${safeMentor}</strong>,</p>
        <p><strong>${safeStudent}</strong>${safeEmail ? ` (${safeEmail})` : ''} has requested to connect with you as their mentor on AlignGrad.</p>
        <div style="background:#f8fafc;border:1px solid #e2e8f0;border-radius:12px;padding:16px;margin:18px 0;">
          <div style="font-size:12px;font-weight:700;color:#475569;text-transform:uppercase;">Requested Topic</div>
          <div style="font-size:15px;font-weight:600;color:#003527;margin:4px 0 12px;">${safeTopic}</div>
          <div style="font-size:12px;font-weight:700;color:#475569;text-transform:uppercase;">Student Goal / Message</div>
          <div style="font-size:14px;color:#1e293b;margin-top:4px;white-space:pre-line;">${safeMsg}</div>
        </div>
        <p><a href="${escapeHtml(portalUrl)}" style="display:inline-block;background:#003527;color:#ffffff;padding:11px 20px;border-radius:10px;text-decoration:none;font-weight:600;">Review Request in Mentor Portal</a></p>
        <p style="font-size:12px;color:#64748b;margin-top:24px;">AlignGrad Recruitment &amp; Skill Systems</p>
      </div>
    `
  };
}

function buildMentorshipDecisionEmail({ studentName, mentorName, mentorProfession, action, topic, note }) {
  const url = studentMentorsUrl();
  const safeStudent = escapeHtml(studentName || 'Candidate');
  const safeMentor = escapeHtml(mentorName || 'Your Mentor');
  const safeProf = escapeHtml(mentorProfession || '');
  const safeTopic = escapeHtml(topic);
  const safeNote = escapeHtml(note || '');
  const accepted = action === 'ACCEPT';

  return {
    subject: accepted
      ? `${mentorName || 'A Mentor'} Accepted Your Mentorship Request — AlignGrad`
      : `Mentorship Request Update from ${mentorName || 'Mentor'} — AlignGrad`,
    text: `Hello ${studentName || 'Candidate'},\n\n${mentorName || 'Your Mentor'} (${mentorProfession || 'Mentor'}) has ${accepted ? 'accepted' : 'declined'} your mentorship request for "${topic}".\n${note ? `\nNote from mentor: ${note}\n` : ''}\nView details in AlignGrad:\n${url}\n\nRegards,\nAlignGrad Team`,
    html: `
      <div style="font-family:Inter,Arial,sans-serif;max-width:600px;margin:0 auto;color:#0f172a;padding:24px;border:1px solid #e2e8f0;border-radius:16px;">
        <h2 style="color:${accepted ? '#003527' : '#991b1b'};margin-top:0;">
          ${accepted ? 'Mentorship Request Accepted!' : 'Mentorship Request Update'}
        </h2>
        <p>Hello <strong>${safeStudent}</strong>,</p>
        <p><strong>${safeMentor}</strong>${safeProf ? ` (${safeProf})` : ''} has <strong>${accepted ? 'accepted' : 'declined'}</strong> your mentorship request for <strong>${safeTopic}</strong>.</p>
        ${safeNote ? `
          <div style="background:#f8fafc;border-left:4px solid ${accepted ? '#003527' : '#dc2626'};padding:14px 16px;border-radius:6px;margin:18px 0;">
            <div style="font-size:12px;font-weight:700;color:#475569;margin-bottom:4px;">Message from Mentor</div>
            <div style="font-size:14px;color:#0f172a;white-space:pre-line;">${safeNote}</div>
          </div>
        ` : ''}
        <p><a href="${escapeHtml(url)}" style="display:inline-block;background:#003527;color:#ffffff;padding:11px 20px;border-radius:10px;text-decoration:none;font-weight:600;">Open My Mentors</a></p>
        <p style="font-size:12px;color:#64748b;margin-top:24px;">AlignGrad Recruitment &amp; Skill Systems</p>
      </div>
    `
  };
}

module.exports = {
  buildMentorRequestReceivedEmail,
  buildMentorshipDecisionEmail
};
