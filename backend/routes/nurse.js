const express = require('express');
const pool = require('../db');
const authenticate = require('../middleware/authenticate');

const router = express.Router();
router.use(authenticate);
router.use((req, res, next) => {
  if (!['School Nurse', 'Matron'].includes(req.user.role)) {
    return res.status(403).json({ error: 'School Nurse or Matron access is required.' });
  }
  return next();
});

async function ensureNurseTables() {
  await pool.query(`
    CREATE TABLE IF NOT EXISTS nurse_dashboard_actions (
      action_id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
      action_name VARCHAR(80) NOT NULL,
      student_id BIGINT UNSIGNED NULL,
      student_name VARCHAR(160) NULL,
      details TEXT NULL,
      payload JSON NULL,
      created_by BIGINT UNSIGNED NULL,
      created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
      PRIMARY KEY (action_id),
      KEY idx_nurse_actions_student (student_id, created_at),
      KEY idx_nurse_actions_name (action_name, created_at)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4
  `);
}

async function findStudentId(studentId, studentName, admissionNo, directPayload = {}) {
  const candidateIds = [studentId, directPayload.student_id, directPayload.studentId, directPayload.id, directPayload.student?.student_id, directPayload.student?.id];
  for (const candidate of candidateIds) {
    if (Number.isFinite(Number(candidate)) && Number(candidate) > 0) {
      return Number(candidate);
    }
  }

  const queries = [
    ['SELECT student_id FROM students WHERE LOWER(TRIM(full_name)) = LOWER(TRIM(?)) LIMIT 1', studentName],
    ['SELECT student_id FROM students WHERE LOWER(TRIM(admission_no)) = LOWER(TRIM(?)) LIMIT 1', admissionNo],
    ['SELECT student_id FROM students WHERE LOWER(TRIM(full_name)) = LOWER(TRIM(?)) LIMIT 1', directPayload.studentName],
    ['SELECT student_id FROM students WHERE LOWER(TRIM(admission_no)) = LOWER(TRIM(?)) LIMIT 1', directPayload.admissionNo],
  ];

  for (const [sql, value] of queries) {
    if (!value || !String(value).trim()) continue;
    const [rows] = await pool.execute(sql, [String(value).trim()]);
    if (rows && rows[0]) return Number(rows[0].student_id);
  }

  return null;
}

async function getNotificationInsertDetails() {
  const [columnRows] = await pool.query('SHOW COLUMNS FROM parent_notifications');
  const columns = new Set((columnRows || []).map((column) => column.Field));

  if (columns.has('sender_name') && columns.has('subject') && columns.has('is_read')) {
    return {
      columns: ['student_id', 'sender_name', 'subject', 'message', 'is_read'],
      placeholders: '?, ?, ?, ?, 0',
      values: (studentId, subject, message) => [studentId, 'School Nurse', subject, message],
    };
  }

  if (columns.has('contact_used') && columns.has('channel') && columns.has('acknowledged')) {
    return {
      columns: ['student_id', 'contact_used', 'channel', 'message', 'acknowledged'],
      placeholders: '?, ?, ?, ?, 0',
      values: (studentId, subject, message) => [studentId, 'SMS', subject || 'SMS', message],
    };
  }

  if (columns.has('sender_name') && columns.has('subject')) {
    return {
      columns: ['student_id', 'sender_name', 'subject', 'message', 'is_read'],
      placeholders: '?, ?, ?, ?, 0',
      values: (studentId, subject, message) => [studentId, 'School Nurse', subject, message],
    };
  }

  return {
    columns: ['student_id', 'sender_name', 'subject', 'message', 'is_read'],
    placeholders: '?, ?, ?, ?, 0',
    values: (studentId, subject, message) => [studentId, 'School Nurse', subject || 'Health update', message],
  };
}

async function safeStudentSummary(studentId) {
  if (!studentId) return null;
  const [rows] = await pool.execute(
    'SELECT student_id, full_name, admission_no, status FROM students WHERE student_id = ? LIMIT 1',
    [studentId],
  );
  return rows[0] || null;
}

function asDisplayValue(value) {
  if (value === null || value === undefined) return '';
  return String(value).trim();
}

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

