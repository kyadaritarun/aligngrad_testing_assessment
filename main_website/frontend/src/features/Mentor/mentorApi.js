import { apiFetch, userMessage } from '../../services/apiClient';
import { putFileToS3 } from '../../services/uploadService';

async function readJson(res, fallback = 'Request failed. Please try again.') {
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const err = new Error(userMessage({ message: data.error }, fallback));
    err.status = res.status;
    err.data = data;
    throw err;
  }
  return data;
}

export async function mentorSignup(payload) {
  const res = await apiFetch('/auth/signup', {
    method: 'POST',
    json: { ...payload, role: 'MENTOR' }
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok && !data.needsVerification) {
    const err = new Error(data.error || 'Failed to create mentor account.');
    err.status = res.status;
    err.data = data;
    throw err;
  }
  return data;
}

export async function mentorLogin({ email, password }) {
  const res = await apiFetch('/auth/login', {
    method: 'POST',
    json: {
      email: String(email || '').trim().toLowerCase(),
      password,
      role: 'MENTOR'
    }
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok && !data.needsVerification) {
    const err = new Error(data.error || 'Invalid credentials.');
    err.status = res.status;
    err.data = data;
    throw err;
  }
  return data;
}

export async function fetchMentorDashboard(token) {
  const res = await apiFetch('/mentors/me/dashboard', { token });
  return readJson(res, 'Could not load mentor dashboard.');
}

export async function saveMentorProfile(token, profile) {
  const res = await apiFetch('/mentors/me/profile', {
    token,
    method: 'PUT',
    json: profile
  });
  return readJson(res, 'Could not save mentor profile.');
}

export async function respondToMentorshipRequest(token, requestId, { action, note }) {
  const res = await apiFetch(`/mentors/requests/${encodeURIComponent(requestId)}/respond`, {
    token,
    method: 'PATCH',
    json: { action, note }
  });
  return readJson(res, 'Could not update mentorship request.');
}

export async function markMentorshipNotificationsRead(token, notificationIds = null) {
  const res = await apiFetch('/mentors/notifications/read', {
    token,
    method: 'POST',
    json: notificationIds ? { notificationIds } : {}
  });
  return readJson(res, 'Could not mark notifications read.');
}

export async function uploadMentorFile(token, file, fileType = 'doc') {
  const effectiveType = file.type || (fileType === 'image' ? 'image/png' : 'application/octet-stream');
  const reqRes = await apiFetch('/upload/request-url', {
    token,
    method: 'POST',
    json: {
      fileType,
      fileName: file.name,
      contentType: effectiveType
    }
  });
  const urlData = await readJson(reqRes, 'Could not prepare file upload.');
  const putRes = await putFileToS3(urlData.uploadUrl, file, effectiveType, token);
  if (!putRes.ok) {
    throw new Error('File upload failed. Check file format and size.');
  }
  return urlData.publicUrl;
}

// Student Portal APIs
export async function fetchMentorsDirectory(token, { search = '', topic = '', minExperience = 0, matchedOnly = false } = {}) {
  const params = new URLSearchParams();
  if (search.trim()) params.set('search', search.trim());
  if (topic.trim()) params.set('topic', topic.trim());
  if (Number(minExperience) > 0) params.set('minExperience', String(minExperience));
  if (matchedOnly) params.set('matchedOnly', 'true');
  const qs = params.toString();
  const res = await apiFetch(`/mentors/directory${qs ? `?${qs}` : ''}`, { token });
  return readJson(res, 'Could not load mentors directory.');
}

export async function fetchStudentMentorships(token) {
  const res = await apiFetch('/mentors/my-requests', { token });
  return readJson(res, 'Could not load your mentors.');
}

export async function sendMentorshipRequest(token, { mentorUserId, topic, message }) {
  const res = await apiFetch('/mentors/requests', {
    token,
    method: 'POST',
    json: { mentorUserId, topic, message }
  });
  return readJson(res, 'Could not send mentorship request.');
}

export async function withdrawMentorshipRequest(token, requestId) {
  const res = await apiFetch(`/mentors/requests/${encodeURIComponent(requestId)}/withdraw`, {
    token,
    method: 'PATCH'
  });
  return readJson(res, 'Could not withdraw mentorship request.');
}

const IMAGE_LIMIT_BYTES = 2 * 1024 * 1024;
const DOC_LIMIT_BYTES = 10 * 1024 * 1024;

export async function fetchMentorshipMessages(token, requestId, { after, before, limit } = {}) {
  const params = new URLSearchParams();
  if (after) params.set('after', after);
  if (before) params.set('before', before);
  if (limit) params.set('limit', String(limit));
  const qs = params.toString();
  const res = await apiFetch(
    `/mentors/requests/${encodeURIComponent(requestId)}/messages${qs ? `?${qs}` : ''}`,
    { token }
  );
  return readJson(res, 'Could not load mentorship chat messages.');
}

export async function sendMentorshipMessage(token, requestId, payload) {
  const res = await apiFetch(`/mentors/requests/${encodeURIComponent(requestId)}/messages`, {
    token,
    method: 'POST',
    json: payload
  });
  return readJson(res, 'Could not send message.');
}

export async function uploadMentorshipChatFile(token, file) {
  if (!file) throw new Error('Select a file to attach.');
  const isImage = /^image\//i.test(file.type || '');
  const maxBytes = isImage ? IMAGE_LIMIT_BYTES : DOC_LIMIT_BYTES;
  if (file.size > maxBytes) {
    throw new Error(isImage ? 'Images must be 2 MB or smaller.' : 'Files must be 10 MB or smaller.');
  }
  const normalized = file.type
    ? file
    : new File([file], file.name || 'attachment', { type: 'application/octet-stream' });
  return uploadMentorFile(token, normalized, isImage ? 'image' : 'doc');
}
