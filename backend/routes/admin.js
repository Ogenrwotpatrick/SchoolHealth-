const express = require('express');
const bcrypt = require('bcrypt');
const pool = require('../db');
const authenticate = require('../middleware/authenticate');
const ensureAdminSchema = require('../adminSchema');

const router = express.Router();
router.use(authenticate, (req, res, next) => {
  if (req.user.userType !== 'staff' || req.user.role !== 'Administrator') {
    return res.status(403).json({ error: 'Administrator access is required.' });
  }
  next();
});
router.use(async (_req, res, next) => {
  try { await ensureAdminSchema(); next(); }
  catch (error) { console.error('Admin schema setup failed:', error.message); res.status(503).json({ error: 'Admin database setup is incomplete.' }); }
});

router.get('/students', async (_req, res) => {
  try {
    const [rows] = await pool.execute(`SELECT student_id, admission_no, registration_no, first_name,
      last_name, full_name, date_of_birth, gender, school_level, email, personal_phone, guardian_phone, status
      FROM students ORDER BY last_name, first_name`);
    res.json({ students: rows });
  } catch (error) {
    console.error('Admin student list failed:', error.message);
    res.status(500).json({ error: 'Unable to load students.' });
  }
});

router.post('/students', async (req, res) => {
  const fields = ['admissionNo', 'registrationNo', 'firstName', 'lastName', 'dateOfBirth', 'gender', 'schoolLevel', 'email', 'personalPhone', 'guardianPhone', 'password'];
  const data = Object.fromEntries(fields.map((key) => [key, String(req.body?.[key] || '').trim()]));
  if (fields.some((key) => !data[key]) || data.password.length < 8 || !/^\S+@\S+\.\S+$/.test(data.email) || !/^\d{4}-\d{2}-\d{2}$/.test(data.dateOfBirth)) {
    return res.status(400).json({ error: 'Complete all required student fields, including both phone numbers, a valid email, date of birth and password (8+ characters).' });
  }

  const phoneDigits = (value) => String(value || '').replace(/\D/g, '');
  const normalizeUgandaPhone = (value) => {
    const digits = phoneDigits(value);
    if (/^256\d{9}$/.test(digits)) return digits;
    if (/^0\d{9}$/.test(digits)) return `256${digits.slice(1)}`;
    if (/^\d{9}$/.test(digits)) return `256${digits}`;
    return null;
  };

  const personalPhone = normalizeUgandaPhone(data.personalPhone);
  const guardianPhone = normalizeUgandaPhone(data.guardianPhone);
  if (!personalPhone || !guardianPhone) {
    return res.status(400).json({ error: 'Enter valid Uganda mobile numbers, for example 0700123456 or 256700123456.' });
  }

  const health = req.body.healthProfile || {};
  const connection = await pool.getConnection();
  try {
    await connection.beginTransaction();
    const hash = await bcrypt.hash(data.password, 12);
    const fullName = `${data.firstName} ${data.lastName}`;
    const [result] = await connection.execute(
      `INSERT INTO students (admission_no, registration_no, first_name, last_name, full_name,
       date_of_birth, gender, school_level, email, personal_phone, guardian_phone, password_hash, status)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'Active')`,
      [data.admissionNo, data.registrationNo, data.firstName, data.lastName, fullName, data.dateOfBirth,
        data.gender, data.schoolLevel, data.email.toLowerCase(), personalPhone, guardianPhone, hash],
    );
    const [profileColumns] = await connection.query('SHOW COLUMNS FROM health_profiles');
    const columns = new Set(profileColumns.map((column) => column.Field));
    const profile = {
      blood_group: health.bloodGroup, height_cm: health.heightCm, weight_kg: health.weightKg,
      has_chronic_condition: health.hasChronicCondition ? 1 : 0, special_needs: health.specialNeeds,
      insurance_provider: health.insuranceProvider, last_review_date: health.lastReviewDate,
    };
    const insertable = Object.entries(profile).filter(([column, value]) => columns.has(column) && value !== undefined && value !== '');
    const names = ['student_id', ...insertable.map(([column]) => column)];
    const values = [result.insertId, ...insertable.map(([, value]) => value)];
    await connection.execute(`INSERT INTO health_profiles (${names.join(', ')}) VALUES (${names.map(() => '?').join(', ')})`, values);
    const [[currentTerm]] = await connection.execute('SELECT term_id FROM academic_terms WHERE is_current = 1 LIMIT 1');
    await connection.execute('INSERT INTO student_enrolments (student_id, term_id, status, started_at, created_by) VALUES (?, ?, ?, CURDATE(), ?)', [result.insertId, currentTerm?.term_id || null, 'Active', req.user.sub]);
    await connection.commit();
    res.status(201).json({ student: {
      student_id: result.insertId, admission_no: data.admissionNo, registration_no: data.registrationNo,
      first_name: data.firstName, last_name: data.lastName, full_name: fullName, email: data.email.toLowerCase(),
    } });
  } catch (error) {
    await connection.rollback();
    if (error.code === 'ER_DUP_ENTRY') return res.status(409).json({ error: 'Admission number, registration number or email is already in use.' });
    console.error('Admin student registration failed:', error.message);
    res.status(500).json({ error: 'Unable to register student. Check that the school database is up to date.' });
  } finally {
    connection.release();
  }
});

