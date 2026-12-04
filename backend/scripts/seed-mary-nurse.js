const bcrypt = require('bcrypt');
const mysql = require('mysql2/promise');

(async () => {
  const config = {
    host: process.env.DB_HOST || '127.0.0.1',
    user: process.env.DB_USER || 'root',
    password: process.env.DB_PASSWORD || '',
    database: process.env.DB_NAME || 'school_health_db',
    port: Number(process.env.DB_PORT || 3306),
  };

  const pool = mysql.createPool(config);
  try {
    const username = 'mary.nurse';
    const email = 'mary.nurse@school.ac.ug';
    const fullName = 'Mary Nurse';
    const role = 'School Nurse';
    const passwordHash = await bcrypt.hash(process.env.NURSE_PASSWORD || 'SchoolNurse@2025', 12);

    await pool.execute(
      `INSERT INTO users (username, email, password_hash, full_name, role, is_active)
       VALUES (?, ?, ?, ?, ?, 1)
       ON DUPLICATE KEY UPDATE
         email = VALUES(email),
         password_hash = VALUES(password_hash),
         full_name = VALUES(full_name),
         role = VALUES(role),
         is_active = 1`,
      [username, email, passwordHash, fullName, role],
    );

    console.log('Seeded nurse account:', { username, email, role, password: process.env.NURSE_PASSWORD || 'SchoolNurse@2025' });
  } catch (error) {
    console.error('Could not seed nurse account:', error.message);
    process.exitCode = 1;
  } finally {
    await pool.end();
  }
})();
