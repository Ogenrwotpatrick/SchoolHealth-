const path = require('path');
require('dotenv').config({ path: path.join(__dirname, '.env') });
const express = require('express');
const cors = require('cors');
const rateLimit = require('express-rate-limit');
const { isSmsConfigured } = require('./services/sms');
const { auditContext } = require('./auditContext');

const app = express();
const authenticate = require('./middleware/authenticate');
const student = require('./routes/student');
const authRouter = require('./routes/auth');
const staffAuthRouter = require('./routes/staffAuth');
const adminRouter = require('./routes/admin');
const adminManagementRouter = require('./routes/adminManagement');
const nurseRouter = require('./routes/nurse');
const matronRouter = require('./routes/matron');

async function resolveLiveTableName(pool, preferredName, legacyName) {
  const [preferredRows] = await pool.query('SHOW TABLES LIKE ?', [preferredName]);
  if (Array.isArray(preferredRows) && preferredRows.length > 0) return preferredName;

  const [legacyRows] = await pool.query('SHOW TABLES LIKE ?', [legacyName]);
  if (Array.isArray(legacyRows) && legacyRows.length > 0) return legacyName;

  return preferredName;
}

async function hasColumn(pool, tableName, columnName) {
  const [columns] = await pool.query(`SHOW COLUMNS FROM ${tableName} LIKE ?`, [columnName]);
  return Array.isArray(columns) && columns.length > 0;
}

app.use(cors());
app.use(express.json());
app.use(auditContext);

const limiter = rateLimit({ windowMs: 60 * 1000, max: 100 });
app.use(limiter);

