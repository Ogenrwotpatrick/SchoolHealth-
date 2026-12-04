import Constants from 'expo-constants';
import { Platform } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';

const normalizeBaseUrl = (value) => {
  if (!value || !String(value).trim()) return null;

  const trimmed = String(value).trim();
  const withoutTrailingSlash = trimmed.replace(/\/+$/, '');

  if (!/^[a-z]+:\/\//i.test(withoutTrailingSlash)) {
    return `http://${withoutTrailingSlash}`;
  }

  return withoutTrailingSlash;
};

const dedupe = (items) => [...new Set(items.filter(Boolean))];

const getExpoDevelopmentHost = () => {
  const hostUri =
    Constants.expoConfig?.hostUri ||
    Constants.manifest2?.extra?.expoGo?.hostUri ||
    Constants.manifest?.debuggerHost ||
    null;

  if (!hostUri) return null;

  const host = String(hostUri).split(':')[0];
  if (!host || host === 'localhost' || host.startsWith('127.') || host === '10.0.2.2') return null;

  return `http://${host}:8084`;
};

const getConfiguredApiHost = () => {
  const value =
    process.env.EXPO_PUBLIC_API_BASE_URL ||
    process.env.EXPO_PUBLIC_API_URL ||
    Constants.expoConfig?.extra?.apiHost ||
    Constants.manifest2?.extra?.apiHost ||
    null;

  const normalized = normalizeBaseUrl(value);
  if (!normalized) return null;

  if (/^https?:\/\/(localhost|127\.0\.0\.1|10\.0\.2\.2)/i.test(normalized)) {
    return null;
  }

  return normalized;
};

const getCommonLanCandidates = () => {
  const candidates = [
    'http://10.0.2.2:8084',
    'http://10.0.2.2:8085',
    'http://localhost:8084',
    'http://localhost:8085',
    'http://127.0.0.1:8084',
    'http://127.0.0.1:8085',
    'http://10.160.1.52:8084',
    'http://10.160.1.52:8085',
    'http://10.210.2.173:8084',
    'http://10.210.2.173:8085',
    'http://192.168.1.10:8084',
    'http://192.168.0.10:8084',
    'http://192.168.43.1:8084',
    'http://192.168.8.1:8084',
    'http://192.168.12.1:8084',
    'http://172.20.10.2:8084',
    'http://172.16.0.2:8084',
    'http://192.168.137.1:8084',
  ];

  if (Platform.OS === 'android') {
    candidates.unshift('http://10.0.2.2:8084');
  }

  return dedupe(candidates);
};

let cachedApiBaseUrl = null;

async function resolveApiBaseUrl() {
  if (cachedApiBaseUrl) return cachedApiBaseUrl;

  const envUrl = getConfiguredApiHost();
  const storedHost = normalizeBaseUrl(await AsyncStorage.getItem('apiHost'));
  const configured = normalizeBaseUrl(Constants.expoConfig?.extra?.apiHost || Constants.manifest2?.extra?.apiHost);
  const expoDevelopmentHost = getExpoDevelopmentHost();

  const candidates = dedupe([
    envUrl,
    configured,
    storedHost,
    expoDevelopmentHost,
    ...getCommonLanCandidates(),
  ]);

  for (const candidate of candidates) {
    try {
      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), 1500);
      let response;
      try {
        response = await fetch(`${candidate}/health`, {
          method: 'GET',
          headers: { Accept: 'application/json' },
          signal: controller.signal,
        });
      } finally {
        clearTimeout(timeout);
      }

      const contentType = String(response.headers.get('content-type') || '');
      if (response.ok && contentType.toLowerCase().includes('application/json')) {
        const body = await response.clone().json().catch(() => null);
        if (body && body.ok === true) {
          cachedApiBaseUrl = candidate;
          await AsyncStorage.setItem('apiHost', candidate);
          return candidate;
        }
      }
    } catch (_error) {
      // Try the next candidate.
    }
  }

  cachedApiBaseUrl = null;
  await AsyncStorage.removeItem('apiHost');
  throw new Error(
    'Network error: Could not reach the school API at any configured address. ' +
    'Check that the backend is running and that this phone can reach the computer on the same network.',
  );
}

