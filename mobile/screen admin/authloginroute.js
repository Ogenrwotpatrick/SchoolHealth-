/**
 * authLogin.routes.js
 * Shared sign-in endpoint for every staff role (Administrator, School
 * Nurse, Matron, Head Teacher, Class Teacher). One endpoint, one table —
 * the client decides which dashboard to show based on the `role` in
 * the response.
 *
 * Placeholders to wire up (see README): db, requireEnv, express-rate-limit.
 */

const express = require('express');
const bcrypt = require('bcrypt');
const jwt = require('jsonwebtoken');
const rateLimit = require('express-rate-limit');
const db = require('./db'); // findUserByIdentifier, incrementFailedAttempts,
                             // resetFailedAttempts, lockUser, updateLastLogin,
                             // logAudit

const router = express.Router();

const JWT_SECRET = process.env.JWT_SECRET;
const JWT_EXPIRES_IN = '8h';

const MAX_ATTEMPTS = 5;
const LOCKOUT_MINUTES = 15;

// IP-level guard in addition to the per-account lockout below.
const loginIpLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 30,
  standardHeaders: true,
  legacyHeaders: false,
  message: { message: 'Too many login attempts. Please try again later.' },
});

router.post('/login', loginIpLimiter, async (req, res) => {
  const { identifier, password } = req.body;
  if (!identifier || !password) {
    return res.status(400).json({ message: 'Username/email and password are required.' });
  }

  // Same generic message for every failure case below — a wrong
  // username, a wrong password, and a disabled account all look
  // identical to the client, so the endpoint can't be used to confirm
  // which usernames or emails exist in the system.
  const genericFailure = (status = 401) =>
    res.status(status).json({ message: 'Incorrect username/email or password.', code: 'AUTH_FAILED' });

  const user = await db.findUserByIdentifier(identifier.trim());
  if (!user || !user.is_active) return genericFailure();

  if (user.locked_until && new Date(user.locked_until) > new Date()) {
    const minutesLeft = Math.ceil((new Date(user.locked_until) - new Date()) / 60000);
    return res.status(423).json({
      message: `Too many attempts. Try again in ${minutesLeft} minute${minutesLeft === 1 ? '' : 's'}.`,
      code: 'ACCOUNT_LOCKED',
    });
  }

  const passwordMatches = await bcrypt.compare(password, user.password_hash);
  if (!passwordMatches) {
    const attempts = user.failed_login_attempts + 1;
    if (attempts >= MAX_ATTEMPTS) {
      await db.lockUser(user.user_id, new Date(Date.now() + LOCKOUT_MINUTES * 60 * 1000));
      return res.status(423).json({
        message: `Too many attempts. Try again in ${LOCKOUT_MINUTES} minutes.`,
        code: 'ACCOUNT_LOCKED',
      });
    }
    await db.incrementFailedAttempts(user.user_id, attempts);
    return genericFailure();
  }

  // Success — reset the counter, record the login, issue the token.
  await db.resetFailedAttempts(user.user_id);
  await db.updateLastLogin(user.user_id, req.ip);
  await db.logAudit({ user_id: user.user_id, action: 'LOGIN', table_affected: 'users', record_id: String(user.user_id) });

  const token = jwt.sign(
    { user_id: user.user_id, role: user.role, linked_id: user.linked_id },
    JWT_SECRET,
    { expiresIn: JWT_EXPIRES_IN }
  );

  res.json({
    token,
    role: user.role,
    full_name: user.full_name,
    must_change_password: !!user.must_change_password,
  });
});

module.exports = router;