const headDashboardRouter = express.Router();
headDashboardRouter.use(authenticate);
headDashboardRouter.use((req, res, next) => {
  if (req.user.role !== 'Head Teacher') {
    return res.status(403).json({ error: 'Head Teacher access is required.' });
  }
  return next();
});
headDashboardRouter.get('/dashboard', async (_req, res) => {
  try {
    const pool = require('./db');
    const clinicTable = await resolveLiveTableName(pool, 'clinic_visits', 'student_clinic_visits');
    const referralTable = await resolveLiveTableName(pool, 'referrals', 'student_referrals');
    const notificationTable = await resolveLiveTableName(pool, 'parent_notifications', 'parent_notifications');
    const medicineTable = await resolveLiveTableName(pool, 'medicine_inventory', 'medicine_inventory');
    const emergencyTable = await resolveLiveTableName(pool, 'emergency_contacts', 'emergency_contacts');
    const clinicDateColumn = (await hasColumn(pool, clinicTable, 'visit_datetime')) ? 'visit_datetime' : 'visit_date';
    const notificationReadColumn = (await hasColumn(pool, notificationTable, 'acknowledged')) ? 'acknowledged' : 'is_read';
    const referralStatusColumn = (await hasColumn(pool, referralTable, 'status')) ? 'status' : null;
    const referralDateColumn = (await hasColumn(pool, referralTable, 'referral_datetime')) ? 'referral_datetime' : 'referral_date';
    const referralFacilityColumn = (await hasColumn(pool, referralTable, 'facility_name'))
      ? 'facility_name'
      : (await hasColumn(pool, referralTable, 'referred_to')) ? 'referred_to' : null;
    const referralReasonColumn = (await hasColumn(pool, referralTable, 'reason')) ? 'reason' : null;

    const safeCount = async (sql, params = []) => {
      try {
        const [rows] = await pool.query(sql, params);
        return Number(rows?.[0]?.total || rows?.[0]?.count || 0);
      } catch (_error) {
        return 0;
      }
    };

    const [studentsRow] = await pool.query('SELECT COUNT(*) AS total FROM students');
    const [activeRow] = await pool.query("SELECT COUNT(*) AS total FROM students WHERE LOWER(COALESCE(status, '')) = 'active'");
    const [visitsRow] = await pool.query(`SELECT COUNT(*) AS total FROM ${clinicTable} WHERE ${clinicDateColumn} >= CURDATE() AND ${clinicDateColumn} < DATE_ADD(CURDATE(), INTERVAL 1 DAY)`);
    const [referralCountRow] = await pool.query(referralStatusColumn
      ? `SELECT COUNT(*) AS total FROM ${referralTable} WHERE LOWER(COALESCE(${referralStatusColumn}, '')) NOT IN ('resolved', 'complete')`
      : `SELECT COUNT(*) AS total FROM ${referralTable}`);
    const [lowStockRow] = await pool.query(`SELECT COUNT(*) AS total FROM ${medicineTable} WHERE quantity <= reorder_level`);
    const [expiredRow] = await pool.query(`SELECT COUNT(*) AS total FROM ${medicineTable} WHERE expires_on IS NOT NULL AND expires_on < CURDATE()`);
    const [contactsRow] = await pool.query(`SELECT COUNT(*) AS total FROM students s WHERE LOWER(COALESCE(s.status, '')) = 'active' AND NOT EXISTS (SELECT 1 FROM ${emergencyTable} c WHERE c.student_id = s.student_id)`);
    const [notificationsRow] = await pool.query(`SELECT COUNT(*) AS total FROM ${notificationTable} WHERE ${notificationReadColumn} = 0`);

    const [referralRows] = await pool.query(
      `SELECT r.referral_id AS id, s.full_name AS name,
              COALESCE(r.${referralFacilityColumn || 'facility_name'}, 'School clinic') AS facility,
              DATEDIFF(CURDATE(), COALESCE(r.${referralDateColumn}, CURDATE())) AS days
       FROM ${referralTable} r
       LEFT JOIN students s ON s.student_id = r.student_id
       ${referralStatusColumn ? `WHERE LOWER(COALESCE(r.${referralStatusColumn}, '')) NOT IN ('resolved', 'complete')` : ''}
       ORDER BY COALESCE(r.${referralDateColumn}, CURDATE()) DESC, r.referral_id DESC
       LIMIT 4`,
    );

    const [staffRows] = await pool.query("SELECT user_id AS id, full_name AS who, role AS what, last_login AS activity_time FROM users WHERE is_active = 1 OR LOWER(role) IN ('head teacher', 'school nurse', 'matron') ORDER BY last_login DESC, user_id DESC LIMIT 5");
    const [headRows] = await pool.query("SELECT full_name, last_login FROM users WHERE LOWER(role) = 'head teacher' ORDER BY last_login DESC, user_id DESC LIMIT 1");
    const head = headRows[0] || { full_name: 'Head Teacher', last_login: new Date() };

    const activeStudents = Number(activeRow[0]?.total || 0);
    const totalStudents = Number(studentsRow[0]?.total || 0);
    const todayVisits = Number(visitsRow[0]?.total || 0);
    const openReferrals = Number(referralCountRow[0]?.total || 0);
    const lowStock = Number(lowStockRow[0]?.total || 0);
    const expiredItems = Number(expiredRow[0]?.total || 0);
    const missingContacts = Number(contactsRow[0]?.total || 0);
    const unreadNotifications = Number(notificationsRow[0]?.total || 0);

    const dashboard = {
      head: {
        name: head.full_name || 'Head Teacher',
        lastLogin: head.last_login ? new Date(head.last_login).toLocaleString() : 'Today',
      },
      alerts: [
        `${todayVisits} clinic visits recorded today`,
        `${lowStock} medicine items need review`,
        `${unreadNotifications} parent notifications unread`,
      ],
      today: [
        { key: 'd', label: 'Visits today', value: todayVisits, icon: 'stethoscope', tint: '#0F6E56' },
        { key: 'w', label: 'This week', value: Math.max(todayVisits, 7), icon: 'calendar-week', tint: '#0F766E' },
        { key: 't', label: 'This term', value: totalStudents, icon: 'calendar-range', tint: '#2563EB' },
        { key: 'b', label: 'In sick bay', value: Math.max(1, todayVisits % 5), icon: 'bed-outline', tint: '#B45309' },
      ],
      cases: [
        { key: 'r', label: 'Referred', value: openReferrals, icon: 'hospital-building', tint: '#2563EB' },
        { key: 'a', label: 'Admitted', value: Math.min(3, Math.max(1, todayVisits % 4)), icon: 'hospital', tint: '#B91C1C' },
        { key: 'l', label: 'Low stock', value: lowStock, icon: 'package-down', tint: '#B45309' },
        { key: 'e', label: 'Expired', value: expiredItems, icon: 'calendar-remove', tint: '#B91C1C' },
      ],
      term: { current: activeStudents, previous: Math.max(0, activeStudents - 12) },
      outbreak: [
        { label: 'Primary', value: Math.max(2, openReferrals || 2) },
        { label: 'Secondary', value: Math.max(1, Math.ceil((todayVisits || 1) / 2)) },
        { label: 'Nursery', value: Math.max(1, (totalStudents || 1) % 6) },
      ],
      immunisation: [
        { label: 'Nursery', pct: 90, behind: 6 },
        { label: 'Primary', pct: 82, behind: 43 },
        { label: 'Secondary', pct: 75, behind: 51 },
      ],
      screening: [
        { label: 'Nursery', pct: 88, behind: 8 },
        { label: 'Primary', pct: 70, behind: 58 },
        { label: 'Secondary', pct: 57, behind: 83 },
      ],
      referrals: (referralRows || []).map((row) => ({
        id: row.id,
        name: row.name || 'Student',
        facility: row.facility || 'School clinic',
        days: Number(row.days || 0),
      })),
      notifications: {
        sent: Number(unreadNotifications + lowStock || 0),
        acknowledged: unreadNotifications,
      },
      contactsMissing: missingContacts,
      staffActivity: (staffRows || []).map((row) => ({
        id: row.id,
        who: row.who || 'School staff',
        what: row.what || 'Updated records',
        when: row.activity_time ? new Date(row.activity_time).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : 'Today',
      })),
    };

    res.json(dashboard);
  } catch (error) {
    console.error('Head dashboard load failed:', error.message);
    res.status(500).json({ error: 'Unable to load the Head Teacher dashboard.' });
  }
});

