const express = require('express');
const bcrypt = require('bcrypt');
const jwt = require('jsonwebtoken');
const crypto = require('crypto');
const pool = require('../db');
const { setAuditActor } = require('../auditContext');
const { sendPasswordResetEmail } = require('../services/email');

const router = express.Router();
const STAFF_ROLES = new Map([
  ['administrator', 'Administrator'],
  ['school nurse', 'School Nurse'],
  ['matron', 'Matron'],
  ['head teacher', 'Head Teacher'],
  ['class teacher', 'Class Teacher'],
]);
const ROLE_ACCESS = {
  Administrator: {
    routeName: 'AdminDashboard',
    permissions: ['manage:students', 'manage:staff', 'manage:inventory', 'view:reports'],
  },
  'School Nurse': {
    routeName: 'NurseDashboard',
    permissions: ['view:students', 'manage:health_actions', 'view:alerts'],
  },
  Matron: {
    routeName: 'MatronDashboard',
    permissions: ['view:students', 'view:stock', 'view:alerts'],
  },
  'Head Teacher': {
    routeName: 'HeadTeacherDashboard',
    permissions: ['view:staff', 'view:summary', 'view:reports'],
  },
  'Class Teacher': {
    routeName: 'ClassTeacherDashboard',
    permissions: ['view:class', 'view:students', 'view:attendance'],
  },
};
const ADMIN_ROLES = new Set(['Administrator']);
const ALL_STAFF_ROLES = new Set(STAFF_ROLES.values());
const OTP_TTL_MS = 15 * 60 * 1000;

function generateOtp() {
  return String(crypto.randomInt(100000, 1000000)).padStart(6, '0');
}

async function ensureUserResetColumns() {
  try {
    const [columns] = await pool.query('SHOW COLUMNS FROM users');
    const fieldNames = new Set((columns || []).map((column) => String(column.Field).toLowerCase()));
    const pending = [];

    if (!fieldNames.has('email')) {
      pending.push('ADD COLUMN email VARCHAR(254) NULL');
    }
    if (!fieldNames.has('reset_otp_hash')) {
      pending.push('ADD COLUMN reset_otp_hash VARCHAR(255) NULL');
    }
    if (!fieldNames.has('reset_otp_expires_at')) {
      pending.push('ADD COLUMN reset_otp_expires_at DATETIME NULL');
    }
    if (!fieldNames.has('reset_otp_verified')) {
      pending.push('ADD COLUMN reset_otp_verified TINYINT(1) NOT NULL DEFAULT 0');
    }

    if (pending.length > 0) {
      await pool.query(`ALTER TABLE users ${pending.join(', ')}`);
    }
  } catch (error) {
    console.error('User OTP columns check failed:', error.message);
    throw error;
  }
}

function normalizeLoginIdentifier(value) {
  return String(value || '').trim();
}

function isActiveFlag(value) {
  if (value === null || value === undefined || value === '') return false;
  if (typeof value === 'boolean') return value;
  if (typeof value === 'number') return value === 1;

  const normalized = String(value).trim().toLowerCase();
  return ['1', 'true', 'yes', 'y', 'active', 'enabled'].includes(normalized);
}

function resolveStaffRole(rawRole) {
  const normalized = String(rawRole || '').trim();
  if (!normalized) return null;

  const key = normalized.toLowerCase().replace(/[_-]+/g, ' ').replace(/\s+/g, ' ').trim();
  if (STAFF_ROLES.has(key)) return STAFF_ROLES.get(key);
  if (['admin', 'administrator'].includes(key)) return 'Administrator';
  if (['school nurse', 'schoolnurse'].includes(key)) return 'School Nurse';
  if (['head teacher', 'headteacher'].includes(key)) return 'Head Teacher';
  if (['class teacher', 'classteacher'].includes(key)) return 'Class Teacher';
  return null;
}

async function findUserByEmailOrUsername(identifier) {
  const normalized = normalizeLoginIdentifier(identifier);
  if (!normalized) return null;

  try {
    const [columns] = await pool.query('SHOW COLUMNS FROM users');
    const columnNames = new Set((columns || []).map((column) => String(column.Field).toLowerCase()));
    const selectColumns = ['user_id', 'username', 'email', 'password_hash', 'full_name', 'role'];
    if (columnNames.has('is_active')) selectColumns.push('is_active');
    if (columnNames.has('status')) selectColumns.push('status');

    const values = [normalized];
    const conditions = ['LOWER(TRIM(username)) = LOWER(?)'];
    if (columnNames.has('email')) {
      conditions.push('LOWER(TRIM(email)) = LOWER(?)');
      values.push(normalized);
    }

    const [rows] = await pool.execute(
      `SELECT ${selectColumns.join(', ')} FROM users WHERE ${conditions.join(' OR ')} LIMIT 1`,
      values,
    );
    return rows[0] || null;
  } catch (error) {
    console.error('User lookup failed:', error.message);
    return null;
  }
}

