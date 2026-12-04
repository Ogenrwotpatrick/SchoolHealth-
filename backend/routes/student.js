const express = require('express');
const pool = require('../db');
const authenticate = require('../middleware/authenticate');

const router = express.Router();
router.use(authenticate);
router.use((req, res, next) => {
  if (req.user.role !== 'student' || req.user.userType === 'staff') return res.status(403).json({ error: 'This endpoint is only available to student accounts.' });
  return next();
});

async function fetchStudentNotifications(studentId) {
  const [columnRows] = await pool.query('SHOW COLUMNS FROM parent_notifications');
  const columns = new Set(columnRows.map((column) => column.Field));
  const sender = columns.has('sender_name') ? 'sender_name' : (columns.has('contact_used') ? 'contact_used' : "'School Health Office'");
  const subject = columns.has('subject') ? 'subject' : (columns.has('channel') ? 'channel' : "'Health update'");
  const sentAt = columns.has('sent_at') ? 'sent_at' : (columns.has('created_at') ? 'created_at' : 'notification_id');
  const readColumn = columns.has('acknowledged') ? 'acknowledged' : (columns.has('is_read') ? 'is_read' : null);
  const unreadFilter = readColumn ? ` AND ${readColumn} = 0` : '';
  const [rows] = await pool.execute(
    `SELECT notification_id, student_id, ${sender} AS sender_name, ${subject} AS subject,
      message, ${sentAt} AS sent_at, ${readColumn || '0'} AS is_read
      FROM parent_notifications WHERE student_id = ?${unreadFilter} ORDER BY ${sentAt} DESC`,
    [studentId],
  );
  return { rows, readColumn };
}

function formatEmergencyContact(contact = {}) {
  const isPrimary = contact.is_primary !== undefined ? Number(contact.is_primary) === 1 : Number(contact.priority_order || 0) === 1;
  return {
    emergency_contact_id: contact.emergency_contact_id ?? contact.contact_id,
    student_id: contact.student_id,
    contact_name: contact.contact_name ?? contact.full_name,
    relationship: contact.relationship ?? null,
    phone_number: contact.phone_number ?? contact.phone,
    email: contact.email ?? null,
    is_primary: isPrimary ? 1 : 0,
    priority_order: contact.priority_order ?? (isPrimary ? 1 : 0),
    created_at: contact.created_at,
    updated_at: contact.updated_at,
  };
}

async function getCurrentStudent(studentId) {
  const [rows] = await pool.execute(
    "SELECT student_id AS id, first_name AS firstName, last_name AS lastName, CONCAT(first_name, ' ', last_name) AS fullName, admission_no AS admissionNo, registration_no AS registrationNo, email, personal_phone AS personalPhone, guardian_phone AS guardianPhone, 'student' AS role FROM students WHERE student_id = ? AND status = 'Active' LIMIT 1",
    [studentId],
  );
  return rows[0] || null;
}

router.get('/me', async (req, res) => {
  try {
    const student = await getCurrentStudent(req.user.sub);
    if (!student) return res.status(404).json({ error: 'Student account was not found.' });
    return res.json({ student });
  } catch (error) {
    console.error('Student profile failed:', error.message);
    return res.status(500).json({ error: 'Unable to load the student profile.' });
  }
});