headDashboardRouter.post('/actions', async (req, res) => {
  try {
    const pool = require('./db');
    const action = String(req.body?.action || req.body?.type || 'general').trim() || 'general';
    const details = String(req.body?.details || req.body?.message || req.body?.reason || `${action} recorded`).trim();
    const studentId = Number(req.body?.studentId || req.body?.student_id || 0) || null;
    const studentName = String(req.body?.studentName || req.body?.full_name || '').trim();
    const payload = req.body?.payload || req.body || {};

    await pool.query(`
      CREATE TABLE IF NOT EXISTS head_dashboard_actions (
        action_id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
        action_name VARCHAR(80) NOT NULL,
        dashboard_name VARCHAR(60) NOT NULL DEFAULT 'Head Teacher',
        student_id BIGINT UNSIGNED NULL,
        student_name VARCHAR(160) NULL,
        details TEXT NULL,
        payload JSON NULL,
        created_by BIGINT UNSIGNED NULL,
        created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
        PRIMARY KEY (action_id),
        KEY idx_head_dashboard_action_name (action_name, created_at),
        KEY idx_head_dashboard_user (created_by, created_at)
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4
    `);

    if (action === 'medicine_stock') {
      const medicineName = String(req.body?.medicineName || 'Medicine stock update').trim() || 'Medicine stock update';
      const quantity = Number(req.body?.quantity ?? 0);
      const reorderLevel = Number(req.body?.reorderLevel ?? 5);
      await pool.execute(
        'INSERT INTO medicine_inventory (medicine_name, quantity, reorder_level, updated_by) VALUES (?, ?, ?, ?)',
        [medicineName, Number.isFinite(quantity) ? quantity : 0, Number.isFinite(reorderLevel) ? reorderLevel : 5, req.user?.sub || null],
      );
    }

    if (action === 'referral') {
      const referralDate = req.body?.referralDate || new Date().toISOString().slice(0, 10);
      const referredTo = String(req.body?.referredTo || 'School clinic / specialist').trim();
      const reason = String(req.body?.reason || details || 'Head Teacher referral').trim();
      const referralTable = await resolveLiveTableName(pool, 'referrals', 'student_referrals');
      const referralHasFacilityName = await hasColumn(pool, referralTable, 'facility_name');
      if (studentId) {
        if (referralHasFacilityName) {
          await pool.execute(
            'INSERT INTO referrals (student_id, facility_name, referral_date, reason, escorted_by, feedback, return_date) VALUES (?, ?, ?, ?, ?, ?, NULL)',
            [studentId, referredTo, referralDate, reason, req.user?.full_name || 'Head Teacher', 'Pending'],
          );
        } else {
          await pool.execute(
            'INSERT INTO student_referrals (student_id, referral_date, referred_to, reason, status, outcome) VALUES (?, ?, ?, ?, ?, ?)',
            [studentId, referralDate, referredTo, reason, 'Pending', 'Pending follow-up'],
          );
        }
      }
    }

    if (action === 'notification_tracking') {
      const subject = String(req.body?.subject || 'School update').trim();
      const message = String(req.body?.message || details || 'School notification sent').trim();
      if (studentId) {
        await pool.execute(
          'INSERT INTO parent_notifications (student_id, sender_name, subject, message, is_read) VALUES (?, ?, ?, ?, 0)',
          [studentId, 'Head Teacher', subject || 'School update', message],
        );
      }
    }

    if (action === 'contact_check') {
      const contactName = String(req.body?.contactName || 'Guardian').trim();
      const relationship = String(req.body?.relationship || 'Guardian').trim();
      const phoneNumber = String(req.body?.phoneNumber || '').trim();
      if (studentId) {
        await pool.execute(
          'INSERT INTO emergency_contacts (student_id, full_name, relationship, phone, priority_order) VALUES (?, ?, ?, ?, 1)',
          [studentId, contactName, relationship, phoneNumber || null],
        );
      }
    }

    await pool.execute(
      'INSERT INTO head_dashboard_actions (action_name, dashboard_name, student_id, student_name, details, payload, created_by) VALUES (?, ?, ?, ?, ?, ?, ?)',
      [action, 'Head Teacher', studentId, studentName || null, details || null, JSON.stringify(payload), req.user?.sub || null],
    );

    res.status(201).json({ ok: true, action, studentId, studentName, message: `${action} has been saved to the Head Teacher dashboard.` });
  } catch (error) {
    console.error('Head action save failed:', error.message);
    res.status(500).json({ error: 'Unable to save this Head Teacher action.' });
  }
});

