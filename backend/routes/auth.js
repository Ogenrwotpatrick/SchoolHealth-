const express = require('express');
const bcrypt = require('bcrypt');
const jwt = require('jsonwebtoken');
const { randomInt } = require('crypto');
const pool = require('../db');
const { sendSms } = require('../services/sms');

const router = express.Router();
const otps = new Map();
const passwordRecoveryStore = new Map();
const registrationPattern = /^\d{2}\/[A-Z]\/(\d{4})\/[A-Z]+$/;
const OTP_TTL_MS = 30 * 60 * 1000;
const MAX_OTP_ATTEMPTS = 5;
const normaliseRegistrationNo = (value) => String(value || '').trim().replace(/\s+/g, '').toUpperCase();
const normaliseAdmissionNo = (value) => String(value || '').trim().replace(/\s+/g, '').toUpperCase();
const normaliseGender = (value) => {
  const trimmed = String(value || '').trim().replace(/\s+/g, ' ');
  if (!trimmed) return '';
  const formatted = trimmed.split(' ').map((part) => part.charAt(0).toUpperCase() + part.slice(1).toLowerCase()).join(' ');
  return ['Male', 'Female'].includes(formatted) ? formatted : '';
};
const normaliseSchoolLevel = (value) => {
  const trimmed = String(value || '').trim().replace(/\s+/g, ' ');
  if (!trimmed) return '';
  const formatted = trimmed.split(' ').map((part) => part.charAt(0).toUpperCase() + part.slice(1).toLowerCase()).join(' ');
  return ['Nursery', 'Primary', 'Secondary'].includes(formatted) ? formatted : '';
};
const isActiveStudentFlag = (value) => {
  if (value === null || value === undefined || value === '') return false;
  if (typeof value === 'boolean') return value;
  if (typeof value === 'number') return value === 1;

  const normalized = String(value).trim().toLowerCase();
  return ['1', 'true', 'yes', 'y', 'active', 'enabled'].includes(normalized);
};
const currentYearPrefix = () => new Date().getFullYear().toString().slice(-2);
const generateRegistrationNo = (admissionNo) => {
  const cleaned = normaliseAdmissionNo(admissionNo);
  const suffixMatch = cleaned.match(/(\d{1,6})$/);
  const suffix = suffixMatch ? suffixMatch[1].replace(/\D/g, '').slice(-4).padStart(4, '0') : String(Date.now() % 10000).padStart(4, '0');
  return `${currentYearPrefix()}/U/${suffix}/SHMS`;
};

function signToken(student) {
  return jwt.sign(
    { sub: student.student_id, role: 'student', admissionNo: student.admission_no, registrationNo: student.registration_no },
    process.env.JWT_SECRET || 'development-only-change-me',
    { expiresIn: '8h' },
  );
}

function publicStudent(student) {
  return {
    id: student.student_id,
    firstName: student.first_name,
    lastName: student.last_name,
    fullName: `${student.first_name} ${student.last_name}`.trim(),
    admissionNo: student.admission_no || student.admissionNo,
    registrationNo: student.registration_no || student.registrationNo,
    email: student.email,
    role: 'student',
    authProvider: student.auth_provider || 'local',
  };
}

function generateSocialRegistrationNo(provider) {
  const year = currentYearPrefix();
  const randomSuffix = String(Date.now() % 10000).padStart(4, '0');
  const providerPrefix = provider === 'google' ? 'G' : 'F';
  return `${year}/${providerPrefix}/${randomSuffix}/${provider.toUpperCase()}`;
}

function generateOtp() {
  return String(randomInt(100000, 1000000)).padStart(6, '0');
}

function maskPhone(phoneNumber) {
  const digits = String(phoneNumber || '').replace(/\D/g, '');
  if (!digits) return 'No recovery contact on file';

  if (digits.startsWith('256')) {
    const local = digits.slice(3);
    if (local.length >= 6) {
      return `+256 ${local[0]}** *** ${local.slice(-3)}`;
    }
  }

  if (digits.length <= 3) return `***${digits.slice(-2)}`;

  const lastThree = digits.slice(-3);
  const visiblePrefix = digits.slice(0, -3);
  const maskedPrefix = visiblePrefix.replace(/\d/g, '*');
  return `${maskedPrefix || '*'}${lastThree}`;
}

