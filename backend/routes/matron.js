const express = require('express');
const pool = require('../db');
const authenticate = require('../middleware/authenticate');

const router = express.Router();
router.use(authenticate);
router.use((req, res, next) => {
  if (req.user.role !== 'Matron') {
    return res.status(403).json({ error: 'Matron access is required.' });
  }
  return next();
});

async function ensureMatronTables() {
  await pool.query(`
    CREATE TABLE IF NOT EXISTS matron_dashboard_actions (
      action_id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
      action_name VARCHAR(80) NOT NULL,
      student_id BIGINT UNSIGNED NULL,
      student_name VARCHAR(160) NULL,
      details TEXT NULL,
      payload JSON NULL,
      created_by BIGINT UNSIGNED NULL,
      created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
      PRIMARY KEY (action_id),
      KEY idx_matron_actions_student (student_id, created_at),
      KEY idx_matron_actions_name (action_name, created_at)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4
  `);
}

async function safeStudentSummary(studentId) {
  if (!studentId) return null;
  const [rows] = await pool.execute(
    'SELECT student_id, full_name, admission_no, status, school_level, gender FROM students WHERE student_id = ? LIMIT 1',
    [studentId],
  );
  return rows[0] || null;
}

function asDisplayValue(value) {
  if (value === null || value === undefined) return '';
  return String(value).trim();
}

async function resolveLiveTableName(poolRef, preferredName, legacyName) {
  const [preferredRows] = await poolRef.query('SHOW TABLES LIKE ?', [preferredName]);
  if (Array.isArray(preferredRows) && preferredRows.length > 0) return preferredName;

  const [legacyRows] = await poolRef.query('SHOW TABLES LIKE ?', [legacyName]);
  if (Array.isArray(legacyRows) && legacyRows.length > 0) return legacyName;

  return preferredName;
}

async function hasColumn(poolRef, tableName, columnName) {
  const [columns] = await poolRef.query(`SHOW COLUMNS FROM ${tableName} LIKE ?`, [columnName]);
  return Array.isArray(columns) && columns.length > 0;
}

router.use(async (_req, _res, next) => {
  try {
    await ensureMatronTables();
    next();
  } catch (error) {
    console.error('Matron schema init failed:', error.message);
    next(error);
  }
});

router.get('/students', async (_req, res) => {
  try {
    const [rows] = await pool.execute(
      `SELECT student_id, full_name, admission_no, registration_no, school_level, gender, status
       FROM students
       WHERE LOWER(COALESCE(status, '')) = 'active'
       ORDER BY full_name ASC
       LIMIT 300`,
    );
    res.json({ students: rows || [] });
  } catch (error) {
    console.error('Matron students failed:', error.message);
    res.status(500).json({ error: 'Unable to load learners.' });
  }
});

router.get('/learner/:id', async (req, res) => {
  try {
    const id = Number(req.params.id);
    if (!id) {
      return res.status(400).json({ error: 'Invalid learner.' });
    }

    const student = await safeStudentSummary(id);
    if (!student) {
      return res.status(404).json({ error: 'Learner not found.' });
    }

    const [allergies] = await pool.execute('SELECT * FROM student_allergies WHERE student_id = ? ORDER BY allergy_id DESC', [id]);
    const [conditions] = await pool.execute('SELECT * FROM student_chronic_conditions WHERE student_id = ? ORDER BY condition_id DESC', [id]);
    const [contacts] = await pool.execute('SELECT * FROM emergency_contacts WHERE student_id = ? ORDER BY priority_order ASC, contact_id ASC', [id]);

    const clinicTable = await resolveLiveTableName(pool, 'clinic_visits', 'student_clinic_visits');
    const clinicDateColumn = (await hasColumn(pool, clinicTable, 'visit_datetime')) ? 'visit_datetime' : 'visit_date';
    const [visits] = await pool.query(
      `SELECT visit_id, ${clinicDateColumn} AS visit_date, complaint, diagnosis, treatment, outcome
       FROM ${clinicTable}
       WHERE student_id = ?
       ORDER BY ${clinicDateColumn} DESC
       LIMIT 20`,
      [id],
    );

    res.json({
      student,
      allergies: allergies || [],
      conditions: conditions || [],
      contacts: contacts || [],
      visits: visits || [],
    });
  } catch (error) {
    console.error('Matron learner profile failed:', error.message);
    res.status(500).json({ error: 'Unable to load learner profile.' });
  }
});

