const { execSync } = require('child_process');
const net = require('net');

const TARGET_PORTS = process.argv.includes('--mobile')
  ? [8083]
  : process.argv.includes('--backend')
    ? [8084]
    : [8083, 8084];

function run(command) {
  try {
    return execSync(command, { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] });
  } catch (error) {
    return error.stdout ? String(error.stdout) : '';
  }
}

function parseListeningPidsForPort(port, output) {
  const pids = new Set();

  for (const line of String(output || '').split(/\r?\n/)) {
    const trimmed = line.trim();
    if (!trimmed || !/^TCP/i.test(trimmed)) continue;

    const columns = trimmed.split(/\s+/);
    if (columns.length < 5) continue;

    const localAddress = columns[1];
    const state = String(columns[3] || '').toUpperCase();
    const pid = Number(columns[4]);

    if (state !== 'LISTENING' || !localAddress.endsWith(`:${port}`)) continue;
    if (!Number.isFinite(pid) || pid <= 0 || pid === process.pid || pid === process.ppid) continue;

    pids.add(pid);
  }

  return [...pids];
}

function isPortOpen(port) {
  return new Promise((resolve) => {
    const socket = net.createConnection({ host: '127.0.0.1', port });
    socket.setTimeout(300);
    socket.once('connect', () => { socket.destroy(); resolve(true); });
    socket.once('timeout', () => { socket.destroy(); resolve(false); });
    socket.once('error', () => resolve(false));
  });
}

async function waitForPortToClose(port, timeoutMs = 3000) {
  const started = Date.now();
  while (Date.now() - started < timeoutMs) {
    if (!(await isPortOpen(port))) return true;
    await new Promise((resolve) => setTimeout(resolve, 100));
  }
  return !(await isPortOpen(port));
}

async function main() {
  for (const port of TARGET_PORTS) {
    const netstat = run('netstat -ano');
    const pids = parseListeningPidsForPort(port, netstat);

    for (const pid of pids) {
      console.log(`Clearing stale process on port ${port} (PID ${pid}) before starting the app.`);
      try {
        execSync(`taskkill /PID ${pid} /F /T`, { stdio: 'ignore' });
      } catch (error) {
        console.warn(`Could not stop PID ${pid} on port ${port}: ${error.message}`);
      }
    }

    await waitForPortToClose(port);
  }
}

main().catch((error) => {
  console.error(`Port cleanup failed: ${error.message}`);
  process.exit(1);
});
