function escapeHtml(text) {
  return String(text || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#039;');
}

function formatInr(paise) {
  return `₹${(Number(paise || 0) / 100).toLocaleString('en-IN', {
    minimumFractionDigits: paise % 100 === 0 ? 0 : 2,
    maximumFractionDigits: 2
  })}`;
}

function deriveBaseUrl({ candidatePortalUrl = '' }) {
  const fromEnv = (process.env.LANDING_PORTAL_URL || '').trim().replace(/\/+$/, '');
  if (fromEnv) return fromEnv;
  if (!candidatePortalUrl) return '';
  try {
    return new URL(candidatePortalUrl).origin;
  } catch {
    return '';
  }
}

function buildApprovalEmail({ name, affiliateCode, candidatePortalUrl = '' }) {
  const baseUrl = deriveBaseUrl({ candidatePortalUrl });
  const shareUrl = baseUrl ? `${baseUrl}/join?aff=${encodeURIComponent(affiliateCode)}` : `/join?aff=${affiliateCode}`;
  const dashboardUrl = baseUrl ? `${baseUrl}/affiliate/dashboard` : '/affiliate/dashboard';
  const safeName = escapeHtml(name || 'Partner');
  const safeCode = escapeHtml(affiliateCode);

  return {
    subject: 'Your AlignGrad Affiliate Application is Approved!',
    text: `Hi ${name || 'Partner'},\n\nCongratulations! Your AlignGrad Affiliate Partner account has been approved.\n\nPartner Code: ${affiliateCode}\nYour Unique Partner Link: ${shareUrl}\nPartner Dashboard: ${dashboardUrl}\n\nShare your link with students and recruiters—you earn commission on every paid plan they purchase.\n\nRegards,\nAlignGrad Team`,
    html: `
      <div style="font-family:Inter,Arial,sans-serif;max-width:600px;margin:0 auto;color:#0f172a;padding:24px;border:1px solid #e2e8f0;border-radius:16px;">
        <h2 style="color:#064e3b;margin-top:0;">Welcome to the AlignGrad Partner Program</h2>
        <p>Hi <strong>${safeName}</strong>,</p>
        <p>Your KYC verification has been approved! Your affiliate dashboard and unique partner link are now unlocked.</p>
        <div style="background:#f0fdf4;border:1px solid #bbf7d0;border-radius:12px;padding:16px;margin:20px 0;">
          <div style="font-size:12px;color:#166534;font-weight:600;">PARTNER CODE</div>
          <div style="font-size:18px;font-weight:700;font-family:monospace;color:#064e3b;margin-bottom:10px;">${safeCode}</div>
          <div style="font-size:12px;color:#166534;font-weight:600;">YOUR UNIQUE SHARE LINK</div>
          <div style="font-size:13px;word-break:break-all;color:#0f172a;">${escapeHtml(shareUrl)}</div>
        </div>
        <p><a href="${escapeHtml(dashboardUrl)}" style="display:inline-block;background:#064e3b;color:#ffffff;padding:10px 18px;border-radius:10px;text-decoration:none;font-weight:600;">Open Partner Dashboard</a></p>
        <p style="font-size:12px;color:#64748b;margin-top:24px;">AlignGrad Recruitment &amp; Skill Systems</p>
      </div>
    `
  };
}

function buildRejectionEmail({ name, reason }) {
  const safeName = escapeHtml(name || 'Partner');
  const safeReason = escapeHtml(reason || 'KYC documents or bank details could not be verified.');
  return {
    subject: 'Update on Your AlignGrad Affiliate Application',
    text: `Hi ${name || 'Partner'},\n\nUnfortunately, your AlignGrad Affiliate application could not be approved at this time.\n\nReason: ${reason}\n\nYou may submit an updated application with corrected documents.\n\nRegards,\nAlignGrad Team`,
    html: `
      <div style="font-family:Inter,Arial,sans-serif;max-width:600px;margin:0 auto;color:#0f172a;padding:24px;border:1px solid #e2e8f0;border-radius:16px;">
        <h2 style="color:#991b1b;margin-top:0;">Affiliate Application Update</h2>
        <p>Hi <strong>${safeName}</strong>,</p>
        <p>We reviewed your AlignGrad Affiliate Partner application and could not approve it yet.</p>
        <div style="background:#fef2f2;border:1px solid #fecaca;border-radius:12px;padding:14px;margin:18px 0;color:#991b1b;">
          <strong>Reason:</strong> ${safeReason}
        </div>
        <p>You can update your documents and re-submit via the Affiliate portal.</p>
        <p style="font-size:12px;color:#64748b;margin-top:24px;">AlignGrad Recruitment &amp; Skill Systems</p>
      </div>
    `
  };
}

function buildWithdrawalPaidEmail({ name, amountPaise, utrReference, adminNote }) {
  const amount = formatInr(amountPaise);
  const safeName = escapeHtml(name || 'Partner');
  const safeUtr = escapeHtml(utrReference);
  const safeNote = adminNote ? `<p><strong>Admin Note:</strong> ${escapeHtml(adminNote)}</p>` : '';

  return {
    subject: `AlignGrad Affiliate Payout of ${amount} Processed`,
    text: `Hi ${name || 'Partner'},\n\nYour affiliate withdrawal request of ${amount} has been paid to your registered bank account.\n\nUTR / Transaction Reference: ${utrReference}\n${adminNote ? `Note: ${adminNote}\n` : ''}\nRegards,\nAlignGrad Team`,
    html: `
      <div style="font-family:Inter,Arial,sans-serif;max-width:600px;margin:0 auto;color:#0f172a;padding:24px;border:1px solid #e2e8f0;border-radius:16px;">
        <h2 style="color:#064e3b;margin-top:0;">Affiliate Payout Completed</h2>
        <p>Hi <strong>${safeName}</strong>,</p>
        <p>Your withdrawal request of <strong>${amount}</strong> has been transferred to your bank account.</p>
        <div style="background:#f0fdf4;border:1px solid #bbf7d0;border-radius:12px;padding:14px;margin:18px 0;">
          <div style="font-size:12px;color:#166534;font-weight:600;">UTR / TRANSACTION REFERENCE</div>
          <div style="font-size:16px;font-weight:700;font-family:monospace;color:#064e3b;">${safeUtr}</div>
        </div>
        ${safeNote}
        <p style="font-size:12px;color:#64748b;margin-top:24px;">AlignGrad Recruitment &amp; Skill Systems</p>
      </div>
    `
  };
}

function buildWithdrawalRejectedEmail({ name, amountPaise, adminNote }) {
  const amount = formatInr(amountPaise);
  const safeName = escapeHtml(name || 'Partner');
  const safeNote = escapeHtml(adminNote || 'Bank transfer could not be processed.');

  return {
    subject: `AlignGrad Withdrawal Request (${amount}) Returned to Balance`,
    text: `Hi ${name || 'Partner'},\n\nYour affiliate withdrawal request of ${amount} was declined and the full amount has been returned to your available affiliate balance.\n\nReason: ${adminNote}\n\nRegards,\nAlignGrad Team`,
    html: `
      <div style="font-family:Inter,Arial,sans-serif;max-width:600px;margin:0 auto;color:#0f172a;padding:24px;border:1px solid #e2e8f0;border-radius:16px;">
        <h2 style="color:#991b1b;margin-top:0;">Withdrawal Request Declined</h2>
        <p>Hi <strong>${safeName}</strong>,</p>
        <p>Your withdrawal request of <strong>${amount}</strong> was declined and refunded back to your available affiliate wallet balance.</p>
        <div style="background:#fef2f2;border:1px solid #fecaca;border-radius:12px;padding:14px;margin:18px 0;color:#991b1b;">
          <strong>Reason:</strong> ${safeNote}
        </div>
        <p style="font-size:12px;color:#64748b;margin-top:24px;">AlignGrad Recruitment &amp; Skill Systems</p>
      </div>
    `
  };
}

module.exports = {
  buildApprovalEmail,
  buildRejectionEmail,
  buildWithdrawalPaidEmail,
  buildWithdrawalRejectedEmail
};
