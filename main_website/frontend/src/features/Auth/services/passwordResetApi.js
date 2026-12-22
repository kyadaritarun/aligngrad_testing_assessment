import { apiFetch } from '../../../services/apiClient';

/**
 * Requests a password reset link for the provided email address
 * @param {string} email 
 * @param {string} role - 'STUDENT' or 'RECRUITER'
 * @returns {Promise<{ success: boolean, message: string }>}
 */
export async function sendForgotPasswordRequest(email, role) {
  const endpoint = role === 'AFFILIATE' ? '/affiliates/forgot-password' : '/auth/forgot-password';
  const res = await apiFetch(endpoint, {
    method: 'POST',
    json: role === 'AFFILIATE'
      ? { email: email.trim().toLowerCase() }
      : { email: email.trim().toLowerCase(), role }
  });

  const data = await res.json();
  if (!res.ok) {
    const error = new Error(data.error || 'Failed to send reset link.');
    error.status = res.status;
    throw error;
  }

  return data;
}

/**
 * Submits the new password along with the reset token
 * @param {Object} params
 * @param {string} params.token
 * @param {string} params.password
 * @param {string} params.confirmPassword
 * @returns {Promise<{ success: boolean, message: string }>}
 */
export async function submitPasswordReset({ token, password, confirmPassword, role = 'STUDENT' }) {
  const endpoint = role === 'AFFILIATE' ? '/affiliates/reset-password' : '/auth/reset-password';
  const res = await apiFetch(endpoint, {
    method: 'POST',
    json: {
      token,
      password,
      confirmPassword
    }
  });

  const data = await res.json();
  if (!res.ok) {
    const error = new Error(data.error || 'Failed to reset password.');
    error.status = res.status;
    throw error;
  }

  return data;
}
