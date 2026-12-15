const env = require('../../config/env');

const DEFAULT_WELCOME =
  'Welcome to AlignGrad! Your campus profile has been pre-created so you can verify your skills, apply for jobs and internships, and showcase verified credentials to top recruiters.';

function escapeHtml(value) {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function getCandidateLoginUrl() {
  const base = String(env.CANDIDATE_PORTAL_URL || '').trim().replace(/\/+$/, '');
  if (!base) return '';
  return base.endsWith('/candidate/login') ? base : `${base}/candidate/login`;
}

/**
 * Builds the "Your AlignGrad Invitation" email containing the student's login email,
 * generated temporary password (monospace copy box), welcome note, and portal login link.
 */
function buildStudentInvitationEmail({ name, email, password, college, branch, welcomeMessage }) {
  const loginUrl = getCandidateLoginUrl();
  const safeName = String(name || 'Student').trim();
  const safeWelcome = String(welcomeMessage || '').trim() || DEFAULT_WELCOME;
  const subject = 'Your AlignGrad Invitation — Account Credentials Inside';

  const collegeLine = [college, branch].filter(Boolean).join(' · ');

  const text = [
    `Hi ${safeName},`,
    '',
    safeWelcome,
    collegeLine ? `\nCampus Profile: ${collegeLine}` : '',
    '',
    'Your AlignGrad Login Credentials:',
    `Email: ${email}`,
    `Password: ${password}`,
    loginUrl ? `\nLogin Portal: ${loginUrl}` : '',
    '',
    'For security, please change your password after signing in.',
    '',
    'Best regards,',
    'The AlignGrad Team'
  ]
    .filter((line) => line !== undefined)
    .join('\n');

  const ctaHtml = loginUrl
    ? `
              <table border="0" cellspacing="0" cellpadding="0" style="margin: 18px 0 24px 0;">
                <tr>
                  <td align="center" style="border-radius: 8px; background-color: #0167F6;">
                    <a href="${escapeHtml(loginUrl)}" target="_blank" style="display: inline-block; padding: 13px 28px; font-size: 14px; font-weight: 600; color: #ffffff; text-decoration: none; border-radius: 8px;">
                      Sign In to AlignGrad
                    </a>
                  </td>
                </tr>
              </table>
              <p style="font-size: 12px; color: #64748b; margin: 0 0 18px 0; word-break: break-all;">
                Direct portal link: <a href="${escapeHtml(loginUrl)}" style="color: #0167F6;">${escapeHtml(loginUrl)}</a>
              </p>`
    : '';

  const html = `
<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>${escapeHtml(subject)}</title>
</head>
<body style="margin: 0; padding: 0; background-color: #F4F6FE; font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; color: #1e293b; line-height: 1.6;">
  <table width="100%" border="0" cellspacing="0" cellpadding="0" style="background-color: #F4F6FE; padding: 40px 15px;">
    <tr>
      <td align="center">
        <table width="100%" border="0" cellspacing="0" cellpadding="0" style="max-width: 580px; background-color: #ffffff; border-radius: 12px; border: 1px solid #e2e8f0; overflow: hidden;">
          <tr>
            <td style="background-color: #0E1B3D; padding: 28px 36px; text-align: left;">
              <span style="display: inline-block; font-size: 22px; font-weight: 700; color: #ffffff; letter-spacing: -0.5px;">
                Align<span style="color: #6378F9;">Grad</span>
              </span>
              <span style="display: block; font-size: 11px; text-transform: uppercase; letter-spacing: 1px; color: #cbd5e1; margin-top: 4px; font-weight: 600;">
                Student Portal Invitation
              </span>
            </td>
          </tr>
          <tr>
            <td style="padding: 36px 36px 28px 36px;">
              <h1 style="font-size: 20px; font-weight: 700; color: #0E1B3D; margin: 0 0 14px 0;">
                Welcome to AlignGrad, ${escapeHtml(safeName)}!
              </h1>
              <p style="font-size: 14px; color: #334155; margin: 0 0 14px 0;">
                ${escapeHtml(safeWelcome)}
              </p>
              ${collegeLine ? `<p style="font-size: 13px; color: #475569; margin: 0 0 18px 0;"><strong>Campus details:</strong> ${escapeHtml(collegeLine)}</p>` : ''}
              <div style="background-color: #F8FAFC; border: 1px solid #E2E8F0; border-radius: 10px; padding: 18px 20px; margin: 16px 0;">
                <p style="font-size: 12px; text-transform: uppercase; letter-spacing: 0.06em; color: #64748B; font-weight: 700; margin: 0 0 10px 0;">
                  Your Login Credentials
                </p>
                <p style="font-size: 14px; color: #0F172A; margin: 0 0 8px 0;">
                  <strong>Email:</strong> ${escapeHtml(email)}
                </p>
                <p style="font-size: 14px; color: #0F172A; margin: 0;">
                  <strong>Password:</strong>
                  <code style="display: inline-block; background-color: #EEF2FF; border: 1px solid #C7D2FE; color: #1E1B4B; padding: 3px 10px; border-radius: 6px; font-family: Consolas, Monaco, monospace; font-size: 14px; font-weight: 700; letter-spacing: 0.03em;">${escapeHtml(password)}</code>
                </p>
              </div>
              <p style="font-size: 12.5px; color: #64748b; margin: 0 0 8px 0;">
                Copy the password above to sign in. You can update your password anytime from Forgot Password or account settings.
              </p>
              ${ctaHtml}
              <p style="font-size: 13px; color: #64748b; margin: 0;">
                Best regards,<br>The AlignGrad Team
              </p>
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</body>
</html>`;

  return { subject, html, text, loginUrl };
}

module.exports = {
  DEFAULT_WELCOME,
  escapeHtml,
  getCandidateLoginUrl,
  buildStudentInvitationEmail
};
