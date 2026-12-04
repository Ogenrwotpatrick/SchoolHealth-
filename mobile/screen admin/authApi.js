import { authApi } from '../services/api';

// Admins use the schoolhealth domain; staff use the school.ac.ug domain.
export const login = (identifier, password) => {
  const normalized = String(identifier || '').trim().toLowerCase();

  if (normalized === 'admin' || normalized.endsWith('@schoolhealth.com')) {
    return authApi.adminLogin(identifier, password);
  }

  return authApi.staffLogin(identifier, password);
};

export const requestPasswordReset = (email) => authApi.requestPasswordReset(email, 'staff');
export const verifyPasswordReset = (email, otp) => authApi.verifyPasswordReset(email, otp, 'staff');
export const completePasswordReset = ({ email, otp, newPassword, confirmPassword }) => authApi.completePasswordReset({
  identifier: email,
  otp,
  newPassword,
  confirmPassword,
  accountType: 'staff',
});