router.get('/dashboard', async (req, res) => {
  try {
    const student = await getCurrentStudent(req.user.sub);
    if (!student) {
      return res.status(404).json({ error: 'Student account was not found.' });
    }

    const studentId = req.user.sub;

    const [healthProfileRows] = await pool.execute(
      `SELECT
        profile_id,
        student_id,
        blood_group,
        height_cm,
        weight_kg,
        has_chronic_condition,
        special_needs,
        insurance_provider,
        last_review_date,
        created_at,
        updated_at
      FROM health_profiles
      WHERE student_id = ?
      ORDER BY updated_at DESC, created_at DESC
      LIMIT 1`,
      [studentId],
    );

    const [allergyRows] = await pool.execute(
      `SELECT allergy_id, student_id, allergen, allergy_type, severity, reaction, notes, created_at, updated_at
       FROM (
         SELECT allergy_id, student_id, allergen, allergy_type, severity, reaction, emergency_action AS notes, created_at, updated_at
         FROM allergies
         WHERE student_id = ?
         UNION ALL
         SELECT CONCAT('condition-', condition_id) AS allergy_id, student_id, condition_name AS allergen,
                'Chronic condition' AS allergy_type, NULL AS severity, regular_medication AS reaction,
                care_instructions AS notes, created_at, updated_at
         FROM chronic_conditions
         WHERE student_id = ? AND is_active = 1
       ) AS student_conditions
       ORDER BY created_at DESC`,
      [studentId, studentId],
    );

    const [immunisationRows] = await pool.execute(
      `SELECT
        i.immunisation_id,
        i.student_id,
        v.vaccine_name,
        i.date_given AS administered_date,
        i.next_due_date AS due_date,
        CASE WHEN i.next_due_date IS NOT NULL AND i.next_due_date < CURDATE() THEN 'overdue' WHEN i.date_given IS NULL THEN 'pending' ELSE 'up-to-date' END AS status,
        CONCAT(COALESCE(i.administered_by, 'School clinic'), ' - ', COALESCE(v.vaccine_name, 'Vaccine')) AS notes,
        i.created_at,
        i.updated_at
      FROM immunisations i
      LEFT JOIN vaccines v ON v.vaccine_id = i.vaccine_id
      WHERE i.student_id = ?
      ORDER BY i.date_given DESC, i.next_due_date DESC`,
      [studentId],
    );

    const [clinicVisitRows] = await pool.execute(
      `SELECT
        visit_id AS clinic_visit_id,
        student_id,
        visit_datetime AS visit_date,
        complaint AS reason,
        diagnosis,
        outcome,
        temperature,
        CONCAT('Clinic visit - ', visit_datetime) AS clinic_name,
        created_at,
        updated_at
      FROM clinic_visits
      WHERE student_id = ?
      ORDER BY visit_datetime DESC`,
      [studentId],
    );

    const [referralRows] = await pool.execute(
      `SELECT
        referral_id,
        student_id,
        referral_date,
        facility_name AS referred_to,
        reason,
        CASE WHEN return_date IS NULL THEN 'Pending' ELSE 'Completed' END AS status,
        COALESCE(feedback, 'Follow-up scheduled') AS outcome,
        created_at,
        updated_at
      FROM referrals
      WHERE student_id = ?
      ORDER BY referral_date DESC`,
      [studentId],
    );

    const [examinationRows] = await pool.execute(
      `SELECT
        exam_id AS examination_id,
        student_id,
        exam_type AS examination_type,
        exam_date AS examination_date,
        findings AS results,
        recommendation AS follow_up,
        created_at,
        updated_at
      FROM medical_examinations
      WHERE student_id = ?
      ORDER BY exam_date DESC`,
      [studentId],
    );

    const { rows: notificationRows } = await fetchStudentNotifications(studentId);

    const [emergencyContactRows] = await pool.execute(
      `SELECT
        contact_id AS emergency_contact_id,
        student_id,
        full_name AS contact_name,
        relationship,
        phone AS phone_number,
        email,
        CASE WHEN priority_order = 1 THEN 1 ELSE 0 END AS is_primary,
        priority_order,
        created_at,
        updated_at
      FROM emergency_contacts
      WHERE student_id = ?
      ORDER BY priority_order ASC, full_name ASC`,
      [studentId],
    );

    return res.json({
      student,
      healthProfile: healthProfileRows[0] || null,
      allergies: allergyRows,
      immunisations: immunisationRows,
      clinicVisits: clinicVisitRows,
      referrals: referralRows,
      examinations: examinationRows,
      notifications: notificationRows,
      emergencyContacts: emergencyContactRows.map(formatEmergencyContact),
    });
  } catch (error) {
    console.error('Student dashboard failed:', error.message);
    return res.status(500).json({ error: 'Unable to load the student dashboard.' });
  }
});