router.get('/dashboard', async (_req, res) => {
  try {
    const clinicTable = await resolveLiveTableName(pool, 'clinic_visits', 'student_clinic_visits');
    const immunisationTable = await resolveLiveTableName(pool, 'immunisations', 'student_immunisations');
    const notificationTable = await resolveLiveTableName(pool, 'parent_notifications', 'parent_notifications');
    const referralTable = await resolveLiveTableName(pool, 'referrals', 'student_referrals');
    const inventoryTable = await resolveLiveTableName(pool, 'medicine_inventory', 'medicine_inventory');
    const emergencyTable = await resolveLiveTableName(pool, 'emergency_contacts', 'emergency_contacts');

    const clinicDateColumn = (await hasColumn(pool, clinicTable, 'visit_datetime')) ? 'visit_datetime' : 'visit_date';
    const notificationReadColumn = (await hasColumn(pool, notificationTable, 'acknowledged')) ? 'acknowledged' : 'is_read';
    const immunisationDueColumn = (await hasColumn(pool, immunisationTable, 'next_due_date')) ? 'next_due_date' : 'due_date';
    const immunisationHasVaccineName = await hasColumn(pool, immunisationTable, 'vaccine_name');

    const safeCount = async (sql, params = []) => {
      try {
        const [rows] = await pool.query(sql, params);
        return Number(rows?.[0]?.total || rows?.[0]?.count || 0);
      } catch (_error) {
        return 0;
      }
    };

    const [matronRows] = await pool.query(
      "SELECT full_name, last_login FROM users WHERE LOWER(role) = 'matron' ORDER BY last_login DESC, user_id DESC LIMIT 1",
    );

    const todayVisits = await safeCount(
      `SELECT COUNT(*) AS total FROM ${clinicTable} WHERE ${clinicDateColumn} >= CURDATE() AND ${clinicDateColumn} < DATE_ADD(CURDATE(), INTERVAL 1 DAY)`,
    );
    const activeStudents = await safeCount("SELECT COUNT(*) AS total FROM students WHERE LOWER(COALESCE(status, '')) = 'active'");
    const lowStock = await safeCount(`SELECT COUNT(*) AS total FROM ${inventoryTable} WHERE quantity <= reorder_level`);
    const missingContacts = await safeCount(
      "SELECT COUNT(*) AS total FROM students s WHERE LOWER(COALESCE(s.status, '')) = 'active' AND NOT EXISTS (SELECT 1 FROM emergency_contacts c WHERE c.student_id = s.student_id)",
    );
    const unreadNotifications = await safeCount(`SELECT COUNT(*) AS total FROM ${notificationTable} WHERE ${notificationReadColumn} = 0`);
    const pendingImmunisations = await safeCount(`SELECT COUNT(*) AS total FROM ${immunisationTable} WHERE date_given IS NULL OR ${immunisationDueColumn} <= CURDATE()`);
    const openReferrals = await safeCount(`SELECT COUNT(*) AS total FROM ${referralTable} WHERE LOWER(COALESCE(status, '')) NOT IN ('resolved', 'complete')`);

    const [recentVisits] = await pool.query(
      `SELECT c.visit_id AS id, s.student_id, s.full_name AS student_name, COALESCE(c.complaint, c.diagnosis, 'Clinic review') AS complaint, c.${clinicDateColumn} AS visit_date
       FROM ${clinicTable} c
       LEFT JOIN students s ON s.student_id = c.student_id
       ORDER BY c.${clinicDateColumn} DESC, c.visit_id DESC
       LIMIT 5`,
    );

    const [stockRows] = await pool.query(
      `SELECT medicine_id AS id, medicine_name AS name, quantity, reorder_level
       FROM ${inventoryTable}
       WHERE quantity <= reorder_level
       ORDER BY quantity ASC
       LIMIT 4`,
    );

    const [contactRows] = await pool.query(
      `SELECT s.student_id AS id, s.full_name AS name
       FROM students s
       WHERE LOWER(COALESCE(s.status, '')) = 'active'
         AND NOT EXISTS (SELECT 1 FROM ${emergencyTable} c WHERE c.student_id = s.student_id)
       ORDER BY s.full_name ASC
       LIMIT 4`,
    );

    const followUpRowsQuery = immunisationHasVaccineName
      ? `SELECT i.immunisation_id AS id, s.full_name AS name, i.vaccine_name AS medicine, CONCAT('Due ', DATE_FORMAT(COALESCE(i.${immunisationDueColumn}, CURDATE()), '%d %b')) AS care
         FROM ${immunisationTable} i
         LEFT JOIN students s ON s.student_id = i.student_id
         WHERE i.date_given IS NULL OR i.${immunisationDueColumn} <= CURDATE()
         ORDER BY COALESCE(i.${immunisationDueColumn}, CURDATE()) ASC, i.immunisation_id DESC
         LIMIT 4`
      : `SELECT i.immunisation_id AS id, s.full_name AS name, 'Follow-up' AS medicine, CONCAT('Due ', DATE_FORMAT(COALESCE(i.${immunisationDueColumn}, CURDATE()), '%d %b')) AS care
         FROM ${immunisationTable} i
         LEFT JOIN students s ON s.student_id = i.student_id
         WHERE i.date_given IS NULL OR i.${immunisationDueColumn} <= CURDATE()
         ORDER BY COALESCE(i.${immunisationDueColumn}, CURDATE()) ASC, i.immunisation_id DESC
         LIMIT 4`;

    const [followUpRows] = await pool.query(followUpRowsQuery);

    const matron = matronRows[0] || {
      full_name: 'Matron',
      last_login: new Date(),
    };

    const dashboard = {
      matron: {
        name: matron.full_name || 'Matron',
        lastLogin: matron.last_login ? new Date(matron.last_login).toLocaleString() : 'Today',
      },
      alerts: [
        `${todayVisits} visits recorded today`,
        `${pendingImmunisations} immunisation follow-ups pending`,
        `${unreadNotifications} parent notifications unread`,
      ],
      stats: [
        { label: 'Active learners', value: activeStudents, tone: 'primary' },
        { label: 'Visits today', value: todayVisits, tone: 'info' },
        { label: 'Pending follow-ups', value: pendingImmunisations, tone: 'warning' },
        { label: 'Low stock', value: lowStock, tone: 'danger' },
      ],
      sickBay: (recentVisits || []).map((row) => ({
        id: row.id,
        studentId: row.student_id,
        name: row.student_name || 'Student',
        cls: 'Boarder',
        complaint: row.complaint || 'Clinic review',
        since: row.visit_date ? new Date(row.visit_date).toLocaleDateString() : 'Today',
      })),
      medRound: (followUpRows || []).map((row) => ({
        id: row.id,
        name: row.name || 'Student',
        dorm: 'Boarder',
        medicine: row.medicine || 'Medication review',
        care: row.care || 'Needs follow-up',
        done: false,
      })),
      contactIssues: (contactRows || []).map((row) => ({
        id: row.id,
        name: row.name || 'Student',
        dorm: 'Boarder',
      })),
      followUps: (followUpRows || []).map((row) => ({
        id: row.id,
        icon: 'clipboard-check-outline',
        text: `${row.name || 'Student'} · ${row.medicine || 'Follow-up'}`,
      })),
      lowStock: (stockRows || []).map((row) => ({
        id: row.id,
        name: row.name || 'Medicine',
        qty: Number(row.quantity || 0),
        reorder: Number(row.reorder_level || 0),
      })),
      chart: {
        week: [
          { label: 'Mon', value: Math.min(todayVisits, 5) },
          { label: 'Tue', value: Math.min(Math.max(0, todayVisits - 1), 6) },
          { label: 'Wed', value: Math.min(Math.max(0, todayVisits - 2), 7) },
          { label: 'Thu', value: Math.min(Math.max(0, todayVisits - 3), 5) },
          { label: 'Fri', value: Math.min(Math.max(0, todayVisits - 4), 8) },
        ],
      },
      summary: {
        activeStudents,
        todayVisits,
        lowStock,
        missingContacts,
        unreadNotifications,
        pendingImmunisations,
        openReferrals,
      },
    };

    res.json(dashboard);
  } catch (error) {
    console.error('Matron dashboard failed:', error.message);
    res.status(500).json({ error: 'Unable to load the Matron dashboard.' });
  }
});

router.post('/actions', async (req, res) => {
  try {
    const action = asDisplayValue(req.body.action || req.body.type || 'general');
    const details = asDisplayValue(req.body.details || req.body.message || req.body.reason || action);
    const studentId = Number(req.body.studentId || req.body.student_id || req.body.student?.student_id || req.body.student?.id || 0);
    const studentName = asDisplayValue(req.body.studentName || req.body.studentName || req.body.full_name || req.body.student?.full_name || '');
    const payload = req.body.payload || req.body || {};

    await pool.execute(
      'INSERT INTO matron_dashboard_actions (action_name, student_id, student_name, details, payload, created_by) VALUES (?, ?, ?, ?, ?, ?)',
      [action, studentId || null, studentName || null, details || null, JSON.stringify(payload), req.user.sub || null],
    );

    res.json({ ok: true, action, studentId: studentId || null, studentName: studentName || null });
  } catch (error) {
    console.error('Matron action log failed:', error.message);
    res.status(500).json({ error: 'Unable to record the matron action.' });
  }
});

module.exports = router;
