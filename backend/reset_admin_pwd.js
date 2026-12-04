const bcrypt = require('bcrypt');
const pool = require('./db');

(async () => {
  try {
    const hash = await bcrypt.hash('SchoolHealth123@', 12);
    const [result] = await pool.execute(
      "UPDATE users SET username = ?, email = ?, password_hash = ?, is_active = 1 WHERE username = 'admin' OR email = 'admin@schoolhealth.com' OR user_id = 1",
      ['admin', 'admin@schoolhealth.com', hash],
    );
    console.log('updated:' + (result?.affectedRows ?? 0));
    process.exit(0);
  } catch (error) {
    console.error(error.message);
    process.exit(1);
  }
})();