async function signIn(req, res, allowedRoles) {
  const identifier = normalizeLoginIdentifier(req.body.identifier || req.body.username || req.body.email || '');
  const password = req.body.password;
  if (!identifier || typeof password !== 'string' || !password.trim()) {
    return res.status(400).json({ error: 'Username or email and password are required.' });
  }

  try {
    const [columns] = await pool.query('SHOW COLUMNS FROM users');
    const columnNames = new Set(columns.map((column) => String(column.Field).toLowerCase()));
    const identifierColumns = ['username'];
    if (columnNames.has('email')) identifierColumns.push('email');
    const conditions = identifierColumns.map((column) => 'LOWER(TRIM(' + column + ')) = LOWER(?)').join(' OR ');
    const selectColumns = ['user_id', 'username', 'email', 'password_hash', 'full_name', 'role'];
    if (columnNames.has('is_active')) selectColumns.push('is_active');
    if (columnNames.has('status')) selectColumns.push('status');
    const [rows] = await pool.execute(
      `SELECT ${selectColumns.join(', ')} FROM users WHERE (${conditions}) LIMIT 1`,
      identifierColumns.map(() => identifier),
    );
    const user = rows[0];
    const role = user && resolveStaffRole(user.role);
    const userIsActive = user ? (isActiveFlag(user.is_active) || isActiveFlag(user.status)) : false;

    if (!user || !userIsActive) {
      return res.status(401).json({ error: 'Incorrect username or password, or the account is inactive.' });
    }

    if (!role || !allowedRoles.has(role)) {
      return res.status(403).json({ error: 'This account does not have access to this portal.' });
    }

    if (!user.password_hash || !(await bcrypt.compare(password, user.password_hash))) {
      return res.status(401).json({ error: 'Incorrect username or password, or the account is inactive.' });
    }

    setAuditActor({ sub: user.user_id, role, userType: 'staff' });
    await pool.execute('UPDATE users SET last_login = CURRENT_TIMESTAMP WHERE user_id = ?', [user.user_id]);
    const fullName = user.full_name || user.username;
    const token = jwt.sign(
      { sub: user.user_id, role, userType: 'staff', username: user.username },
      process.env.JWT_SECRET || 'development-only-change-me',
      { expiresIn: '8h' },
    );
    const access = ROLE_ACCESS[role] || {};
    return res.json({
      token,
      role,
      full_name: fullName,
      permissions: access.permissions || [],
      dashboardRoute: access.routeName || null,
      user: { id: user.user_id, username: user.username, fullName, role },
    });
  } catch (error) {
    console.error('Staff sign in failed:', error.message);
    return res.status(500).json({ error: 'Unable to sign in right now.' });
  }
}

router.post('/staff-login', (req, res) => signIn(req, res, ALL_STAFF_ROLES));
router.post('/admin-login', (req, res) => signIn(req, res, ADMIN_ROLES));

router.post('/request-password-reset', async (req, res) => {
  const email = String(req.body.email || '').trim().toLowerCase();
  const identifier = String(req.body.identifier || email || '').trim();

  if (!identifier) {
    return res.status(400).json({ error: 'Email is required.' });
  }

  try {
    await ensureUserResetColumns();
    const user = await findUserByEmailOrUsername(identifier);

    if (user && Number(user.is_active) === 1) {
      const otp = generateOtp();
      const otpHash = await bcrypt.hash(otp, 8);
      const targetEmail = String(user.email || '').trim();
      const displayName = String(user.full_name || user.username || 'User').trim();

      await pool.execute(
        'UPDATE users SET reset_otp_hash = ?, reset_otp_expires_at = DATE_ADD(NOW(), INTERVAL 15 MINUTE), reset_otp_verified = 0 WHERE user_id = ?',
        [otpHash, user.user_id],
      );

      if (targetEmail) {
        await sendPasswordResetEmail(targetEmail, otp, displayName);
      }
    }

    return res.json({
      ok: true,
      message: 'If your email exists in our system, you will receive a 6-digit code shortly.',
    });
  } catch (error) {
    console.error('Staff password reset request failed:', error.message);
    return res.status(500).json({ error: 'Unable to send the password reset code right now.' });
  }
});