router.get('/health-profile', async (req, res) => {
  try {
    const [rows] = await pool.execute(
      `SELECT
        profile_id,
        student_id,
        blood_group,
        height_cm,
        weight_kg,
        has_chronic_condition,
        special_needs,
        insurance_provider,
        last_review_date,
        created_at,
        updated_at
      FROM health_profiles
      WHERE student_id = ?
      ORDER BY updated_at DESC, created_at DESC
      LIMIT 1`,
      [req.user.sub],
    );
    return res.json({ healthProfile: rows[0] || null });
  } catch (error) {
    console.error('Health profile fetch failed:', error.message);
    return res.status(500).json({ error: 'Unable to load the health profile.' });
  }
});

router.get('/allergies', async (req, res) => {
  try {
    const [rows] = await pool.execute(
      `SELECT allergy_id, student_id, allergen, allergy_type, severity, reaction, notes, created_at, updated_at
       FROM (
         SELECT allergy_id, student_id, allergen, allergy_type, severity, reaction, emergency_action AS notes, created_at, updated_at
         FROM allergies
         WHERE student_id = ?
         UNION ALL
         SELECT CONCAT('condition-', condition_id) AS allergy_id, student_id, condition_name AS allergen,
                'Chronic condition' AS allergy_type, NULL AS severity, regular_medication AS reaction,
                care_instructions AS notes, created_at, updated_at
         FROM chronic_conditions
         WHERE student_id = ? AND is_active = 1
       ) AS student_conditions
       ORDER BY created_at DESC`,
      [req.user.sub, req.user.sub],
    );
    return res.json({ allergies: rows });
  } catch (error) {
    console.error('Allergies fetch failed:', error.message);
    return res.status(500).json({ error: 'Unable to load allergies.' });
  }
});

router.get('/immunisations', async (req, res) => {
  try {
    const [rows] = await pool.execute(
      `SELECT
        i.immunisation_id,
        i.student_id,
        v.vaccine_name,
        i.date_given AS administered_date,
        i.next_due_date AS due_date,
        CASE WHEN i.next_due_date IS NOT NULL AND i.next_due_date < CURDATE() THEN 'overdue' WHEN i.date_given IS NULL THEN 'pending' ELSE 'up-to-date' END AS status,
        CONCAT(COALESCE(i.administered_by, 'School clinic'), ' - ', COALESCE(v.vaccine_name, 'Vaccine')) AS notes,
        i.created_at,
        i.updated_at
      FROM immunisations i
      LEFT JOIN vaccines v ON v.vaccine_id = i.vaccine_id
      WHERE i.student_id = ?
      ORDER BY i.date_given DESC, i.next_due_date DESC`,
      [req.user.sub],
    );
    return res.json({ immunisations: rows });
  } catch (error) {
    console.error('Immunisations fetch failed:', error.message);
    return res.status(500).json({ error: 'Unable to load immunisation records.' });
  }
});

router.get('/clinic-visits', async (req, res) => {
  try {
    const [rows] = await pool.execute(
      `SELECT
        visit_id AS clinic_visit_id,
        student_id,
        visit_datetime AS visit_date,
        complaint AS reason,
        diagnosis,
        outcome,
        temperature,
        CONCAT('Clinic visit - ', visit_datetime) AS clinic_name,
        created_at,
        updated_at
      FROM clinic_visits
      WHERE student_id = ?
      ORDER BY visit_datetime DESC`,
      [req.user.sub],
    );
    return res.json({ clinicVisits: rows });
  } catch (error) {
    console.error('Clinic visits fetch failed:', error.message);
    return res.status(500).json({ error: 'Unable to load clinic visits.' });
  }
});

