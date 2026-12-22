const crypto = require('crypto');
const multer = require('multer');

const MAX_FILE_BYTES = 5 * 1024 * 1024; // 5 MB per KYC document
const MAX_OTHER_DOCS = 5;
const ALLOWED_MIME = new Set(['application/pdf', 'image/jpeg', 'image/jpg', 'image/png', 'image/webp']);

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: MAX_FILE_BYTES, files: 2 + MAX_OTHER_DOCS }
});

/** Strict magic-byte check for KYC documents (PDF, JPEG, PNG, WebP only). */
function isSafeKycBuffer(buffer, mimeType = '') {
  if (!buffer || buffer.length < 12) return false;
  const hex = buffer.toString('hex', 0, 4).toUpperCase();
  const normalizedMime = String(mimeType).toLowerCase().trim();
  if (normalizedMime && !ALLOWED_MIME.has(normalizedMime)) return false;

  if (hex === '25504446') return !normalizedMime || normalizedMime === 'application/pdf'; // %PDF
  if (hex === '89504E47') return !normalizedMime || normalizedMime === 'image/png'; // PNG
  if (hex.startsWith('FFD8FF')) return !normalizedMime || normalizedMime === 'image/jpeg' || normalizedMime === 'image/jpg'; // JPEG
  if (hex === '52494646' && buffer.toString('ascii', 8, 12) === 'WEBP') {
    return !normalizedMime || normalizedMime === 'image/webp';
  }
  return false;
}

function fileExtensionFor(file) {
  const hex = file.buffer.toString('hex', 0, 4).toUpperCase();
  if (hex === '25504446') return 'pdf';
  if (hex === '89504E47') return 'png';
  if (hex.startsWith('FFD8FF')) return 'jpg';
  if (hex === '52494646') return 'webp';
  return 'bin';
}

function buildPrivateKycKey(affiliateId, kind, file) {
  const ext = fileExtensionFor(file);
  const rand = crypto.randomBytes(6).toString('hex');
  return `kyc-affiliates/${affiliateId}/${kind}_${Date.now()}_${rand}.${ext}`;
}

function kycUploadMiddleware(req, res, next) {
  const handler = upload.fields([
    { name: 'panDoc', maxCount: 1 },
    { name: 'aadhaarDoc', maxCount: 1 },
    { name: 'otherDocs', maxCount: MAX_OTHER_DOCS }
  ]);
  handler(req, res, (err) => {
    if (!err) return next();
    if (err.code === 'LIMIT_FILE_SIZE') {
      return res.status(400).json({ error: 'Each KYC document must be 5 MB or smaller.' });
    }
    if (err.code === 'LIMIT_UNEXPECTED_FILE' || err.code === 'LIMIT_FILE_COUNT') {
      return res.status(400).json({ error: `Upload 1 PAN file, 1 Aadhaar file, and up to ${MAX_OTHER_DOCS} extra documents.` });
    }
    return res.status(400).json({ error: err.message || 'Invalid file upload.' });
  });
}

module.exports = {
  MAX_FILE_BYTES,
  MAX_OTHER_DOCS,
  isSafeKycBuffer,
  fileExtensionFor,
  buildPrivateKycKey,
  kycUploadMiddleware
};