async function getStudentRecoveryContact(student) {
  try {
    const schoolLevel = String(student.school_level || '').trim().toLowerCase();
    const studentColumns = new Set(Object.keys(student || {}).map((key) => String(key).toLowerCase()));

    const preferredStudentColumns = ['personal_phone', 'phone_number', 'mobile_phone', 'mobile_number'];
    const guardianColumns = ['guardian_phone', 'parent_phone', 'guardian_mobile', 'emergency_phone', 'contact_number'];

    if (schoolLevel === 'secondary' || schoolLevel === 'secondary school') {
      for (const column of preferredStudentColumns) {
        const value = student[column];
        if (studentColumns.has(column) && value && String(value).trim()) {
          return { phone: value, label: column };
        }
      }
    }

    const candidateStudentColumns = [...guardianColumns, ...preferredStudentColumns];
    for (const column of candidateStudentColumns) {
      const value = student[column];
      if (studentColumns.has(column) && value && String(value).trim()) {
        return { phone: value, label: column };
      }
    }

    const [tableNames] = await pool.query(
      'SELECT TABLE_NAME FROM INFORMATION_SCHEMA.TABLES WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = ?',
      ['emergency_contacts'],
    );

    if (tableNames && tableNames.length > 0) {
      const [emergencyRows] = await pool.execute(
        'SELECT * FROM emergency_contacts WHERE student_id = ? ORDER BY is_primary DESC, emergency_contact_id ASC LIMIT 5',
        [student.student_id],
      );

      if (emergencyRows && emergencyRows.length > 0) {
        for (const emergencyContact of emergencyRows) {
          for (const column of ['phone_number', 'phone', 'mobile_phone', 'guardian_phone', 'parent_phone', 'contact_phone']) {
            if (emergencyContact[column] && String(emergencyContact[column]).trim()) {
              return { phone: emergencyContact[column], label: column };
            }
          }
        }
      }
    }

    return null;
  } catch (error) {
    console.error('Recovery lookup failed:', error.message);
    return null;
  }
}

async function findOrCreateSocialStudent({ provider, providerId, email, fullName }) {
  const [columns] = await pool.query('SHOW COLUMNS FROM students');
  const columnSet = new Set((columns || []).map((column) => String(column.Field)));

  if (columnSet.has('auth_provider') && columnSet.has('provider_id')) {
    const [existing] = await pool.execute(
      'SELECT * FROM students WHERE auth_provider = ? AND provider_id = ? LIMIT 1',
      [provider, providerId],
    );

    if (existing[0]) return existing[0];

    const [byEmail] = await pool.execute(
      'SELECT * FROM students WHERE email = ? LIMIT 1',
      [email],
    );

    if (byEmail[0]) {
      await pool.execute('UPDATE students SET auth_provider = ?, provider_id = ? WHERE student_id = ?', [provider, providerId, byEmail[0].student_id]);
      return { ...byEmail[0], auth_provider: provider, provider_id: providerId };
    }
  }

  const names = String(fullName || 'Student User').trim().split(/\s+/);
  const firstName = names.shift() || 'Student';
  const lastName = names.join(' ') || 'User';
  const registrationNo = generateSocialRegistrationNo(provider);
  const admissionNo = `${provider.toUpperCase()}-${Date.now().toString().slice(-6)}`;
  const passwordHash = await bcrypt.hash(`schoolhealth-${provider}-${Date.now()}`, 12);

  const insertFields = ['admission_no', 'first_name', 'last_name', 'date_of_birth', 'gender', 'school_level', 'registration_no', 'password_hash', 'full_name', 'email'];
  const insertValues = [admissionNo, firstName, lastName, '2000-01-01', 'Male', 'Primary', registrationNo, passwordHash, `${firstName} ${lastName}`.trim(), email];

  if (columnSet.has('auth_provider')) insertFields.push('auth_provider');
  if (columnSet.has('provider_id')) insertFields.push('provider_id');
  if (columnSet.has('auth_provider')) insertValues.push(provider);
  if (columnSet.has('provider_id')) insertValues.push(providerId);

  const [result] = await pool.execute(
    `INSERT INTO students (${insertFields.join(', ')}) VALUES (${insertFields.map(() => '?').join(', ')})`,
    insertValues,
  );

  return {
    student_id: result.insertId,
    first_name: firstName,
    last_name: lastName,
    admission_no: admissionNo,
    registration_no: registrationNo,
    email,
    auth_provider: provider,
    provider_id: providerId,
  };
}