router.use(async (_req, _res, next) => {
  try {
    await ensureNurseTables();
    next();
  } catch (error) {
    console.error('Nurse schema initialization failed:', error.message);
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
       LIMIT 200`,
    );
    res.json({ students: rows || [] });
  } catch (error) {
    console.error('Nurse student list failed:', error.message);
    res.status(500).json({ error: 'Unable to load learners for the nurse dashboard.' });
  }
});

router.get('/dashboard', async (_req, res) => {
  try {
    const clinicTable = await resolveLiveTableName(pool, 'clinic_visits', 'student_clinic_visits');
    const referralTable = await resolveLiveTableName(pool, 'referrals', 'student_referrals');
    const immunisationTable = await resolveLiveTableName(pool, 'immunisations', 'student_immunisations');
    const notificationTable = await resolveLiveTableName(pool, 'parent_notifications', 'parent_notifications');
    const clinicDateColumn = (await hasColumn(pool, clinicTable, 'visit_datetime')) ? 'visit_datetime' : 'visit_date';
    const notificationReadColumn = (await hasColumn(pool, notificationTable, 'acknowledged')) ? 'acknowledged' : 'is_read';
    const notificationHasSubject = await hasColumn(pool, notificationTable, 'subject');
    const notificationSortColumn = (await hasColumn(pool, notificationTable, 'sent_at')) ? 'sent_at' : 'created_at';
    const immunisationDueColumn = (await hasColumn(pool, immunisationTable, 'next_due_date')) ? 'next_due_date' : 'due_date';
    const hasVaccineNameColumn = await hasColumn(pool, immunisationTable, 'vaccine_name');

    const [nurseRows] = await pool.execute(
      "SELECT full_name, username, email, last_login FROM users WHERE LOWER(role) = 'school nurse' ORDER BY last_login DESC, user_id DESC LIMIT 1",
    );

    const nurse = nurseRows[0] || {
      full_name: 'Mary Nurse',
      username: 'mary.nurse',
      email: 'mary.nurse@school.ac.ug',
      last_login: new Date(),
    };

    const [todayVisitRows] = await pool.query(`SELECT COUNT(*) AS total FROM ${clinicTable} WHERE ${clinicDateColumn} >= CURDATE() AND ${clinicDateColumn} < DATE_ADD(CURDATE(), INTERVAL 1 DAY)`);
    const [pendingReferralRows] = await pool.query(`SELECT COUNT(*) AS total FROM ${referralTable} WHERE ${await hasColumn(pool, referralTable, 'return_date') ? 'return_date IS NULL OR return_date >= CURDATE()' : '1 = 1'}`);
    const [pendingImmunisationRows] = await pool.query(`SELECT COUNT(*) AS total FROM ${immunisationTable} WHERE date_given IS NULL OR ${immunisationDueColumn} <= CURDATE()`);
    const [unreadRows] = await pool.query(`SELECT COUNT(*) AS total FROM ${notificationTable} WHERE ${notificationReadColumn} = 0`);

    const referralDateColumn = (await hasColumn(pool, referralTable, 'referral_date')) ? 'referral_date' : (await hasColumn(pool, referralTable, 'created_at')) ? 'created_at' : 'visit_date';

    const [monthlyVisitRows] = await pool.query(
      `SELECT DATE_FORMAT(${clinicDateColumn}, '%b') AS label, COUNT(*) AS total
       FROM ${clinicTable}
       WHERE ${clinicDateColumn} >= DATE_SUB(CURDATE(), INTERVAL 5 MONTH)
       GROUP BY YEAR(${clinicDateColumn}), MONTH(${clinicDateColumn})
       ORDER BY YEAR(${clinicDateColumn}), MONTH(${clinicDateColumn})`,
    );

    const [weeklyVisitRows] = await pool.query(
      `SELECT DATE_FORMAT(${clinicDateColumn}, '%a') AS label, COUNT(*) AS total
       FROM ${clinicTable}
       WHERE ${clinicDateColumn} >= DATE_SUB(CURDATE(), INTERVAL 6 DAY)
       GROUP BY DATE(${clinicDateColumn})
       ORDER BY DATE(${clinicDateColumn}) ASC`,
    );

    const [weeklyReferralRows] = await pool.query(
      `SELECT DATE_FORMAT(${referralDateColumn}, '%a') AS label, COUNT(*) AS total
       FROM ${referralTable}
       WHERE ${referralDateColumn} >= DATE_SUB(CURDATE(), INTERVAL 6 DAY)
       GROUP BY DATE(${referralDateColumn})
       ORDER BY DATE(${referralDateColumn}) ASC`,
    );

    const lineChart = (monthlyVisitRows || []).map((row) => ({
      label: row.label || 'Month',
      value: Number(row.total || 0),
    }));

    const groupedVisitMap = new Map();
    (weeklyVisitRows || []).forEach((row) => {
      groupedVisitMap.set(row.label || 'Day', Number(row.total || 0));
    });

    const groupedReferralMap = new Map();
    (weeklyReferralRows || []).forEach((row) => {
      groupedReferralMap.set(row.label || 'Day', Number(row.total || 0));
    });

    const groupedChart = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun']
      .filter((label) => groupedVisitMap.has(label) || groupedReferralMap.has(label))
      .map((label) => ({
        label,
        primary: groupedVisitMap.get(label) || 0,
        secondary: groupedReferralMap.get(label) || 0,
      }));

    const clinicReasonColumn = (await hasColumn(pool, clinicTable, 'reason')) ? 'reason' : null;
    const clinicComplaintColumn = (await hasColumn(pool, clinicTable, 'complaint')) ? 'complaint' : null;
    let clinicReasonClause = "'Follow-up'";

    if (clinicComplaintColumn && clinicReasonColumn) {
      clinicReasonClause = `COALESCE(c.${clinicComplaintColumn}, c.${clinicReasonColumn}, 'Follow-up')`;
    } else if (clinicComplaintColumn) {
      clinicReasonClause = `COALESCE(c.${clinicComplaintColumn}, 'Follow-up')`;
    } else if (clinicReasonColumn) {
      clinicReasonClause = `COALESCE(c.${clinicReasonColumn}, 'Follow-up')`;
    }

    const [visitRows] = await pool.query(
      `SELECT c.visit_id AS id, c.student_id, c.${clinicDateColumn} AS visit_date, ${clinicReasonClause} AS reason, c.diagnosis, s.full_name AS student_name
       FROM ${clinicTable} c
       LEFT JOIN students s ON s.student_id = c.student_id
       ORDER BY c.${clinicDateColumn} DESC, c.visit_id DESC
       LIMIT 6`,
    );

    const [followUpRows] = await pool.query(
      hasVaccineNameColumn
        ? `SELECT i.immunisation_id AS id, i.student_id, i.vaccine_name, CASE WHEN i.status IS NOT NULL THEN i.status ELSE CASE WHEN i.date_given IS NULL OR i.${immunisationDueColumn} <= CURDATE() THEN 'overdue' ELSE 'pending' END END AS status, i.${immunisationDueColumn} AS due_date, s.full_name AS student_name
           FROM ${immunisationTable} i
           LEFT JOIN students s ON s.student_id = i.student_id
           WHERE i.date_given IS NULL OR i.${immunisationDueColumn} <= CURDATE()
           ORDER BY COALESCE(i.${immunisationDueColumn}, DATE('2030-01-01')) ASC, i.immunisation_id DESC
           LIMIT 5`
        : `SELECT i.immunisation_id AS id, i.student_id, COALESCE(v.vaccine_name, CONCAT('Vaccine ', COALESCE(i.dose_number, 1))) AS vaccine_name,
           CASE WHEN i.date_given IS NULL OR i.${immunisationDueColumn} <= CURDATE() THEN 'overdue' ELSE 'pending' END AS status,
           i.${immunisationDueColumn} AS due_date, s.full_name AS student_name
           FROM ${immunisationTable} i
           LEFT JOIN students s ON s.student_id = i.student_id
           LEFT JOIN vaccines v ON v.vaccine_id = i.vaccine_id
           WHERE i.date_given IS NULL OR i.${immunisationDueColumn} <= CURDATE()
           ORDER BY COALESCE(i.${immunisationDueColumn}, DATE('2030-01-01')) ASC, i.immunisation_id DESC
           LIMIT 5`,
    );

    const [notificationRows] = await pool.query(
      `SELECT n.notification_id AS id, n.student_id, ${notificationHasSubject ? 'n.subject' : 'n.channel'} AS subject, n.message, s.full_name AS student_name
       FROM ${notificationTable} n
       LEFT JOIN students s ON s.student_id = n.student_id
       WHERE n.${notificationReadColumn} = 0
       ORDER BY n.${notificationSortColumn} DESC
       LIMIT 5`,
    );

    const dashboard = {
      nurse: {
        name: nurse.full_name || 'Mary Nurse',
        lastLogin: nurse.last_login ? new Date(nurse.last_login).toLocaleString() : 'Today',
      },
      alerts: [
        `${Number(todayVisitRows[0]?.total || 0)} visits recorded today`,
        `${Number(pendingImmunisationRows[0]?.total || 0)} immunisation follow-ups pending`,
        `${Number(unreadRows[0]?.total || 0)} parent notifications unread`,
      ],
      stats: [
        { label: 'Visits today', value: Number(todayVisitRows[0]?.total || 0), tone: 'primary' },
        { label: 'Pending referrals', value: Number(pendingReferralRows[0]?.total || 0), tone: 'info' },
        { label: 'Immunisation follow-up', value: Number(pendingImmunisationRows[0]?.total || 0), tone: 'warning' },
        { label: 'Unread alerts', value: Number(unreadRows[0]?.total || 0), tone: 'danger' },
      ],
      lineChart,
      groupedChart: groupedChart.length ? groupedChart : [
        { label: 'Mon', primary: 0, secondary: 0 },
        { label: 'Tue', primary: 0, secondary: 0 },
        { label: 'Wed', primary: 0, secondary: 0 },
        { label: 'Thu', primary: 0, secondary: 0 },
        { label: 'Fri', primary: 0, secondary: 0 },
      ],
      sickBay: (visitRows || []).map((row) => ({
        id: row.id,
        studentId: row.student_id,
        name: row.student_name || 'Student',
        reason: row.reason || row.diagnosis || 'Clinic review',
        wait: row.visit_date ? `On ${new Date(row.visit_date).toLocaleDateString()}` : 'New',
      })),
      followUps: (followUpRows || []).map((row) => ({
        id: row.id,
        studentId: row.student_id,
        studentName: row.student_name || 'Student',
        title: row.vaccine_name || 'Follow-up required',
        detail: row.status ? `Status: ${row.status}` : 'Needs review',
        due: row.due_date ? new Date(row.due_date).toLocaleDateString() : 'Not set',
      })),
      notifications: (notificationRows || []).map((row) => ({
        id: row.id,
        studentId: row.student_id,
        studentName: row.student_name || 'Parent',
        title: row.subject || 'Parent message',
        detail: row.message || 'Unread message',
      })),
      week: [
        { label: 'Mon', value: 3 },
        { label: 'Tue', value: 5 },
        { label: 'Wed', value: 4 },
        { label: 'Thu', value: 6 },
        { label: 'Fri', value: 7 },
      ],
    };

    res.json(dashboard);
  } catch (error) {
    console.error('Nurse dashboard load failed:', error.message);
    res.status(500).json({ error: 'Unable to load the nurse dashboard.' });
  }
});

router.post('/actions', async (req, res) => {
  try {
    const action = asDisplayValue(req.body?.action || req.body?.type || 'general');
    const payload = req.body?.payload || req.body || {};
    const directStudentLookup = payload.student || {};
    const studentId = await findStudentId(req.body?.studentId, req.body?.studentName, req.body?.admissionNo, directStudentLookup);
    const student = await safeStudentSummary(studentId);
    const studentName = asDisplayValue(req.body?.studentName || directStudentLookup.studentName || directStudentLookup.full_name || student?.full_name || '');
    const detail = asDisplayValue(req.body?.details || req.body?.message || req.body?.reason || `${action} recorded`);
    const clinicTable = await resolveLiveTableName(pool, 'clinic_visits', 'student_clinic_visits');
    const referralTable = await resolveLiveTableName(pool, 'referrals', 'student_referrals');
    const immunisationTable = await resolveLiveTableName(pool, 'immunisations', 'student_immunisations');
    const notificationTable = await resolveLiveTableName(pool, 'parent_notifications', 'parent_notifications');
    const examTable = await resolveLiveTableName(pool, 'medical_examinations', 'student_examinations');
    const clinicUsesDatetime = await hasColumn(pool, clinicTable, 'visit_datetime');
    const notificationHasAcknowledged = await hasColumn(pool, notificationTable, 'acknowledged');
    const referralHasFacilityName = await hasColumn(pool, referralTable, 'facility_name');
    const immunisationHasVaccineId = await hasColumn(pool, immunisationTable, 'vaccine_id');
    const examHasExamType = await hasColumn(pool, examTable, 'exam_type');

    const logEntry = {
      action,
      studentId,
      studentName,
      details: detail,
      payload,
    };

    if (action === 'visit') {
      const visitDate = asDisplayValue(req.body?.visitDate || new Date().toISOString().slice(0, 10));
      const reason = asDisplayValue(req.body?.reason || 'School clinic review');
      const diagnosis = asDisplayValue(req.body?.diagnosis || 'Pending review');
      const treatment = asDisplayValue(req.body?.treatment || 'Under observation');
      const outcome = asDisplayValue(req.body?.outcome || 'Treated and Released');

      if (!studentId) {
        return res.status(400).json({ error: 'Student not found. Please select a valid learner.' });
      }

      if (clinicUsesDatetime) {
        await pool.execute(
          'INSERT INTO clinic_visits (student_id, visit_datetime, complaint, diagnosis, outcome, referral_required, attended_by) VALUES (?, ?, ?, ?, ?, ?, ?)',
          [studentId, `${visitDate} 00:00:00`, reason, diagnosis, outcome, 0, null],
        );
      } else {
        await pool.execute(
          'INSERT INTO student_clinic_visits (student_id, visit_date, clinic_name, reason, diagnosis, treatment, outcome) VALUES (?, ?, ?, ?, ?, ?, ?)',
          [studentId, visitDate, 'School Clinic', reason, diagnosis, treatment, outcome],
        );
      }
    }

    if (action === 'notify') {
      const subject = asDisplayValue(req.body?.subject || 'School follow-up');
      const message = asDisplayValue(req.body?.message || detail || 'A school health notification was sent.');
      if (!studentId) {
        return res.status(400).json({ error: 'Student not found. Please select a valid learner.' });
      }

      const notificationInsert = await getNotificationInsertDetails();
      const [notificationValues] = [notificationInsert.values(studentId, subject, message)];
      const insertSql = `INSERT INTO parent_notifications (${notificationInsert.columns.join(', ')}) VALUES (${notificationInsert.placeholders})`;
      await pool.execute(insertSql, notificationValues);
    }

    if (action === 'referral') {
      const referralDate = asDisplayValue(req.body?.referralDate || new Date().toISOString().slice(0, 10));
      const referredTo = asDisplayValue(req.body?.referredTo || 'Hospital / Specialist');
      const reason = asDisplayValue(req.body?.reason || detail || 'Medical referral required');
      const status = asDisplayValue(req.body?.status || 'Pending');
      if (!studentId) {
        return res.status(400).json({ error: 'Student not found. Please select a valid learner.' });
      }
      if (referralHasFacilityName) {
        await pool.execute(
          'INSERT INTO referrals (student_id, facility_name, referral_date, reason, escorted_by, feedback, return_date) VALUES (?, ?, ?, ?, ?, ?, NULL)',
          [studentId, referredTo, referralDate, reason, 'School Nurse', status,],
        );
      } else {
        await pool.execute(
          'INSERT INTO student_referrals (student_id, referral_date, referred_to, reason, status, outcome) VALUES (?, ?, ?, ?, ?, ?)',
          [studentId, referralDate, referredTo, reason, status, 'Pending follow-up'],
        );
      }
    }

    if (action === 'immunisation') {
      const vaccineName = asDisplayValue(req.body?.vaccineName || 'School immunisation update');
      const dueDate = asDisplayValue(req.body?.dueDate || new Date().toISOString().slice(0, 10));
      const status = asDisplayValue(req.body?.status || 'pending');
      if (!studentId) {
        return res.status(400).json({ error: 'Student not found. Please select a valid learner.' });
      }

      if (immunisationHasVaccineId) {
        let [vaccineRows] = await pool.execute('SELECT vaccine_id FROM vaccines WHERE LOWER(vaccine_name) = LOWER(?) LIMIT 1', [vaccineName]);
        let vaccineId = vaccineRows[0]?.vaccine_id;

        if (!vaccineId) {
          const [vaccineResult] = await pool.execute(
            'INSERT INTO vaccines (vaccine_name, recommended_doses, recommended_age_months, is_mandatory) VALUES (?, 1, NULL, 1)',
            [vaccineName],
          );
          vaccineId = vaccineResult.insertId;
        }

        await pool.execute(
          'INSERT INTO immunisations (student_id, vaccine_id, dose_number, date_given, next_due_date, administered_by) VALUES (?, ?, ?, CURDATE(), ?, ?)',
          [studentId, vaccineId, 1, dueDate, 'School Nurse'],
        );
      } else {
        await pool.execute(
          'INSERT INTO student_immunisations (student_id, vaccine_name, administered_date, due_date, status, notes) VALUES (?, ?, CURDATE(), ?, ?, ?)',
          [studentId, vaccineName, dueDate, status, detail],
        );
      }
    }

    if (action === 'medical_exam') {
      const examType = asDisplayValue(req.body?.examType || 'Routine Screening');
      const results = asDisplayValue(req.body?.results || detail || 'Assessment completed');
      const followUp = asDisplayValue(req.body?.followUp || 'Follow-up review scheduled');
      if (!studentId) {
        return res.status(400).json({ error: 'Student not found. Please select a valid learner.' });
      }
      if (examHasExamType) {
        await pool.execute(
          'INSERT INTO medical_examinations (student_id, exam_type, exam_date, findings, recommendation, examiner) VALUES (?, ?, CURDATE(), ?, ?, ?)',
          [studentId, examType, results, followUp, 'School Nurse'],
        );
      } else {
        await pool.execute(
          'INSERT INTO student_examinations (student_id, examination_type, examination_date, results, follow_up) VALUES (?, ?, CURDATE(), ?, ?)',
          [studentId, examType, results, followUp],
        );
      }
    }

    if (action === 'medicine_stock') {
      const medicineName = asDisplayValue(req.body?.medicineName || 'Medicine stock update');
      const quantity = Number(req.body?.quantity ?? 0);
      const reorderLevel = Number(req.body?.reorderLevel ?? 10);
      await pool.execute(
        'INSERT INTO medicine_inventory (medicine_name, quantity, reorder_level, updated_by) VALUES (?, ?, ?, ?)',
        [medicineName, Number.isFinite(quantity) ? quantity : 0, Number.isFinite(reorderLevel) ? reorderLevel : 10, null],
      );
    }

    if (action === 'close_stay' || action === 'update_stay') {
      const outcome = asDisplayValue(req.body?.outcome || 'Discharged');
      const diagnosis = asDisplayValue(req.body?.diagnosis || detail || 'Follow-up complete');
      const visitId = Number(req.body?.visitId || req.body?.payload?.visitId || 0);
      const whereClause = visitId > 0 ? 'visit_id = ?' : 'student_id = ?';
      const whereValue = visitId > 0 ? visitId : (studentId || 0);

      if (!whereValue) {
        return res.status(400).json({ error: 'Select a learner before closing the sick-bay stay.' });
      }

      if (clinicUsesDatetime) {
        await pool.execute(
          `UPDATE clinic_visits SET outcome = ?, diagnosis = ?, treatment = ? WHERE ${whereClause}`,
          [outcome, diagnosis, diagnosis, whereValue],
        );
      } else {
        await pool.execute(
          `UPDATE student_clinic_visits SET outcome = ?, diagnosis = ?, treatment = ? WHERE ${whereClause}`,
          [outcome, diagnosis, diagnosis, whereValue],
        );
      }
    }

    if (action === 'emergency_contact') {
      const contactName = asDisplayValue(req.body?.contactName || 'Emergency contact');
      const relationship = asDisplayValue(req.body?.relationship || 'Guardian');
      const phoneNumber = asDisplayValue(req.body?.phoneNumber || '');
      if (!studentId) {
        return res.status(400).json({ error: 'Student not found. Please select a valid learner.' });
      }
      await pool.execute(
        'INSERT INTO emergency_contacts (student_id, full_name, relationship, phone, priority_order) VALUES (?, ?, ?, ?, 1)',
        [studentId, contactName, relationship, phoneNumber],
      );
    }

    await pool.execute(
      'INSERT INTO nurse_dashboard_actions (action_name, student_id, student_name, details, payload) VALUES (?, ?, ?, ?, ?)',
      [action, studentId, studentName, detail, JSON.stringify(logEntry)],
    );

    res.status(201).json({ ok: true, action, studentId, studentName, message: `${action} has been saved successfully.` });
  } catch (error) {
    console.error('Nurse action save failed:', error.message);
    res.status(500).json({ error: 'Unable to save this nurse action to the database.' });
  }
});

module.exports = router;