router.post('/verify-password-reset', async (req, res) => {
  const email = String(req.body.email || '').trim().toLowerCase();
  const otp = String(req.body.otp || '').trim();

  if (!email || !otp) {
    return res.status(400).json({ error: 'Email and OTP are required.' });
  }

  try {
    await ensureUserResetColumns();
    const [rows] = await pool.execute(
      'SELECT user_id, email, reset_otp_hash, reset_otp_expires_at, reset_otp_verified FROM users WHERE LOWER(TRIM(email)) = LOWER(?) LIMIT 1',
      [email],
    );
    const user = rows[0];
    if (!user || !user.reset_otp_hash || !user.reset_otp_expires_at) {
      return res.status(404).json({ error: 'No password reset session was found for this email.' });
    }

    const expiresAt = new Date(user.reset_otp_expires_at).getTime();
    if (Date.now() > expiresAt) {
      await pool.execute('UPDATE users SET reset_otp_hash = NULL, reset_otp_expires_at = NULL, reset_otp_verified = 0 WHERE user_id = ?', [user.user_id]);
      return res.status(410).json({ error: 'Your verification code has expired. Please request a new one.' });
    }

    const matches = await bcrypt.compare(otp, user.reset_otp_hash);
    if (!matches) {
      return res.status(400).json({ error: 'The verification code is incorrect.' });
    }

    await pool.execute('UPDATE users SET reset_otp_verified = 1 WHERE user_id = ?', [user.user_id]);
    return res.json({ ok: true, message: 'OTP verified successfully.' });
  } catch (error) {
    console.error('Staff password OTP verification failed:', error.message);
    return res.status(500).json({ error: 'Unable to verify the reset code.' });
  }
});

router.post('/complete-password-reset', async (req, res) => {
  const email = String(req.body.email || '').trim().toLowerCase();
  const otp = String(req.body.otp || '').trim();
  const newPassword = String(req.body.newPassword || '');
  const confirmPassword = String(req.body.confirmPassword || '');

  if (!email || !otp || !newPassword || !confirmPassword) {
    return res.status(400).json({ error: 'Email, OTP and a new password are required.' });
  }

  if (!/^(?=.*[A-Za-z])(?=.*\d)(?=.*[^A-Za-z0-9]).{8,}$/.test(newPassword)) {
    return res.status(400).json({ error: 'Password must be at least 8 characters and include letters, numbers and a special character.' });
  }

  if (newPassword !== confirmPassword) {
    return res.status(400).json({ error: 'New password and confirmation do not match.' });
  }

  try {
    await ensureUserResetColumns();
    const [rows] = await pool.execute(
      'SELECT user_id, email, password_hash, reset_otp_hash, reset_otp_expires_at, reset_otp_verified FROM users WHERE LOWER(TRIM(email)) = LOWER(?) LIMIT 1',
      [email],
    );
    const user = rows[0];
    if (!user || !user.reset_otp_hash || !user.reset_otp_expires_at || Number(user.reset_otp_verified) !== 1) {
      return res.status(400).json({ error: 'Please verify the OTP before resetting your password.' });
    }

    const expiresAt = new Date(user.reset_otp_expires_at).getTime();
    if (Date.now() > expiresAt) {
      await pool.execute('UPDATE users SET reset_otp_hash = NULL, reset_otp_expires_at = NULL, reset_otp_verified = 0 WHERE user_id = ?', [user.user_id]);
      return res.status(410).json({ error: 'Your verification code has expired. Please request a new one.' });
    }

    const matches = await bcrypt.compare(otp, user.reset_otp_hash);
    if (!matches) {
      return res.status(400).json({ error: 'The verification code is incorrect.' });
    }

    const passwordHash = await bcrypt.hash(newPassword, 12);
    await pool.execute(
      'UPDATE users SET password_hash = ?, reset_otp_hash = NULL, reset_otp_expires_at = NULL, reset_otp_verified = 0 WHERE user_id = ?',
      [passwordHash, user.user_id],
    );

    return res.json({ ok: true, message: 'Your password was updated successfully.' });
  } catch (error) {
    console.error('Staff password reset failed:', error.message);
    return res.status(500).json({ error: 'Unable to update the password.' });
  }
});

module.exports = router;