async function request(path, options = {}) {
  const method = String(options.method || 'GET').toUpperCase();
  const maxAttempts = method === 'GET' ? 3 : 1;

  for (let attempt = 1; attempt <= maxAttempts; attempt += 1) {
    let base = '';
    try {
      base = await resolveApiBaseUrl();
      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), 10000);
      let response;
      try {
        response = await fetch(`${base}${path}`, {
          ...options,
          signal: controller.signal,
          headers: { 'Content-Type': 'application/json', ...(options.headers || {}) },
        });
      } finally {
        clearTimeout(timeout);
      }

      const text = await response.text();
      let body = {};

      if (text) {
        try {
          body = JSON.parse(text);
        } catch (_jsonError) {
          body = { error: text };
        }
      }

      if (!response.ok) {
        const httpError = new Error(body.error || body.message || `Request failed with status ${response.status}.`);
        httpError.name = 'HttpRequestError';
        httpError.status = response.status;
        throw httpError;
      }

      return body;
    } catch (err) {
      if (err && err.name === 'HttpRequestError') throw err;
      if (err && err.message && err.message.startsWith('Network error:')) throw err;
      if (attempt >= maxAttempts) {
        const message = err && err.name === 'AbortError'
          ? `Network error: The school API at ${base} did not respond.`
          : `Network error: Could not connect to the school API at ${base} (${err && err.message ? err.message : "connection failed"}).`;
        const networkError = new Error(message);
        networkError.original = err;
        throw networkError;
      }

      // Retry safe reads after the cached endpoint has failed, allowing discovery to choose another host.
      await AsyncStorage.removeItem('apiHost');
      await new Promise((resolve) => setTimeout(resolve, attempt * 500));
    }
  }
}