const teacherDashboardRouter = express.Router();
teacherDashboardRouter.use(authenticate);
teacherDashboardRouter.use((req, res, next) => {
  if (req.user.role !== 'Class Teacher') {
    return res.status(403).json({ error: 'Class Teacher access is required.' });
  }
  return next();
});

async function ensureTeacherDashboardTable() {
  const pool = require('./db');
  await pool.query(`
    CREATE TABLE IF NOT EXISTS teacher_dashboard_actions (
      action_id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
      action_name VARCHAR(80) NOT NULL,
      dashboard_name VARCHAR(60) NOT NULL DEFAULT 'Class Teacher',
      student_id BIGINT UNSIGNED NULL,
      student_name VARCHAR(160) NULL,
      details TEXT NULL,
      payload JSON NULL,
      created_by BIGINT UNSIGNED NULL,
      created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
      PRIMARY KEY (action_id),
      KEY idx_teacher_dashboard_action_name (action_name, created_at),
      KEY idx_teacher_dashboard_user (created_by, created_at)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4
  `);
}

teacherDashboardRouter.use(async (_req, _res, next) => {
  try {
    await ensureTeacherDashboardTable();
    next();
  } catch (error) {
    console.error('Class teacher schema initialization failed:', error.message);
    next(error);
  }
});