router.post('/staff', async (req, res) => {
  const username = String(req.body?.username || '').trim();
  const fullName = String(req.body?.fullName || '').trim();
  const roleMap = new Map([['school nurse', 'School Nurse'], ['matron', 'Matron'], ['head teacher', 'Head Teacher'], ['class teacher', 'Class Teacher']]);
  const role = roleMap.get(String(req.body?.role || '').trim().toLowerCase());
  const password = req.body?.password;
  const strongPassword = typeof password === 'string' && password.length >= 8 && /[A-Z]/.test(password) && /[a-z]/.test(password) && /\d/.test(password) && /[^A-Za-z0-9\s]/.test(password);
  if (!username || username.length > 80 || !fullName || fullName.length > 160 || !role || !strongPassword) {
    return res.status(400).json({ error: 'Enter a username, full name, staff role, and password with 8+ characters including uppercase and lowercase letters, a number, and a special character.' });
  }
  try {
    const hash = await bcrypt.hash(password, 12);
    const [result] = await pool.execute('INSERT INTO users (username, password_hash, full_name, role, is_active) VALUES (?, ?, ?, ?, 1)', [username, hash, fullName, role]);
    return res.status(201).json({ staff: { user_id: result.insertId, username, full_name: fullName, role, is_active: 1 } });
  } catch (error) {
    if (error.code === 'ER_DUP_ENTRY') return res.status(409).json({ error: 'That username is already in use.' });
    console.error('Admin staff registration failed:', error.message);
    return res.status(500).json({ error: 'Unable to register staff account.' });
  }
});
router.post('/notifications', async (req, res) => {
  const studentId = Number(req.body?.studentId);
  const subject = String(req.body?.subject || '').trim();
  const message = String(req.body?.message || '').trim();
  if (!Number.isSafeInteger(studentId) || studentId < 1 || !subject || !message) {
    return res.status(400).json({ error: 'Choose a student and enter a subject and message.' });
  }
  try {
    const [[student]] = await pool.execute('SELECT student_id FROM students WHERE student_id = ? AND status = \'Active\'', [studentId]);
    if (!student) return res.status(404).json({ error: 'Active student was not found.' });
    const [columnsResult] = await pool.query('SHOW COLUMNS FROM parent_notifications');
    const columns = new Set(columnsResult.map((column) => column.Field));
    const storedMessage = columns.has('subject') ? message : `${subject}: ${message}`;
    const valuesByColumn = {
      student_id: studentId, subject, message: storedMessage, sender_name: req.user.username || 'School Administrator',
      contact_used: 'Student dashboard', is_read: 0, acknowledged: 0,
    };
    const allowed = Object.entries(valuesByColumn).filter(([column]) => columns.has(column));
    const names = allowed.map(([column]) => column);
    const values = allowed.map(([, value]) => value);
    const [result] = await pool.execute(
      `INSERT INTO parent_notifications (${names.join(', ')}) VALUES (${names.map(() => '?').join(', ')})`, values,
    );
    res.status(201).json({ ok: true, notificationId: result.insertId });
  } catch (error) {
    console.error('Admin notification failed:', error.message);
    res.status(500).json({ error: 'Unable to send notification.' });
  }
});

router.use(require('./adminManagement'));

module.exports = router;

