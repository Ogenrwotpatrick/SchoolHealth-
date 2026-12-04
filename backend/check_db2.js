const pool = require('./db');
(async () => {
  try {
    const [cols] = await pool.query('SHOW COLUMNS FROM students');
    console.log('STUDENT COLUMNS:', cols.map(c => c.Field).join(', '));
    const [students] = await pool.query('SELECT * FROM students LIMIT 3');
    console.log('STUDENTS:', JSON.stringify(students, null, 2));
    const [ec] = await pool.query("SHOW TABLES LIKE 'emergency_contacts'");
    console.log('emergency_contacts table exists:', ec.length > 0);
    if (ec.length > 0) {
      const [rows] = await pool.query('SELECT * FROM emergency_contacts LIMIT 3');
      console.log('EMERGENCY CONTACTS:', JSON.stringify(rows, null, 2));
    }
    await pool.end();
  } catch (e) {
    console.log('DB ERROR:', e.message);
  }
})();