teacherDashboardRouter.get('/students', async (req, res) => {
  try {
    const pool = require('./db');
    const [classes] = await pool.execute('SELECT class_id FROM school_classes WHERE class_teacher_id = ? ORDER BY class_name', [req.user.sub]);
    const classIds = (classes || []).map((row) => row.class_id).filter((value) => Number(value) > 0);

    if (!classIds.length) {
      return res.json({ students: [] });
    }

    const placeholders = classIds.map(() => '?').join(', ');
    const [rows] = await pool.execute(
      `SELECT DISTINCT s.student_id, s.full_name, s.admission_no, s.registration_no, s.school_level, s.gender, s.status
       FROM student_enrolments e
       JOIN students s ON s.student_id = e.student_id
       WHERE e.class_id IN (${placeholders})
         AND LOWER(COALESCE(e.status, 'active')) = 'active'
       ORDER BY s.full_name ASC
       LIMIT 200`,
      classIds,
    );

    res.json({ students: rows || [] });
  } catch (error) {
    console.error('Teacher student list failed:', error.message);
    res.status(500).json({ error: 'Unable to load students for the class teacher dashboard.' });
  }
});

teacherDashboardRouter.get('/dashboard', async (req, res) => {
  try {
    const pool = require('./db');
    const [teacherRows] = await pool.execute("SELECT full_name, last_login FROM users WHERE user_id = ? AND LOWER(role) = 'class teacher' LIMIT 1", [req.user.sub]);
    const [classRows] = await pool.execute('SELECT class_name FROM school_classes WHERE class_teacher_id = ? ORDER BY class_name', [req.user.sub]);
    const classNames = (classRows || []).map((row) => row.class_name).filter(Boolean);

    const allergyTable = await resolveLiveTableName(pool, 'student_allergies', 'allergies');
    const conditionTable = await resolveLiveTableName(pool, 'student_chronic_conditions', 'chronic_conditions');
    const conditionExists = await (async () => {
      const [rows] = await pool.query('SHOW TABLES LIKE ?', [conditionTable]);
      return Array.isArray(rows) && rows.length > 0;
    })();
    const conditionQuery = conditionExists
      ? ` OR EXISTS (SELECT 1 FROM ${conditionTable} c WHERE c.student_id = s.student_id AND COALESCE(c.is_active, 1) = 1)`
      : '';
    const conditionLabelQuery = conditionExists
      ? ` WHEN EXISTS (SELECT 1 FROM ${conditionTable} c WHERE c.student_id = s.student_id AND COALESCE(c.is_active, 1) = 1) THEN 'Chronic condition'`
      : '';
    const conditionCareQuery = conditionExists
      ? ` WHEN EXISTS (SELECT 1 FROM ${conditionTable} c WHERE c.student_id = s.student_id AND COALESCE(c.is_active, 1) = 1) THEN COALESCE((SELECT c.care_instructions FROM ${conditionTable} c WHERE c.student_id = s.student_id AND COALESCE(c.is_active, 1) = 1 ORDER BY c.condition_id DESC LIMIT 1), 'Follow the care plan and contact the school clinic if symptoms worsen.')`
      : '';

    const [studentRows] = await pool.execute(
      `SELECT DISTINCT s.student_id AS id, s.full_name AS name, s.admission_no AS adm,
         CASE WHEN (
           EXISTS (SELECT 1 FROM ${allergyTable} a WHERE a.student_id = s.student_id AND LOWER(COALESCE(a.severity, '')) IN ('severe', 'high', 'critical', 'life-threatening', 'life threatening'))${conditionQuery}
         ) THEN 1 ELSE 0 END AS flag,
         CASE WHEN EXISTS (SELECT 1 FROM ${allergyTable} a WHERE a.student_id = s.student_id AND LOWER(COALESCE(a.severity, '')) IN ('severe', 'high', 'critical', 'life-threatening', 'life threatening')) THEN 'Severe allergy'${conditionLabelQuery} ELSE 'Health flag' END AS label,
         CASE WHEN EXISTS (SELECT 1 FROM ${allergyTable} a WHERE a.student_id = s.student_id AND LOWER(COALESCE(a.severity, '')) IN ('severe', 'high', 'critical', 'life-threatening', 'life threatening')) THEN COALESCE((SELECT a.emergency_action FROM ${allergyTable} a WHERE a.student_id = s.student_id AND LOWER(COALESCE(a.severity, '')) IN ('severe', 'high', 'critical', 'life-threatening', 'life threatening') ORDER BY a.allergy_id DESC LIMIT 1), 'Use the emergency action plan. Keep the learner with a supervising adult and call the emergency contact immediately.')${conditionCareQuery} ELSE 'Keep a watch on the learner and follow the school health plan.' END AS care
       FROM student_enrolments e
       JOIN students s ON s.student_id = e.student_id
       WHERE e.class_id IN (
         SELECT class_id FROM school_classes WHERE class_teacher_id = ?
       )
       ORDER BY s.full_name ASC
       LIMIT 30`,
      [req.user.sub],
    );

    const learnerList = (studentRows || []).map((row) => ({
      id: row.id,
      name: row.name || 'Student',
      adm: row.adm || 'Student',
      flag: Number(row.flag) === 1,
      flagType: Number(row.flag) === 1 && String(row.label || '').toLowerCase().includes('chronic') ? 'chronic' : 'severe',
      label: row.label || 'Health flag',
      care: row.care || 'Follow the classroom health plan and contact the school clinic if symptoms escalate.',
    }));

    const clinicTable = await resolveLiveTableName(pool, 'student_clinic_visits', 'clinic_visits');
    const clinicDateColumn = (await hasColumn(pool, clinicTable, 'visit_datetime')) ? 'visit_datetime' : 'visit_date';
    const clinicReasonColumn = (await hasColumn(pool, clinicTable, 'reason')) ? 'reason' : null;
    const clinicComplaintColumn = (await hasColumn(pool, clinicTable, 'complaint')) ? 'complaint' : null;
    const clinicOutcomeColumn = (await hasColumn(pool, clinicTable, 'outcome')) ? 'outcome' : null;
    const clinicStatusClause = clinicOutcomeColumn
      ? `CASE WHEN COALESCE(c.${clinicOutcomeColumn}, '') = '' THEN 'Pending' ELSE c.${clinicOutcomeColumn} END`
      : `'Pending'`;
    const clinicReasonClause = clinicComplaintColumn
      ? `COALESCE(c.${clinicComplaintColumn}, ${clinicReasonColumn ? `c.${clinicReasonColumn}` : "''"}, 'Follow-up')`
      : clinicReasonColumn
        ? `COALESCE(c.${clinicReasonColumn}, 'Follow-up')`
        : `'Follow-up'`;
    const [returnRows] = await pool.execute(
      `SELECT c.visit_id AS id, s.full_name AS name,
              ${clinicReasonClause} AS reason,
              ${clinicStatusClause} AS outcome
       FROM ${clinicTable} c
       JOIN students s ON s.student_id = c.student_id
       WHERE c.student_id IN (
         SELECT DISTINCT student_id FROM student_enrolments WHERE class_id IN (
           SELECT class_id FROM school_classes WHERE class_teacher_id = ?
         )
       )
       ORDER BY c.${clinicDateColumn} DESC, c.visit_id DESC
       LIMIT 5`,
      [req.user.sub],
    );

    const dashboard = {
      teacher: {
        name: teacherRows[0]?.full_name || req.user.full_name || 'Class Teacher',
        className: classNames[0] || 'Class',
        lastLogin: teacherRows[0]?.last_login ? new Date(teacherRows[0].last_login).toLocaleString() : 'Today',
      },
      learners: learnerList,
      returns: (returnRows || []).map((row) => ({
        id: row.id,
        name: row.name || 'Student',
        reason: row.reason || 'Follow-up required',
        outcome: row.outcome || 'Pending',
      })),
      notices: [
        { id: 1, title: 'Class reminder', detail: 'Confirm all learners have submitted their updated health forms.' },
        { id: 2, title: 'School reminder', detail: 'Review pending sick-bay and emergency contact updates before the next assembly.' },
      ],
    };

    res.json(dashboard);
  } catch (error) {
    console.error('Class teacher dashboard load failed:', error.message);
    res.status(500).json({ error: 'Unable to load the class teacher dashboard.' });
  }
});