router.get('/referrals', async (req, res) => {
  try {
    const [rows] = await pool.execute(
      `SELECT
        referral_id,
        student_id,
        referral_date,
        facility_name AS referred_to,
        reason,
        CASE WHEN return_date IS NULL THEN 'Pending' ELSE 'Completed' END AS status,
        COALESCE(feedback, 'Follow-up scheduled') AS outcome,
        created_at,
        updated_at
      FROM referrals
      WHERE student_id = ?
      ORDER BY referral_date DESC`,
      [req.user.sub],
    );
    return res.json({ referrals: rows });
  } catch (error) {
    console.error('Referrals fetch failed:', error.message);
    return res.status(500).json({ error: 'Unable to load referrals.' });
  }
});

router.get('/examinations', async (req, res) => {
  try {
    const [rows] = await pool.execute(
      `SELECT
        exam_id AS examination_id,
        student_id,
        exam_type AS examination_type,
        exam_date AS examination_date,
        findings AS results,
        recommendation AS follow_up,
        created_at,
        updated_at
      FROM medical_examinations
      WHERE student_id = ?
      ORDER BY exam_date DESC`,
      [req.user.sub],
    );
    return res.json({ examinations: rows });
  } catch (error) {
    console.error('Examinations fetch failed:', error.message);
    return res.status(500).json({ error: 'Unable to load medical examinations.' });
  }
});

router.get('/notifications', async (req, res) => {
  try {
    const { rows } = await fetchStudentNotifications(req.user.sub);
    return res.json({ notifications: rows });
  } catch (error) {
    console.error('Notifications fetch failed:', error.message);
    return res.status(500).json({ error: 'Unable to load notifications.' });
  }
});

router.post('/notifications/:id/dismiss', async (req, res) => {
  const notificationId = Number(req.params.id);
  if (!Number.isSafeInteger(notificationId) || notificationId <= 0) {
    return res.status(400).json({ error: 'A valid notification id is required.' });
  }

  try {
    const { readColumn } = await fetchStudentNotifications(req.user.sub);
    if (!readColumn) return res.status(400).json({ error: 'Notifications cannot be dismissed in this database.' });
    const [result] = await pool.execute(
      `UPDATE parent_notifications SET ${readColumn} = 1 WHERE notification_id = ? AND student_id = ?`,
      [notificationId, req.user.sub],
    );
    if (result.affectedRows === 0) {
      return res.status(404).json({ error: 'Notification was not found or was already dismissed.' });
    }
    return res.json({ ok: true });
  } catch (error) {
    console.error('Notification dismiss failed:', error.message);
    return res.status(500).json({ error: 'Unable to dismiss notification.' });
  }
});

router.post('/notifications/dismiss-all', async (req, res) => {
  try {
    const { readColumn } = await fetchStudentNotifications(req.user.sub);
    if (!readColumn) return res.status(400).json({ error: 'Notifications cannot be dismissed in this database.' });
    const [result] = await pool.execute(
      `UPDATE parent_notifications SET ${readColumn} = 1 WHERE student_id = ? AND ${readColumn} = 0`,
      [req.user.sub],
    );
    return res.json({ ok: true, dismissed: result.affectedRows });
  } catch (error) {
    console.error('Dismiss all notifications failed:', error.message);
    return res.status(500).json({ error: 'Unable to dismiss notifications.' });
  }
});

router.get('/emergency-contacts', async (req, res) => {
  try {
    const [rows] = await pool.execute(
      `SELECT
        contact_id AS emergency_contact_id,
        student_id,
        full_name AS contact_name,
        relationship,
        phone AS phone_number,
        email,
        CASE WHEN priority_order = 1 THEN 1 ELSE 0 END AS is_primary,
        priority_order,
        created_at,
        updated_at
      FROM emergency_contacts
      WHERE student_id = ?
      ORDER BY priority_order ASC, full_name ASC`,
      [req.user.sub],
    );
    return res.json({ emergencyContacts: rows.map(formatEmergencyContact) });
  } catch (error) {
    console.error('Emergency contacts fetch failed:', error.message);
    return res.status(500).json({ error: 'Unable to load emergency contacts.' });
  }
});

