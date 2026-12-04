const jwt = require('jsonwebtoken');
const { setAuditActor } = require('../auditContext');

module.exports = (req, res, next) => {
  const token = req.headers.authorization?.replace(/^Bearer\s+/i, '');
  if (!token) return res.status(401).json({ error: 'Authentication is required.' });
  try {
    req.user = jwt.verify(token, process.env.JWT_SECRET || 'development-only-change-me');
    setAuditActor(req.user);
    return next();
  } catch (_) {
    return res.status(401).json({ error: 'Your session has expired. Please sign in again.' });
  }
};
