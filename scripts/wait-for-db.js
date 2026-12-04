const path = require('path');
const mysql = require(path.join(__dirname, '..', 'backend', 'node_modules', 'mysql2', 'promise'));
require(path.join(__dirname, '..', 'backend', 'node_modules', 'dotenv')).config({
  path: path.join(__dirname, '..', 'backend', '.env'),
});

const HOST = process.env.DB_HOST || '127.0.0.1';
const USER = process.env.DB_USER || 'root';
const PASSWORD = process.env.DB_PASSWORD || '';
const DATABASE = process.env.DB_NAME || 'school_health_db';
const TIMEOUT_MS = 30000;
const RETRY_MS = 2000;

async function waitForDatabase() {
  const startedAt = Date.now();

  while (Date.now() - startedAt < TIMEOUT_MS) {
    try {
      const connection = await mysql.createConnection({
        host: HOST,
        user: USER,
        password: PASSWORD,
        database: DATABASE,
        connectTimeout: 2000,
      });

      await connection.query('SELECT 1');
      await connection.end();
      console.log(`MySQL ready at ${HOST}:${DATABASE}`);
      return;
    } catch (error) {
      console.log(`Waiting for MySQL at ${HOST} (${error.code || error.message})...`);
      await new Promise((resolve) => setTimeout(resolve, RETRY_MS));
    }
  }

  throw new Error(`MySQL did not become ready within ${TIMEOUT_MS}ms at ${HOST}.`);
}

waitForDatabase().catch((error) => {
  console.error(error.message);
  process.exit(1);
});
