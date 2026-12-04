const net = require('net');
const fs = require('fs');
const path = require('path');
const { spawn } = require('child_process');

const MYSQL_PORT = Number(process.env.DB_PORT || 3306);
const XAMPP_ROOT = process.env.XAMPP_ROOT || 'C:\\xampp';
const MYSQLD = path.join(XAMPP_ROOT, 'mysql', 'bin', 'mysqld.exe');
const MYSQL_CONFIG = path.join(XAMPP_ROOT, 'mysql', 'bin', 'my.ini');

function isPortOpen(timeout = 500) {
  return new Promise((resolve) => {
    const socket = net.createConnection({ host: '127.0.0.1', port: MYSQL_PORT });
    socket.setTimeout(timeout);
    socket.once('connect', () => { socket.destroy(); resolve(true); });
    socket.once('timeout', () => { socket.destroy(); resolve(false); });
    socket.once('error', () => resolve(false));
  });
}

async function waitForPort(timeoutMs = 30000) {
  const started = Date.now();
  while (Date.now() - started < timeoutMs) {
    if (await isPortOpen()) return true;
    await new Promise((resolve) => setTimeout(resolve, 1000));
  }
  return false;
}

async function main() {
  if (await isPortOpen()) {
    console.log(`MySQL is already listening on 127.0.0.1:${MYSQL_PORT}.`);
    return;
  }

  if (process.platform !== 'win32' || !fs.existsSync(MYSQLD)) {
    console.log(`MySQL is not listening on 127.0.0.1:${MYSQL_PORT}. Start XAMPP MySQL manually.`);
    return;
  }

  if (!fs.existsSync(MYSQL_CONFIG)) {
    console.log(`MySQL could not be started automatically: missing ${MYSQL_CONFIG}`);
    return;
  }

  console.log('Starting XAMPP MySQL automatically...');
  const child = spawn(MYSQLD, [`--defaults-file=${MYSQL_CONFIG}`, '--standalone'], {
    cwd: path.dirname(MYSQLD),
    detached: true,
    stdio: 'ignore',
    windowsHide: true,
  });
  child.unref();

  if (await waitForPort()) {
    console.log(`MySQL is ready on 127.0.0.1:${MYSQL_PORT}.`);
  } else {
    console.log('MySQL did not open its port within 30 seconds. Continuing startup; check the XAMPP MySQL log.');
  }
}

main().catch((error) => {
  console.log(`Could not check or start MySQL: ${error.message}`);
});
