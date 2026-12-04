const mysql = require('mysql2/promise');
const { getAuditActor } = require('./auditContext');

const dbHost = process.env.DB_HOST || 'localhost';
const dbPort = Number(process.env.DB_PORT || 3306);

const pool = mysql.createPool({
  host: dbHost,
  port: dbPort,
  user: process.env.DB_USER || 'root',
  password: process.env.DB_PASSWORD || '',
  database: process.env.DB_NAME || 'school_health_db',
  waitForConnections: true,
  connectionLimit: 10,
  queueLimit: 0,
  connectTimeout: 15000,
  multipleStatements: false,
});

const rawQuery = pool.query.bind(pool);
const rawExecute = pool.execute.bind(pool);
const rawGetConnection = pool.getConnection.bind(pool);

async function ensureAuditTable() {
  const [tables] = await rawQuery('SHOW TABLES LIKE ?', ['audit_log']);
  if (!tables || tables.length === 0) {
    await rawQuery(`
      CREATE TABLE audit_log (
        log_id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
        user_id INT NULL,
        action VARCHAR(30) NOT NULL,
        table_affected VARCHAR(60) NOT NULL,
        record_id VARCHAR(40) NULL,
        details TEXT NULL,
        action_time DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
        actor_id VARCHAR(80) NULL,
        actor_role VARCHAR(60) NOT NULL DEFAULT 'anonymous',
        ip_address VARCHAR(64) NULL,
        occurred_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
        PRIMARY KEY (log_id),
        KEY idx_audit_log_time (action_time),
        KEY idx_audit_log_actor (actor_id, action_time),
        KEY idx_audit_log_entity (table_affected, action_time)
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4
    `);
  }

  const [columns] = await rawQuery('SHOW COLUMNS FROM audit_log');
  const fieldNames = new Set((columns || []).map((column) => String(column.Field).toLowerCase()));
  const adds = [];

  if (!fieldNames.has('actor_id')) adds.push('ADD COLUMN actor_id VARCHAR(80) NULL');
  if (!fieldNames.has('actor_role')) adds.push('ADD COLUMN actor_role VARCHAR(60) NOT NULL DEFAULT "anonymous"');
  if (!fieldNames.has('ip_address')) adds.push('ADD COLUMN ip_address VARCHAR(64) NULL');
  if (!fieldNames.has('occurred_at')) adds.push('ADD COLUMN occurred_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP');
  if (!fieldNames.has('details')) adds.push('ADD COLUMN details TEXT NULL');
  if (!fieldNames.has('table_affected')) adds.push('ADD COLUMN table_affected VARCHAR(60) NOT NULL DEFAULT "unknown"');

  if (adds.length > 0) {
    await rawQuery(`ALTER TABLE audit_log ${adds.join(', ')}`);
  }
}

const auditTableReady = ensureAuditTable().catch((error) => {
  console.warn('Audit table initialization failed; database-dependent features will retry:', error.message);
  return null;
});

function mutationInfo(args) {
  const statement = typeof args[0] === 'string' ? args[0] : args[0]?.sql || '';
  const match = statement.trim().match(/^(INSERT|UPDATE|DELETE|REPLACE)\s+(?:(?:INTO|FROM)\s+)?(?:[`"]?([a-zA-Z0-9_]+)[`"]?)/i);
  if (!match || /^audit_log$/i.test(match[2] || '')) return null;
  return { action: match[1].toUpperCase(), entity: match[2] };
}

async function writeAudit(execute, info, result, args) {
  const actor = getAuditActor();
  const packet = Array.isArray(result) ? result[0] : result;
  const parameters = Array.isArray(args && args[1]) ? args[1] : [];
  const candidate = info.action === 'DELETE' ? parameters[0] : parameters[parameters.length - 1];
  const recordId = packet?.insertId && packet.insertId !== 0 ? String(packet.insertId) : (Number.isSafeInteger(Number(candidate)) ? String(candidate) : null);
  const [columns] = await rawQuery('SHOW COLUMNS FROM audit_log');
  const fieldNames = new Set((columns || []).map((column) => String(column.Field).toLowerCase()));

  if (fieldNames.has('actor_id') && fieldNames.has('actor_role') && fieldNames.has('entity') && fieldNames.has('occurred_at')) {
    await execute(
      'INSERT INTO audit_log (actor_id, actor_role, action, entity, record_id, ip_address, occurred_at) VALUES (?, ?, ?, ?, ?, ?, NOW())',
      [actor.actorId === null ? null : String(actor.actorId), String(actor.actorRole || 'anonymous'), info.action, info.entity, recordId, actor.ipAddress || null],
    );
    return;
  }

  // The project's actual schema stores the actor on user_id and the table name as table_affected.
  // Avoid referencing columns that are not present in the database.

  const userId = actor.actorId === null || actor.actorId === undefined ? null : Number(actor.actorId);
  const action = info.action;
  const tableName = info.entity || 'unknown';
  const details = JSON.stringify({
    actorRole: actor.actorRole || 'anonymous',
    ipAddress: actor.ipAddress || null,
    actorId: actor.actorId === null || actor.actorId === undefined ? null : String(actor.actorId),
    recordId,
  });

  await execute(
    'INSERT INTO audit_log (user_id, action, table_affected, record_id, details, action_time) VALUES (?, ?, ?, ?, ?, NOW())',
    [userId, action, tableName, recordId, details],
  );
}

function wrapPoolMutation(method, original) {
  pool[method] = function auditedDatabaseCall(...args) {
    const info = mutationInfo(args);
    if (!info) return original(...args);
    return auditTableReady.then(() => original(...args)).then(async (result) => {
      await writeAudit(rawExecute, info, result, args);
      return result;
    });
  };
}

function wrapConnection(connection) {
  const query = connection.query.bind(connection);
  const execute = connection.execute.bind(connection);
  for (const [method, original] of [['query', query], ['execute', execute]]) {
    connection[method] = function auditedConnectionCall(...args) {
      const info = mutationInfo(args);
      if (!info) return original(...args);
      return auditTableReady.then(() => original(...args)).then(async (result) => {
        await writeAudit(execute, info, result, args);
        return result;
      });
    };
  }
  return connection;
}

wrapPoolMutation('query', rawQuery);
wrapPoolMutation('execute', rawExecute);
pool.getConnection = (...args) => rawGetConnection(...args).then(wrapConnection);

module.exports = pool;
