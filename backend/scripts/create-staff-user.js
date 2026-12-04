require('dotenv').config();
const readline = require('node:readline/promises');
const bcrypt = require('bcrypt');
const pool = require('../db');
const { stdin, stdout } = require('node:process');
const roles = ['Administrator', 'School Nurse', 'Matron', 'Head Teacher', 'Class Teacher'];

function askHidden(prompt) {
  if (!stdin.isTTY || typeof stdin.setRawMode !== 'function') {
    return Promise.reject(new Error('Run this command in an interactive terminal to enter a private password.'));
  }
  return new Promise((resolve, reject) => {
    stdout.write(prompt);
    stdin.setRawMode(true);
    stdin.resume();
    stdin.setEncoding('utf8');
    let value = '';
    const onData = (key) => {
      if (key === '\u0003') {
        stdin.setRawMode(false);
        stdin.off('data', onData);
        reject(new Error('Cancelled.'));
      } else if (key === '\r' || key === '\n') {
        stdin.setRawMode(false);
        stdin.off('data', onData);
        stdout.write('\n');
        resolve(value);
      } else if (key === '\u007f' || key === '\b') {
        value = value.slice(0, -1);
      } else {
        value += key;
      }
    };
    stdin.on('data', onData);
  });
}

(async () => {
  const prompt = readline.createInterface({ input: stdin, output: stdout });
  try {
    const username = (await prompt.question('Username: ')).trim();
    const fullName = (await prompt.question('Full name: ')).trim();
    stdout.write('Roles: ' + roles.join(', ') + '\n');
    const role = (await prompt.question('Role: ')).trim();
    prompt.close();
    if (!username || !fullName || !roles.includes(role)) throw new Error('Enter a username, full name, and one of the listed roles.');
    const password = await askHidden('Password (8+ chars, upper/lowercase, number and special character): ');
    if (password.length < 8 || !/[A-Z]/.test(password) || !/[a-z]/.test(password) || !/\d/.test(password) || !/[^A-Za-z0-9\s]/.test(password)) {
      throw new Error('Password must be 8+ characters and include uppercase and lowercase letters, a number, and a special character.');
    }
    const passwordHash = await bcrypt.hash(password, 12);
    await pool.execute(
      'INSERT INTO users (username, password_hash, full_name, role, is_active) VALUES (?, ?, ?, ?, 1)',
      [username, passwordHash, fullName, role],
    );
    stdout.write('Staff account created. Sign in through Admin / Staff sign in.\n');
  } finally {
    await pool.end();
  }
})().catch((error) => {
  console.error('Could not create staff account:', error.code === 'ER_DUP_ENTRY' ? 'that username already exists.' : error.message);
  process.exitCode = 1;
});