router.post('/social', async (req, res) => {
  const provider = String(req.body.provider || '').trim().toLowerCase();
  const providerId = String(req.body.providerId || '').trim();
  const email = String(req.body.email || '').trim().toLowerCase();
  const fullName = String(req.body.fullName || '').trim();

  if (!['google', 'facebook'].includes(provider) || !providerId || !email || !fullName) {
    return res.status(400).json({ error: 'Google or Facebook data is required.' });
  }

  if (!/^\S+@\S+\.\S+$/.test(email)) {
    return res.status(400).json({ error: 'A valid email is required for social sign up.' });
  }

  try {
    const student = await findOrCreateSocialStudent({ provider, providerId, email, fullName });
    return res.json({ token: signToken(student), student: publicStudent(student) });
  } catch (error) {
    console.error('Social signup failed:', error.message);
    return res.status(500).json({ error: 'Unable to complete social sign up.' });
  }
});

router.post('/signup', async (req, res) => {
  const suppliedFullName = String(req.body.fullName || '').trim();
  let firstName = String(req.body.firstName || '').trim();
  let lastName = String(req.body.lastName || '').trim();
  const email = String(req.body.email || '').trim().toLowerCase();
  const admissionNo = normaliseAdmissionNo(req.body.admissionNo);
  const registrationNo = normaliseRegistrationNo(req.body.registrationNo || generateRegistrationNo(admissionNo));
  const dateOfBirth = String(req.body.dateOfBirth || '').trim();
  const gender = normaliseGender(req.body.gender);
  const schoolLevel = normaliseSchoolLevel(req.body.schoolLevel);
  const { password } = req.body;

  if ((!firstName || !lastName) && suppliedFullName) {
    const names = suppliedFullName.split(/\s+/);
    firstName = firstName || names.shift();
    lastName = lastName || names.join(' ') || firstName;
  }

  if (!firstName || !lastName || !admissionNo || !registrationPattern.test(registrationNo) || !/^\d{4}-\d{2}-\d{2}$/.test(dateOfBirth) || !gender || !schoolLevel || !/^\S+@\S+\.\S+$/.test(email) || typeof password !== 'string' || password.length < 8) {
    return res.status(400).json({ error: 'Please provide valid student, contact and school details.' });
  }

  try {
    const passwordHash = await bcrypt.hash(password, 12);
    const [result] = await pool.execute(
      'INSERT INTO students (admission_no, first_name, last_name, date_of_birth, gender, school_level, registration_no, password_hash, full_name, email) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)',
      [admissionNo, firstName, lastName, dateOfBirth, gender, schoolLevel, registrationNo, passwordHash, `${firstName} ${lastName}`.trim(), email],
    );
    const student = { student_id: result.insertId, first_name: firstName, last_name: lastName, admission_no: admissionNo, registration_no: registrationNo, email };
    return res.status(201).json({ token: signToken(student), student: publicStudent(student) });
  } catch (error) {
    if (error.code === 'ER_DUP_ENTRY') return res.status(409).json({ error: 'That admission number, registration number or email is already registered.' });
    console.error('Signup failed:', error.message);
    return res.status(500).json({ error: 'Unable to create the account.' });
  }
});