router.post('/emergency-contacts', async (req, res) => {
  const { contactName, relationship, phoneNumber, email, isPrimary } = req.body || {};

  if (!contactName || !relationship || !phoneNumber) {
    return res.status(400).json({ error: 'Contact name, relationship and phone number are required.' });
  }

  try {
    const priorityOrder = isPrimary ? 1 : 2;
    const [result] = await pool.execute(
      'INSERT INTO emergency_contacts (student_id, full_name, relationship, phone, email, priority_order) VALUES (?, ?, ?, ?, ?, ?)',
      [req.user.sub, String(contactName).trim(), String(relationship).trim(), String(phoneNumber).trim(), String(email || '').trim() || null, priorityOrder],
    );

    const [rows] = await pool.execute(
      `SELECT
        contact_id AS emergency_contact_id,
        student_id,
        full_name AS contact_name,
        relationship,
        phone AS phone_number,
        email,
        CASE WHEN priority_order = 1 THEN 1 ELSE 0 END AS is_primary,
        priority_order,
        created_at,
        updated_at
      FROM emergency_contacts WHERE contact_id = ? LIMIT 1`,
      [result.insertId],
    );
    return res.status(201).json({ emergencyContact: formatEmergencyContact(rows[0]) });
  } catch (error) {
    console.error('Emergency contact create failed:', error.message);
    return res.status(500).json({ error: 'Unable to add emergency contact.' });
  }
});

router.put('/emergency-contacts/:id', async (req, res) => {
  const contactId = Number(req.params.id);
  const { contactName, relationship, phoneNumber, email, isPrimary } = req.body || {};

  if (!contactId) return res.status(400).json({ error: 'Emergency contact id is required.' });

  try {
    const [existing] = await pool.execute('SELECT * FROM emergency_contacts WHERE contact_id = ? AND student_id = ? LIMIT 1', [contactId, req.user.sub]);
    if (!existing[0]) return res.status(404).json({ error: 'Emergency contact was not found.' });

    const nextContactName = contactName ? String(contactName).trim() : existing[0].full_name;
    const nextRelationship = relationship ? String(relationship).trim() : existing[0].relationship;
    const nextPhone = phoneNumber ? String(phoneNumber).trim() : existing[0].phone;
    const nextEmail = email !== undefined ? (String(email).trim() || null) : existing[0].email;
    const nextPriority = isPrimary !== undefined ? (isPrimary ? 1 : 2) : existing[0].priority_order || 2;

    await pool.execute(
      'UPDATE emergency_contacts SET full_name = ?, relationship = ?, phone = ?, email = ?, priority_order = ? WHERE contact_id = ? AND student_id = ?',
      [nextContactName, nextRelationship, nextPhone, nextEmail, nextPriority, contactId, req.user.sub],
    );

    const [rows] = await pool.execute(
      `SELECT
        contact_id AS emergency_contact_id,
        student_id,
        full_name AS contact_name,
        relationship,
        phone AS phone_number,
        email,
        CASE WHEN priority_order = 1 THEN 1 ELSE 0 END AS is_primary,
        priority_order,
        created_at,
        updated_at
      FROM emergency_contacts WHERE contact_id = ? LIMIT 1`,
      [contactId],
    );
    return res.json({ emergencyContact: formatEmergencyContact(rows[0]) });
  } catch (error) {
    console.error('Emergency contact update failed:', error.message);
    return res.status(500).json({ error: 'Unable to update emergency contact.' });
  }
});

router.delete('/emergency-contacts/:id', async (req, res) => {
  const contactId = Number(req.params.id);

  if (!contactId) return res.status(400).json({ error: 'Emergency contact id is required.' });

  try {
    const [result] = await pool.execute('DELETE FROM emergency_contacts WHERE contact_id = ? AND student_id = ?', [contactId, req.user.sub]);
    if (result.affectedRows === 0) return res.status(404).json({ error: 'Emergency contact was not found.' });
    return res.json({ ok: true, message: 'Emergency contact removed.' });
  } catch (error) {
    console.error('Emergency contact delete failed:', error.message);
    return res.status(500).json({ error: 'Unable to remove emergency contact.' });
  }
});

module.exports = router;