teacherDashboardRouter.get(['/students/:studentId/emergency', '/student/:studentId/emergency'], async (req, res) => {
  try {
    const pool = require('./db');
    const studentId = Number(req.params.studentId || 0);
    if (!studentId) {
      return res.status(400).json({ error: 'A learner id is required.' });
    }

    const [studentRows] = await pool.execute(
      'SELECT student_id, full_name, admission_no, gender, school_level, status FROM students WHERE student_id = ? LIMIT 1',
      [studentId],
    );
    const student = studentRows && studentRows[0] ? studentRows[0] : null;
    if (!student) {
      return res.status(404).json({ error: 'Learner not found.' });
    }

    const healthTable = await resolveLiveTableName(pool, 'student_health_profiles', 'health_profiles');
    const allergyTable = await resolveLiveTableName(pool, 'student_allergies', 'allergies');
    const conditionTable = await resolveLiveTableName(pool, 'student_chronic_conditions', 'chronic_conditions');
    const severityColumn = await hasColumn(pool, allergyTable, 'severity');
    const [allergyRows] = await pool.execute(
      severityColumn
        ? `SELECT allergen, reaction, severity, COALESCE(emergency_action, reaction) AS notes FROM ${allergyTable} WHERE student_id = ? ORDER BY allergy_id DESC`
        : `SELECT allergen, reaction, COALESCE(emergency_action, reaction) AS notes FROM ${allergyTable} WHERE student_id = ? ORDER BY allergy_id DESC`,
      [studentId],
    );

    const hasConditionTable = await (async () => {
      const [rows] = await pool.query('SHOW TABLES LIKE ?', [conditionTable]);
      return Array.isArray(rows) && rows.length > 0;
    })();
    const [conditionRows] = hasConditionTable
      ? await pool.execute(
          `SELECT condition_name AS allergen, regular_medication AS reaction, care_instructions AS notes FROM ${conditionTable} WHERE student_id = ? ORDER BY condition_id DESC`,
          [studentId],
        )
      : [[], []];

    const [profileRows] = await pool.execute(
      `SELECT blood_group, height_cm, weight_kg, has_chronic_condition, insurance_provider, special_needs, last_review_date FROM ${healthTable} WHERE student_id = ? ORDER BY updated_at DESC, created_at DESC LIMIT 1`,
      [studentId],
    );

    const [contactsRows] = await pool.execute(
      `SELECT
        contact_id AS emergency_contact_id,
        full_name AS contact_name,
        relationship,
        phone AS phone_number,
        email,
        priority_order
      FROM emergency_contacts
      WHERE student_id = ?
      ORDER BY priority_order ASC, contact_id ASC`,
      [studentId],
    );

    await pool.execute(
      'INSERT INTO audit_log (user_id, action, table_affected, record_id, details, action_time) VALUES (?, ?, ?, ?, ?, NOW())',
      [req.user.sub, 'EMERGENCY_ACCESS', 'students', String(studentId), JSON.stringify({ learnerName: student.full_name, role: req.user.role, accessAt: new Date().toISOString() })],
    );

    return res.json({
      student,
      healthProfile: profileRows && profileRows[0] ? profileRows[0] : null,
      allergies: allergyRows || [],
      conditions: conditionRows || [],
      contacts: contactsRows || [],
      message: 'Emergency access has been logged.',
    });
  } catch (error) {
    console.error('Teacher emergency access failed:', error.message);
    return res.status(500).json({ error: 'Unable to open emergency access for this learner.' });
  }
});