router.post('/login', async (req, res) => {
  const admissionNo = normaliseAdmissionNo(req.body.admissionNo);
  const password = typeof req.body.password === 'string' ? req.body.password : '';
  if (!admissionNo || !password) return res.status(400).json({ error: 'Admission number and password are required.' });
  if (!/^[A-Z0-9][A-Z0-9-]{2,49}$/i.test(admissionNo)) return res.status(400).json({ error: 'Enter a valid admission number, for example ADM-6992.' });

  try {
    const [columns] = await pool.query('SHOW COLUMNS FROM students');
    const columnNames = new Set((columns || []).map((column) => String(column.Field).toLowerCase()));
    const selectColumns = ['student_id', 'first_name', 'last_name', 'admission_no', 'registration_no', 'email', 'password_hash'];
    if (columnNames.has('status')) selectColumns.push('status');
    if (columnNames.has('is_active')) selectColumns.push('is_active');
    const comparableAdmissionNo = admissionNo.replace(/[-\s]/g, '');
    const [rows] = await pool.execute(
      `SELECT ${selectColumns.join(', ')} FROM students WHERE REPLACE(REPLACE(UPPER(TRIM(admission_no)), ' ', ''), '-', '') = ? LIMIT 1`,
      [comparableAdmissionNo],
    );
    const student = rows[0];
    if (!student) {
      return res.status(401).json({ error: 'Incorrect admission number or password.' });
    }

    const studentIsActive = isActiveStudentFlag(student.status) || isActiveStudentFlag(student.is_active);
    if (!studentIsActive) {
      return res.status(403).json({ error: 'This student account is inactive. Contact the school administrator.' });
    }

    if (!student.password_hash) {
      return res.status(401).json({ error: 'This account does not have a password set. Use Forgot password or contact the administrator.' });
    }

    let passwordMatches = false;
    const storedPassword = String(student.password_hash);
    if (/^\$2[aby]\$/.test(storedPassword)) {
      passwordMatches = await bcrypt.compare(password, storedPassword);
    } else {
      passwordMatches = password === storedPassword;
    }

    if (!passwordMatches) {
      return res.status(401).json({ error: 'Incorrect admission number or password.' });
    }
    return res.json({ token: signToken(student), student: publicStudent(student) });
  } catch (error) {
    console.error('Login failed:', error.message);
    return res.status(500).json({ error: 'Unable to sign in.' });
  }
});

router.post('/forgot-password', async (req, res) => {
  const admissionNo = normaliseAdmissionNo(req.body.admissionNo || req.body.studentNo || req.body.studentNumber);
  if (!admissionNo) {
    return res.status(400).json({ error: 'Admission number is required.' });
  }

  try {
    const [rows] = await pool.execute(
      `SELECT student_id, admission_no, school_level, first_name, last_name, email, personal_phone, guardian_phone
       FROM students
       WHERE REPLACE(REPLACE(UPPER(TRIM(admission_no)), ' ', ''), '-', '') = ?
         AND LOWER(TRIM(status)) = 'active'
       LIMIT 1`,
      [admissionNo.replace(/[-\s]/g, '')],
    );

    if (!rows[0]) {
      return res.status(404).json({ error: 'No active student account was found for that admission number.' });
    }

    const student = rows[0];
    const recoveryContact = await getStudentRecoveryContact(student);
    if (!recoveryContact || !recoveryContact.phone) {
      return res.status(404).json({
        error: 'No recovery phone/contact was found for this student. Please contact the school office or the admin desk to complete password recovery.',
      });
    }

    const otp = generateOtp();
    const maskedPhone = maskPhone(recoveryContact.phone);
    try {
      await sendSms(recoveryContact.phone, `Your SchoolHealth password reset code is ${otp}. It expires in 30 minutes.`);
    } catch (deliveryError) {
      console.error('Password reset SMS delivery failed:', deliveryError.code || 'SMS_GATEWAY_FAILURE', deliveryError.message);
      return res.status(503).json({
        success: false,
        error_code: 'SMS_GATEWAY_FAILURE',
        error: 'We could not send your recovery code right now. Please try again later or contact the school office.',
      });
    }

    passwordRecoveryStore.set(admissionNo, {
      studentId: student.student_id,
      otp,
      phone: recoveryContact.phone,
      maskedPhone,
      attempts: 0,
      verified: false,
      expiresAt: Date.now() + OTP_TTL_MS,
    });

    return res.json({
      ok: true,
      maskedContact: maskedPhone,
      message: `A 6-digit verification code is on its way to ${maskedPhone}.`,
      admissionNo,
    });
  } catch (error) {
    console.error('Forgot password failed:', error.message);
    return res.status(500).json({ error: 'Unable to send the recovery code.' });
  }
});

