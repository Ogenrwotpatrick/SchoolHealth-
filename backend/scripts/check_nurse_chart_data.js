const mysql = require('mysql2/promise');

(async () => {
  const pool = mysql.createPool({
    host: '127.0.0.1',
    user: 'root',
    password: '',
    database: 'school_health_db',
    connectionLimit: 5,
  });

  const [clinicRows] = await pool.query('SHOW TABLES LIKE ?', ['clinic_visits']);
  const [legacyClinicRows] = await pool.query('SHOW TABLES LIKE ?', ['student_clinic_visits']);
  const clinicTable = clinicRows.length ? 'clinic_visits' : 'student_clinic_visits';

  const [refRows] = await pool.query('SHOW TABLES LIKE ?', ['referrals']);
  const [legacyRefRows] = await pool.query('SHOW TABLES LIKE ?', ['student_referrals']);
  const referralTable = refRows.length ? 'referrals' : 'student_referrals';

  const [clinicDateCols] = await pool.query(`SHOW COLUMNS FROM ${clinicTable} LIKE ?`, ['visit_datetime']);
  const clinicDateColumn = clinicDateCols.length ? 'visit_datetime' : 'visit_date';

  const [refDateCols] = await pool.query(`SHOW COLUMNS FROM ${referralTable} LIKE ?`, ['referral_date']);
  const [refCreatedCols] = await pool.query(`SHOW COLUMNS FROM ${referralTable} LIKE ?`, ['created_at']);
  const referralDateColumn = refDateCols.length ? 'referral_date' : (refCreatedCols.length ? 'created_at' : 'visit_date');

  const [monthly] = await pool.query(`SELECT DATE_FORMAT(${clinicDateColumn}, '%b') AS label, COUNT(*) AS total FROM ${clinicTable} WHERE ${clinicDateColumn} >= DATE_SUB(CURDATE(), INTERVAL 5 MONTH) GROUP BY YEAR(${clinicDateColumn}), MONTH(${clinicDateColumn}) ORDER BY YEAR(${clinicDateColumn}), MONTH(${clinicDateColumn})`);
  const [weekly] = await pool.query(`SELECT DATE_FORMAT(${clinicDateColumn}, '%a') AS label, COUNT(*) AS total FROM ${clinicTable} WHERE ${clinicDateColumn} >= DATE_SUB(CURDATE(), INTERVAL 6 DAY) GROUP BY DATE(${clinicDateColumn}) ORDER BY DATE(${clinicDateColumn}) ASC`);
  const [refw] = await pool.query(`SELECT DATE_FORMAT(${referralDateColumn}, '%a') AS label, COUNT(*) AS total FROM ${referralTable} WHERE ${referralDateColumn} >= DATE_SUB(CURDATE(), INTERVAL 6 DAY) GROUP BY DATE(${referralDateColumn}) ORDER BY DATE(${referralDateColumn}) ASC`);

  console.log(JSON.stringify({
    clinicTable,
    referralTable,
    clinicDateColumn,
    referralDateColumn,
    lineChart: monthly.slice(0, 6),
    weeklyVisits: weekly.slice(0, 7),
    weeklyReferrals: refw.slice(0, 7),
  }, null, 2));

  await pool.end();
})();