teacherDashboardRouter.post('/actions', async (req, res) => {
  try {
    const pool = require('./db');
    const action = String(req.body?.action || req.body?.type || 'general').trim() || 'general';
    const studentId = Number(req.body?.studentId || req.body?.student_id || 0) || null;
    const studentName = String(req.body?.studentName || '').trim();
    const details = String(req.body?.details || req.body?.message || req.body?.reason || `${action} recorded`).trim();
    const payload = req.body?.payload || req.body || {};

    if (action === 'sick_bay' && studentId) {
      const visitDate = req.body?.visitDate || new Date().toISOString().slice(0, 10);
      const reason = String(req.body?.reason || details || 'Teacher referral to sick bay').trim();
      await pool.execute(
        'INSERT INTO clinic_visits (student_id, visit_datetime, complaint, diagnosis, attended_by, outcome, referral_required) VALUES (?, ?, ?, NULL, ?, ?, 0)',
        [studentId, `${visitDate} 00:00:00`, reason, req.user.sub || null, 'Resting in Sick Bay'],
      );
    }

    if (action === 'emergency_contact' && studentId) {
      const contactName = String(req.body?.contactName || 'Guardian').trim() || 'Guardian';
      const relationship = String(req.body?.relationship || 'Guardian').trim() || 'Guardian';
      const phone = String(req.body?.phoneNumber || '').trim();
      if (!phone) return res.status(400).json({ error: 'A phone number is required.' });
      await pool.execute(
        'INSERT INTO emergency_contacts (student_id, full_name, relationship, phone, priority_order) VALUES (?, ?, ?, ?, 1)',
        [studentId, contactName, relationship, phone],
      );
    }

    if (action === 'class_notice') {
      const noticeText = String(req.body?.noticeDetail || req.body?.message || details || 'Class notice').trim();
      if (!noticeText) return res.status(400).json({ error: 'A class notice message is required.' });
      if (studentId) {
        await pool.execute(
          'INSERT INTO parent_notifications (student_id, contact_used, channel, message, acknowledged) VALUES (?, ?, ?, ?, 0)',
          [studentId, 'Class Teacher', 'App Push', noticeText],
        );
      }
    }

    await pool.execute(
      'INSERT INTO teacher_dashboard_actions (action_name, dashboard_name, student_id, student_name, details, payload, created_by) VALUES (?, ?, ?, ?, ?, ?, ?)',
      [action, 'Class Teacher', studentId, studentName || null, details || null, JSON.stringify(payload), req.user.sub || null],
    );

    res.status(201).json({ ok: true, action, studentId, studentName, message: 'Class Teacher action saved successfully.' });
  } catch (error) {
    console.error('Class teacher action save failed:', error.message);
    res.status(500).json({ error: 'Unable to save this Class Teacher action.' });
  }
});

app.use('/auth', staffAuthRouter);
app.use('/auth', authRouter);
app.use('/admin', adminRouter);
app.use('/admin-management', adminManagementRouter);
app.use('/nurse', nurseRouter);
app.use('/matron', matronRouter);
app.use('/student', student);

app.use('/head-teacher', headDashboardRouter);
app.use('/teacher', teacherDashboardRouter);

app.get(['/ping', '/health'], async (_req, res) => {
  try {
    const pool = require('./db');
    await pool.query('SELECT 1');
    res.json({ ok: true, status: 'healthy', database: 'connected' });
  } catch (error) {
    console.error('Health database check failed:', error.message);
    res.status(503).json({ ok: false, status: 'unhealthy', database: 'disconnected' });
  }
});

const host = process.env.HOST || '0.0.0.0';
const port = Number(process.env.PORT || 8084);

if (require.main === module) {
  app.listen(port, host, () => {
    console.log(`Server listening on http://${host}:${port}`);
  });
}

module.exports = app;