router.post('/verify-otp', (req, res) => {
  const admissionNo = normaliseAdmissionNo(req.body.admissionNo || req.body.studentNo);
  const otp = String(req.body.otp || '').trim();

  if (!admissionNo || !otp) {
    return res.status(400).json({ error: 'Admission number and OTP are required.' });
  }

  const entry = passwordRecoveryStore.get(admissionNo);
  if (!entry) {
    return res.status(404).json({ error: 'No active recovery session was found for this student.' });
  }

  if (Date.now() > entry.expiresAt) {
    passwordRecoveryStore.delete(admissionNo);
    return res.status(410).json({ error: 'Your verification code has expired. Please request a new one.' });
  }

  if (entry.attempts >= MAX_OTP_ATTEMPTS) {
    passwordRecoveryStore.delete(admissionNo);
    return res.status(429).json({ error: 'Too many incorrect attempts. Please request a new code.' });
  }

  if (entry.otp !== otp) {
    entry.attempts += 1;
    passwordRecoveryStore.set(admissionNo, entry);
    return res.status(400).json({ error: 'The verification code is incorrect.' });
  }

  entry.verified = true;
  entry.attempts = 0;
  passwordRecoveryStore.set(admissionNo, entry);
  return res.json({ ok: true, message: 'OTP verified successfully.' });
});

router.post('/reset-password', async (req, res) => {
  const admissionNo = normaliseAdmissionNo(req.body.admissionNo || req.body.studentNo);
  const otp = String(req.body.otp || '').trim();
  const newPassword = String(req.body.newPassword || '');
  const confirmPassword = String(req.body.confirmPassword || '');

  if (!admissionNo || !otp) {
    return res.status(400).json({ error: 'Admission number and OTP are required.' });
  }

  const entry = passwordRecoveryStore.get(admissionNo);
  if (!entry || !entry.verified || Date.now() > entry.expiresAt) {
    return res.status(400).json({ error: 'Please verify the OTP before resetting your password.' });
  }

  if (entry.otp !== otp) {
    return res.status(400).json({ error: 'The verification code is incorrect.' });
  }

  if (!newPassword || !confirmPassword) {
    return res.status(400).json({ error: 'A new password and confirmation are required.' });
  }

  if (newPassword.length < 8 || !/[A-Z]/.test(newPassword) || !/\d/.test(newPassword)) {
    return res.status(400).json({ error: 'Password must be at least 8 characters and include one uppercase letter and one number.' });
  }

  if (newPassword !== confirmPassword) {
    return res.status(400).json({ error: 'New password and confirmation do not match.' });
  }

  try {
    const passwordHash = await bcrypt.hash(newPassword, 12);
    await pool.execute(
      `UPDATE students SET password_hash = ?
       WHERE REPLACE(REPLACE(UPPER(TRIM(admission_no)), ' ', ''), '-', '') = ?
         AND LOWER(TRIM(status)) = 'active'`,
      [passwordHash, admissionNo.replace(/[-\s]/g, '')],
    );
    passwordRecoveryStore.delete(admissionNo);
    return res.json({ ok: true, message: 'Your password was updated successfully.' });
  } catch (error) {
    console.error('Password reset failed:', error.message);
    return res.status(500).json({ error: 'Unable to update the password.' });
  }
});

module.exports = router;