export const authApi = {
  login: (admissionNo, password) => request('/auth/login', { method: 'POST', body: JSON.stringify({ admissionNo, password }) }),
  staffLogin: (identifier, password) => request('/auth/staff-login', { method: 'POST', body: JSON.stringify({ identifier, password }) }),
  adminLogin: (identifier, password) => request('/auth/admin-login', { method: 'POST', body: JSON.stringify({ identifier, password }) }),
  signup: (details) => request('/auth/signup', { method: 'POST', body: JSON.stringify(details) }),
  forgotPassword: (admissionNo) => request('/auth/forgot-password', {
    method: 'POST',
    body: JSON.stringify({ admissionNo }),
  }),
  requestPasswordReset: (identifier, accountType = 'student') => {
    const payload = accountType === 'staff'
      ? { email: identifier }
      : { admissionNo: identifier };

    const endpoint = accountType === 'staff' ? '/auth/request-password-reset' : '/auth/forgot-password';
    return request(endpoint, {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },
  verifyOtp: (admissionNo, otp) => request('/auth/verify-otp', {
    method: 'POST',
    body: JSON.stringify({ admissionNo, otp }),
  }),
  verifyPasswordReset: (identifier, otp, accountType = 'student') => {
    const payload = accountType === 'staff'
      ? { email: identifier, otp }
      : { admissionNo: identifier, otp };

    const endpoint = accountType === 'staff' ? '/auth/verify-password-reset' : '/auth/verify-otp';
    return request(endpoint, {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },
  resetPassword: ({ admissionNo, otp, newPassword, confirmPassword }) => request('/auth/reset-password', {
    method: 'POST',
    body: JSON.stringify({ admissionNo, otp, newPassword, confirmPassword }),
  }),
  completePasswordReset: ({ identifier, otp, newPassword, confirmPassword, accountType = 'student' }) => {
    const payload = accountType === 'staff'
      ? { email: identifier, otp, newPassword, confirmPassword }
      : { admissionNo: identifier, otp, newPassword, confirmPassword };

    const endpoint = accountType === 'staff' ? '/auth/complete-password-reset' : '/auth/reset-password';
    return request(endpoint, {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },
};

export const studentApi = {
  me: (token) => request('/student/me', { headers: { Authorization: `Bearer ${token}` } }),
  dashboard: (token) => request('/student/dashboard', { headers: { Authorization: `Bearer ${token}` } }),
  healthProfile: (token) => request('/student/health-profile', { headers: { Authorization: `Bearer ${token}` } }),
  allergies: (token) => request('/student/allergies', { headers: { Authorization: `Bearer ${token}` } }),
  immunisations: (token) => request('/student/immunisations', { headers: { Authorization: `Bearer ${token}` } }),
  clinicVisits: (token) => request('/student/clinic-visits', { headers: { Authorization: `Bearer ${token}` } }),
  referrals: (token) => request('/student/referrals', { headers: { Authorization: `Bearer ${token}` } }),
  examinations: (token) => request('/student/examinations', { headers: { Authorization: `Bearer ${token}` } }),
  notifications: (token) => request('/student/notifications', { headers: { Authorization: `Bearer ${token}` } }),
  dismissNotification: (token, id) => request(`/student/notifications/${id}/dismiss`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${token}` },
  }),
  dismissAllNotifications: (token) => request('/student/notifications/dismiss-all', {
    method: 'POST',
    headers: { Authorization: `Bearer ${token}` },
  }),
  emergencyContacts: (token) => request('/student/emergency-contacts', { headers: { Authorization: `Bearer ${token}` } }),
  addEmergencyContact: (token, payload) => request('/student/emergency-contacts', {
    method: 'POST',
    headers: { Authorization: `Bearer ${token}` },
    body: JSON.stringify(payload),
  }),
  updateEmergencyContact: (token, id, payload) => request(`/student/emergency-contacts/${id}`, {
    method: 'PUT',
    headers: { Authorization: `Bearer ${token}` },
    body: JSON.stringify(payload),
  }),
  deleteEmergencyContact: (token, id) => request(`/student/emergency-contacts/${id}`, {
    method: 'DELETE',
    headers: { Authorization: `Bearer ${token}` },
  }),
};

export const nurseApi = {
  dashboard: (token) => request('/nurse/dashboard', { headers: { Authorization: `Bearer ${token}` } }),
  students: (token) => request('/nurse/students', { headers: { Authorization: `Bearer ${token}` } }),
  saveAction: (token, payload) => request('/nurse/actions', {
    method: 'POST',
    headers: { Authorization: `Bearer ${token}` },
    body: JSON.stringify(payload),
  }),
};

export const headApi = {
  dashboard: (token) => request('/head/dashboard', { headers: { Authorization: `Bearer ${token}` } }),
  saveAction: (token, payload) => request('/head/actions', {
    method: 'POST',
    headers: { Authorization: `Bearer ${token}` },
    body: JSON.stringify(payload),
  }),
};

export const teacherApi = {
  dashboard: (token) => request('/teacher/dashboard', { headers: { Authorization: `Bearer ${token}` } }),
  students: (token) => request('/teacher/students', { headers: { Authorization: `Bearer ${token}` } }),
  emergencyAccess: (token, studentId) => request(`/teacher/students/${studentId}/emergency`, {
    headers: { Authorization: `Bearer ${token}` },
  }),
  saveAction: (token, payload) => request('/teacher/actions', {
    method: 'POST',
    headers: { Authorization: `Bearer ${token}` },
    body: JSON.stringify(payload),
  }),
};

export const matronApi = {
  dashboard: (token) => request('/matron/dashboard', { headers: { Authorization: `Bearer ${token}` } }),
  students: (token) => request('/matron/students', { headers: { Authorization: `Bearer ${token}` } }),
  learner: (token, id) => request(`/matron/learner/${id}`, { headers: { Authorization: `Bearer ${token}` } }),
  saveAction: (token, payload) => request('/matron/actions', {
    method: 'POST',
    headers: { Authorization: `Bearer ${token}` },
    body: JSON.stringify(payload),
  }),
};

export const adminApi = {
  registerStaff: (token, payload) => request('/admin/staff', {
    method: 'POST', headers: { Authorization: `Bearer ${token}` }, body: JSON.stringify(payload),
  }),
  staff: (token) => request('/admin/staff', { headers: { Authorization: `Bearer ${token}` } }),
  createStaff: (token, payload) => request('/admin/staff', {
    method: 'POST', headers: { Authorization: `Bearer ${token}` }, body: JSON.stringify(payload),
  }),
  updateStaff: (token, id, payload) => request(`/admin/staff/${id}`, {
    method: 'PATCH', headers: { Authorization: `Bearer ${token}` }, body: JSON.stringify(payload),
  }),
  setStaffStatus: (token, id, status, isActive) => request(`/admin/staff/${id}/status`, {
    method: 'PATCH', headers: { Authorization: `Bearer ${token}` }, body: JSON.stringify({ status, isActive }),
  }),
  settings: (token) => request('/admin/settings', { headers: { Authorization: `Bearer ${token}` } }),
  saveSetting: (token, payload) => request('/admin/settings', {
    method: 'POST', headers: { Authorization: `Bearer ${token}` }, body: JSON.stringify(payload),
  }),
  students: (token) => request('/admin/students', { headers: { Authorization: `Bearer ${token}` } }),
  registerStudent: (token, payload) => request('/admin/students', {
    method: 'POST', headers: { Authorization: `Bearer ${token}` }, body: JSON.stringify(payload),
  }),
  sendNotification: (token, payload) => request('/admin/notifications', {
    method: 'POST', headers: { Authorization: `Bearer ${token}` }, body: JSON.stringify(payload),
  }),
  dashboard: (token) => request('/admin/dashboard', { headers: { Authorization: `Bearer ${token}` } }),
  users: (token) => request('/admin/users', { headers: { Authorization: `Bearer ${token}` } }),
  createUser: (token, payload) => request('/admin/users', { method: 'POST', headers: { Authorization: `Bearer ${token}` }, body: JSON.stringify(payload) }),
  setUserStatus: (token, id, isActive) => request(`/admin/users/${id}/status`, { method: 'PATCH', headers: { Authorization: `Bearer ${token}` }, body: JSON.stringify({ isActive }) }),
  setUserRole: (token, id, role) => request(`/admin/users/${id}/role`, { method: 'PATCH', headers: { Authorization: `Bearer ${token}` }, body: JSON.stringify({ role }) }),
  resetUserPassword: (token, id, password) => request(`/admin/users/${id}/password`, { method: 'PATCH', headers: { Authorization: `Bearer ${token}` }, body: JSON.stringify({ password }) }),
  terms: (token) => request('/admin/terms', { headers: { Authorization: `Bearer ${token}` } }),
  createTerm: (token, payload) => request('/admin/terms', { method: 'POST', headers: { Authorization: `Bearer ${token}` }, body: JSON.stringify(payload) }),
  setCurrentTerm: (token, id) => request(`/admin/terms/${id}/current`, { method: 'PATCH', headers: { Authorization: `Bearer ${token}` }, body: '{}' }),
  classes: (token) => request('/admin/classes', { headers: { Authorization: `Bearer ${token}` } }),
  createClass: (token, payload) => request('/admin/classes', { method: 'POST', headers: { Authorization: `Bearer ${token}` }, body: JSON.stringify(payload) }),
  assignClassTeacher: (token, id, classTeacherId) => request(`/admin/classes/${id}/teacher`, { method: 'PATCH', headers: { Authorization: `Bearer ${token}` }, body: JSON.stringify({ classTeacherId }) }),
  setStudentStatus: (token, id, status) => request(`/admin/students/${id}/status`, { method: 'PATCH', headers: { Authorization: `Bearer ${token}` }, body: JSON.stringify({ status }) }),
  reports: (token) => request('/admin/reports', { headers: { Authorization: `Bearer ${token}` } }),
  medicines: (token) => request('/admin/medicines', { headers: { Authorization: 'Bearer ' + token } }),
  addMedicine: (token, payload) => request('/admin/medicines', { method: 'POST', headers: { Authorization: 'Bearer ' + token }, body: JSON.stringify(payload) }),
  updateMedicineStock: (token, id, payload) => request('/admin/medicines/' + id + '/stock', { method: 'PATCH', headers: { Authorization: 'Bearer ' + token }, body: JSON.stringify(payload) }),
  auditLog: (token, limit = 100, offset = 0) => request(`/admin/audit-log?limit=${limit}&offset=${offset}`, { headers: { Authorization: `Bearer ${token}` } }),
};





