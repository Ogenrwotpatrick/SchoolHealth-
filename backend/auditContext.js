const { AsyncLocalStorage } = require('async_hooks');

const storage = new AsyncLocalStorage();

function auditContext(req, _res, next) {
  storage.run({
    actorId: null,
    actorRole: 'anonymous',
    ipAddress: req.ip || null,
  }, next);
}

function setAuditActor(user) {
  const current = storage.getStore();
  if (!current || !user) return;
  current.actorId = user.sub || user.user_id || null;
  current.actorRole = user.role || user.userType || 'authenticated';
}

function getAuditActor() {
  return storage.getStore() || { actorId: null, actorRole: 'system', ipAddress: null };
}

module.exports = { auditContext, setAuditActor, getAuditActor };
