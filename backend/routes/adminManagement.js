const express = require('express');
const bcrypt = require('bcrypt');
const pool = require('../db');
const ensureAdminSchema = require('../adminSchema');

const router = express.Router();
const roles = new Map([
  ['administrator', 'Administrator'],
  ['school nurse', 'School Nurse'],
  ['matron', 'Matron'],
  ['head teacher', 'Head Teacher'],
  ['class teacher', 'Class Teacher'],
]);
const validPassword = (p) => typeof p === 'string' && p.length >= 8 && /[A-Z]/.test(p) && /[a-z]/.test(p) && /\d/.test(p) && /[^A-Za-z0-9\s]/.test(p);

async function getStaffTableMeta() {
  const [columns] = await pool.query('SHOW COLUMNS FROM staff');
  const names = new Set((columns || []).map((column) => String(column.Field)));
  return {
    hasFullName: names.has('full_name'),
    hasStaffNumber: names.has('staff_number'),
    hasStaffNo: names.has('staff_no'),
    hasFirstName: names.has('first_name'),
    hasLastName: names.has('last_name'),
    hasGender: names.has('gender'),
    hasPhone: names.has('phone'),
    hasEmail: names.has('email'),
    hasStaffType: names.has('staff_type'),
    hasRole: names.has('role'),
    hasStatus: names.has('status'),
    hasIsActive: names.has('is_active'),
  };
}

function splitFullName(fullName) {
  const trimmed = String(fullName || '').trim();
  if (!trimmed) return ['Unknown', ''];
  const parts = trimmed.split(/\s+/).filter(Boolean);
  if (parts.length <= 1) return [parts[0] || 'Unknown', ''];
  return [parts.shift(), parts.join(' ')];
}

router.use(async (_req, res, next) => {
  try { await ensureAdminSchema(); next(); }
  catch (error) {
    console.error('Admin schema initialization failed:', error.message);
    res.status(503).json({ error: 'Admin services are unavailable until the school database is ready.' });
  }
});

router.get('/dashboard', async (_req, res) => {
  try {
    const [[students]] = await pool.query("SELECT COUNT(*) total, SUM(LOWER(status)='active') active FROM students");
    const [[staff]] = await pool.query('SELECT COUNT(*) total, SUM(is_active=1) active FROM users');
    const [[terms]] = await pool.query('SELECT COUNT(*) total, SUM(is_current=1) current FROM academic_terms');
    const [[classes]] = await pool.query('SELECT COUNT(*) total FROM school_classes');
    const [[medicines]] = await pool.query('SELECT COUNT(*) total, SUM(quantity<=reorder_level) low, SUM(expires_on IS NOT NULL AND expires_on<CURDATE()) expired FROM medicine_inventory');
    const [[contacts]] = await pool.query("SELECT COUNT(*) total FROM students s WHERE LOWER(s.status)='active' AND NOT EXISTS (SELECT 1 FROM emergency_contacts c WHERE c.student_id=s.student_id)");
    const [statusRows] = await pool.query("SELECT COALESCE(status, 'Unknown') AS label, COUNT(*) AS total FROM students GROUP BY status ORDER BY total DESC LIMIT 6");
    const [levelRows] = await pool.query(`
      SELECT
        CASE
          WHEN TRIM(COALESCE(school_level, '')) = '' THEN 'Unassigned'
          WHEN LOWER(school_level) LIKE 'nursery%' OR LOWER(school_level) LIKE '%nursery%' THEN 'Nursery'
          WHEN LOWER(school_level) LIKE 'primary%' OR LOWER(school_level) LIKE '%primary%' THEN 'Primary'
          WHEN LOWER(school_level) LIKE 'secondary%' OR LOWER(school_level) LIKE '%secondary%' THEN 'Secondary'
          ELSE school_level
        END AS label,
        COUNT(*) AS total
      FROM students
      WHERE TRIM(COALESCE(school_level, '')) <> ''
      GROUP BY CASE
        WHEN TRIM(COALESCE(school_level, '')) = '' THEN 'Unassigned'
        WHEN LOWER(school_level) LIKE 'nursery%' OR LOWER(school_level) LIKE '%nursery%' THEN 'Nursery'
        WHEN LOWER(school_level) LIKE 'primary%' OR LOWER(school_level) LIKE '%primary%' THEN 'Primary'
        WHEN LOWER(school_level) LIKE 'secondary%' OR LOWER(school_level) LIKE '%secondary%' THEN 'Secondary'
        ELSE school_level
      END
      ORDER BY total DESC
      LIMIT 6
    `);

    const palette = ['#3B82F6', '#14B8A6', '#F59E0B', '#8B5CF6', '#10B981', '#EF4444', '#EC4899'];
    const totalStatus = (statusRows || []).reduce((sum, row) => sum + Number(row.total || 0), 0) || 1;
    const pieChart = (statusRows || []).map((row, index) => ({
      label: String(row.label || 'Unknown'),
      value: Number(row.total || 0),
      color: palette[index % palette.length],
    }));

    const maxLevelValue = Math.max(...(levelRows || []).map((row) => Number(row.total || 0)), 1);
    const bubbleChart = (levelRows || []).map((row, index) => ({
      label: String(row.label || 'Unassigned'),
      value: Number(row.total || 0),
      size: 36 + ((Number(row.total || 0) / maxLevelValue) * 54),
      color: palette[index % palette.length],
    }));

    res.json({
      students: { total: Number(students.total || 0), active: Number(students.active || 0) },
      staff: { total: Number(staff.total || 0), active: Number(staff.active || 0) },
      terms: { total: Number(terms.total || 0), current: Number(terms.current || 0) },
      classes: Number(classes.total || 0),
      medicines: { total: Number(medicines.total || 0), lowStock: Number(medicines.low || 0), expired: Number(medicines.expired || 0) },
      studentsMissingContacts: Number(contacts.total || 0),
      bubbleChart: bubbleChart.length ? bubbleChart : [{ label: 'No data', value: 0, size: 34, color: '#CBD5E1' }],
      pieChart: pieChart.length ? pieChart : [{ label: 'No data', value: 1, color: '#CBD5E1' }],
      statusBreakdown: statusRows || [],
      totalStatusValue: totalStatus,
    });
  } catch (error) {
    console.error('Admin dashboard failed:', error.message);
    res.status(500).json({ error: 'Unable to load the admin dashboard.' });
  }
});

router.get('/users', async (_req, res) => {
  try {
    const [users] = await pool.execute('SELECT user_id, username, full_name, role, is_active, created_at, last_login FROM users ORDER BY full_name, username');
    res.json({ users });
  } catch (error) { console.error('User list failed:', error.message); res.status(500).json({ error: 'Unable to load user accounts.' }); }
});

router.get('/staff', async (_req, res) => {
  try {
    const [rows] = await pool.execute(`
      SELECT
        user_id AS staff_id,
        NULL AS staff_number,
        full_name,
        NULL AS gender,
        NULL AS phone,
        email,
        'School Staff' AS staff_type,
        role,
        COALESCE(status, 'Active') AS status,
        COALESCE(is_active, 1) AS is_active,
        user_id,
        username,
        last_login,
        user_id AS linked_id
      FROM users
      WHERE LOWER(TRIM(COALESCE(role, ''))) IN ('administrator', 'school nurse', 'matron', 'head teacher', 'class teacher')
      ORDER BY full_name, username
    `);

    res.json({ staff: rows || [] });
  } catch (error) {
    console.error('Staff list failed:', error.message);
    res.status(500).json({ error: 'Unable to load staff records.' });
  }
});

router.post('/staff', async (req, res) => {
  const staffNumber = String(req.body?.staffNumber || req.body?.staff_number || '').trim() || `STAFF-${Date.now().toString().slice(-6)}`;
  const fullName = String(req.body?.fullName || req.body?.full_name || '').trim();
  const gender = String(req.body?.gender || '').trim() || null;
  const phone = String(req.body?.phone || '').trim() || null;
  const email = String(req.body?.email || '').trim().toLowerCase() || null;
  const staffType = String(req.body?.staffType || req.body?.staff_type || '').trim() || 'School Staff';
  const role = String(req.body?.role || '').trim();
  const username = String(req.body?.username || email || `${fullName.toLowerCase().replace(/\s+/g, '.')}@school`).trim();
  const password = req.body?.password;
  const status = String(req.body?.status || 'Active').trim() || 'Active';

  if (!fullName || !role || !username || !email || !password || !validPassword(password)) {
    return res.status(400).json({ error: 'Complete the staff record with a valid email and a strong password.' });
  }

  const connection = await pool.getConnection();
  try {
    await connection.beginTransaction();
    const [userCheck] = await connection.execute('SELECT user_id FROM users WHERE username = ? OR email = ? LIMIT 1', [username, email]);
    let linkedUserId = null;
    if (userCheck[0]) {
      linkedUserId = userCheck[0].user_id;
      await connection.execute(
        'UPDATE users SET username = ?, full_name = ?, role = ?, email = ?, is_active = 1, status = ? WHERE user_id = ?',
        [username, fullName, role, email, status, linkedUserId],
      );
    } else {
      const hash = await bcrypt.hash(password, 12);
      const [userResult] = await connection.execute(
        'INSERT INTO users (username, password_hash, full_name, role, email, is_active, status, last_login) VALUES (?, ?, ?, ?, ?, 1, ?, NULL)',
        [username, hash, fullName, role, email, status],
      );
      linkedUserId = userResult.insertId;
    }

    const schema = await getStaffTableMeta();
    const [firstName, lastName] = splitFullName(fullName);
    const insertColumns = [];
    const insertValues = [];

    if (schema.hasStaffNumber) {
      insertColumns.push('staff_number');
      insertValues.push(staffNumber);
    } else if (schema.hasStaffNo) {
      insertColumns.push('staff_no');
      insertValues.push(staffNumber);
    }

    if (schema.hasFullName) {
      insertColumns.push('full_name');
      insertValues.push(fullName);
    } else {
      if (schema.hasFirstName) {
        insertColumns.push('first_name');
        insertValues.push(firstName);
      }
      if (schema.hasLastName) {
        insertColumns.push('last_name');
        insertValues.push(lastName || '');
      }
    }

    if (schema.hasGender) {
      insertColumns.push('gender');
      insertValues.push(gender);
    }
    if (schema.hasPhone) {
      insertColumns.push('phone');
      insertValues.push(phone);
    }
    if (schema.hasEmail) {
      insertColumns.push('email');
      insertValues.push(email);
    }
    if (schema.hasStaffType) {
      insertColumns.push('staff_type');
      insertValues.push(staffType);
    }
    if (schema.hasRole) {
      insertColumns.push('role');
      insertValues.push(role);
    }
    if (schema.hasStatus) {
      insertColumns.push('status');
      insertValues.push(status);
    }
    if (schema.hasIsActive) {
      insertColumns.push('is_active');
      insertValues.push(1);
    }
    insertColumns.push('linked_id');
    insertValues.push(linkedUserId);

    const [staffResult] = await connection.execute(
      `INSERT INTO staff (${insertColumns.join(', ')}) VALUES (${insertColumns.map(() => '?').join(', ')})`,
      insertValues,
    );

    await connection.execute('UPDATE users SET linked_id = ?, full_name = ?, role = ?, email = ?, is_active = 1, status = ? WHERE user_id = ?', [linkedUserId, fullName, role, email || null, status, linkedUserId]);
    await connection.commit();
    res.status(201).json({
      staff: {
        staff_id: staffResult.insertId,
        staff_number: staffNumber,
        full_name: fullName,
        email: email || null,
        role,
        status,
        is_active: 1,
        linked_id: linkedUserId,
      },
    });
  } catch (error) {
    await connection.rollback();
    if (error.code === 'ER_DUP_ENTRY') return res.status(409).json({ error: 'That staff number or username is already in use.' });
    console.error('Staff create failed:', error.message);
    res.status(500).json({ error: 'Unable to create staff record.' });
  } finally {
    connection.release();
  }
});

router.patch('/staff/:id', async (req, res) => {
  const id = Number(req.params.id);
  const fullName = String(req.body?.fullName || req.body?.full_name || '').trim();
  const role = String(req.body?.role || '').trim();
  const status = String(req.body?.status || '').trim();
  const isActive = typeof req.body?.isActive === 'boolean' ? req.body.isActive : undefined;
  const staffType = String(req.body?.staffType || req.body?.staff_type || '').trim();
  const email = String(req.body?.email || '').trim().toLowerCase() || null;
  const phone = String(req.body?.phone || '').trim() || null;

  if (!Number.isSafeInteger(id) || id < 1) return res.status(400).json({ error: 'Choose a valid staff member.' });

  try {
    const [userRows] = await pool.execute('SELECT user_id, full_name, role, email, status, is_active FROM users WHERE user_id = ?', [id]);
    const [staffRows] = await pool.execute('SELECT staff_id, linked_id, full_name, role, email, status, is_active, staff_type, phone FROM staff WHERE staff_id = ? OR linked_id = ?', [id, id]);
    const userRecord = userRows[0] || null;
    const staffRecord = staffRows[0] || null;

    if (!userRecord && !staffRecord) {
      return res.status(404).json({ error: 'Staff record not found.' });
    }

    const [userSchemaRows] = await pool.query('SHOW COLUMNS FROM users');
    const [staffSchemaRows] = await pool.query('SHOW COLUMNS FROM staff');
    const userColumns = new Set((userSchemaRows || []).map((column) => column.Field));
    const staffColumns = new Set((staffSchemaRows || []).map((column) => column.Field));

    const userUpdates = [];
    const userValues = [];
    const staffUpdates = [];
    const staffValues = [];

    const pushUserUpdate = (field, value) => {
      if (userColumns.has(field)) {
        userUpdates.push(`${field} = ?`);
        userValues.push(value);
      }
    };

    const pushStaffUpdate = (field, value) => {
      if (staffColumns.has(field)) {
        staffUpdates.push(`${field} = ?`);
        staffValues.push(value);
      }
    };

    if (fullName) {
      pushUserUpdate('full_name', fullName);
      pushStaffUpdate('full_name', fullName);
    }
    if (role) {
      pushUserUpdate('role', role);
      pushStaffUpdate('role', role);
    }
    if (status) {
      pushUserUpdate('status', status);
      pushStaffUpdate('status', status);
    }
    if (typeof isActive === 'boolean') {
      const nextIsActive = isActive ? 1 : 0;
      pushUserUpdate('is_active', nextIsActive);
      pushStaffUpdate('is_active', nextIsActive);
    }
    if (staffType) pushStaffUpdate('staff_type', staffType);
    if (email !== null) {
      pushUserUpdate('email', email);
      pushStaffUpdate('email', email);
    }
    if (phone !== null) pushStaffUpdate('phone', phone);

    if (!userUpdates.length && !staffUpdates.length) {
      return res.status(400).json({ error: 'There is nothing to update.' });
    }

    if (userUpdates.length) {
      userValues.push(id);
      await pool.execute(`UPDATE users SET ${userUpdates.join(', ')} WHERE user_id = ?`, userValues);
    }

    if (staffRecord && staffUpdates.length) {
      staffValues.push(staffRecord.staff_id);
      await pool.execute(`UPDATE staff SET ${staffUpdates.join(', ')} WHERE staff_id = ?`, staffValues);
    }

    res.json({ ok: true, id });
  } catch (error) {
    console.error('Staff update failed:', error.message);
    res.status(500).json({ error: 'Unable to update staff record.' });
  }
});

router.patch('/staff/:id/status', async (req, res) => {
  const id = Number(req.params.id);
  const status = String(req.body?.status || '').trim();
  const isActive = typeof req.body?.isActive === 'boolean' ? req.body.isActive : undefined;
  if (!Number.isSafeInteger(id) || id < 1 || (!status && typeof isActive !== 'boolean')) {
    return res.status(400).json({ error: 'Choose a valid staff member and status.' });
  }
  try {
    const [staffRow] = await pool.execute('SELECT linked_id FROM staff WHERE staff_id = ?', [id]);
    if (!staffRow[0]) return res.status(404).json({ error: 'Staff record not found.' });
    const nextStatus = status || (isActive ? 'Active' : 'Inactive');
    const nextActive = typeof isActive === 'boolean' ? (isActive ? 1 : 0) : (nextStatus !== 'Suspended' && nextStatus !== 'Exited' ? 1 : 0);
    await pool.execute('UPDATE staff SET status = ?, is_active = ? WHERE staff_id = ?', [nextStatus, nextActive, id]);
    if (staffRow[0].linked_id) {
      await pool.execute('UPDATE users SET status = ?, is_active = ? WHERE user_id = ?', [nextStatus, nextActive, staffRow[0].linked_id]);
    }
    res.json({ ok: true, status: nextStatus, is_active: nextActive });
  } catch (error) {
    console.error('Staff status update failed:', error.message);
    res.status(500).json({ error: 'Unable to update staff status.' });
  }
});

router.get('/settings', async (_req, res) => {
  try {
    const [settings] = await pool.execute('SELECT setting_id, setting_key, setting_value, setting_group, description, updated_at FROM system_settings ORDER BY setting_group, setting_key');
    res.json({ settings });
  } catch (error) {
    console.error('Settings load failed:', error.message);
    res.status(500).json({ error: 'Unable to load system settings.' });
  }
});

router.post('/settings', async (req, res) => {
  const settingKey = String(req.body?.settingKey || req.body?.key || '').trim();
  const settingValue = String(req.body?.settingValue ?? req.body?.value ?? '').trim();
  const settingGroup = String(req.body?.settingGroup || req.body?.group || 'system').trim();
  const description = String(req.body?.description || '').trim();

  if (!settingKey) return res.status(400).json({ error: 'Choose a setting name.' });
  try {
    const [result] = await pool.execute(
      `INSERT INTO system_settings (setting_key, setting_value, setting_group, description, updated_by)
       VALUES (?, ?, ?, ?, ?)
       ON DUPLICATE KEY UPDATE setting_value = VALUES(setting_value), setting_group = VALUES(setting_group), description = VALUES(description), updated_by = VALUES(updated_by)`,
      [settingKey, settingValue, settingGroup, description, req.user?.sub || null],
    );
    res.status(201).json({ ok: true, settingId: result.insertId || null, settingKey, settingValue, settingGroup });
  } catch (error) {
    console.error('Settings save failed:', error.message);
    res.status(500).json({ error: 'Unable to save the system setting.' });
  }
});

router.post('/users', async (req, res) => {
  const username = String(req.body?.username||'').trim();
  const fullName = String(req.body?.fullName||'').trim();
  const email = String(req.body?.email || '').trim().toLowerCase() || null;
  const role = roles.get(String(req.body?.role||'').trim().toLowerCase());
  const password = req.body?.password;
  if (!username || username.length>80 || !fullName || fullName.length>160 || !email || !role || !validPassword(password)) {
    return res.status(400).json({ error: 'Enter a username, a valid email, a role, and a password with 8+ characters including uppercase/lowercase letters, a number, and a special character.' });
  }
  try {
    const hash = await bcrypt.hash(password, 12);
    const [r] = await pool.execute('INSERT INTO users (username,password_hash,full_name,email,role,is_active) VALUES (?,?,?,?,?,1)', [username, hash, fullName, email, role]);
    res.status(201).json({ user: { user_id:r.insertId,username,email,full_name:fullName,role,is_active:1 } });
  } catch (error) { if(error.code==='ER_DUP_ENTRY') return res.status(409).json({error:'That username or email is already in use.'}); console.error('User create failed:',error.message); res.status(500).json({error:'Unable to create user account.'}); }
});

router.patch('/users/:id/status', async (req,res) => {
  const id=Number(req.params.id), active=req.body?.isActive;
  if(!Number.isSafeInteger(id)||id<1||typeof active!=='boolean') return res.status(400).json({error:'Choose an account and set it active or inactive.'});
  if(id===Number(req.user.sub)&&!active) return res.status(400).json({error:'You cannot disable your own administrator account.'});
  try { const [r]=await pool.execute('UPDATE users SET is_active=? WHERE user_id=?',[active?1:0,id]); if(!r.affectedRows)return res.status(404).json({error:'User not found.'}); res.json({ok:true,is_active:active?1:0}); }
  catch(error){console.error('User status update failed:',error.message);res.status(500).json({error:'Unable to update user status.'});}
});

router.patch('/users/:id/role', async (req,res) => {
  const id=Number(req.params.id), role=roles.get(String(req.body?.role||'').trim().toLowerCase());
  if(!Number.isSafeInteger(id)||id<1||!role)return res.status(400).json({error:'Choose a valid staff role.'});
  try{const [r]=await pool.execute('UPDATE users SET role=? WHERE user_id=?',[role,id]);if(!r.affectedRows)return res.status(404).json({error:'User not found.'});res.json({ok:true,role});}
  catch(error){console.error('Role update failed:',error.message);res.status(500).json({error:'Unable to update role.'});}
});

router.patch('/users/:id/password', async (req,res) => {
  const id=Number(req.params.id), password=req.body?.password;
  if(!Number.isSafeInteger(id)||id<1||!validPassword(password))return res.status(400).json({error:'Password needs 8+ characters including uppercase/lowercase letters, a number, and a special character.'});
  try{const hash=await bcrypt.hash(password,12);const [r]=await pool.execute('UPDATE users SET password_hash=? WHERE user_id=?',[hash,id]);if(!r.affectedRows)return res.status(404).json({error:'User not found.'});res.json({ok:true});}
  catch(error){console.error('Password reset failed:',error.message);res.status(500).json({error:'Unable to reset password.'});}
});

router.get('/terms', async (_req,res) => {
  try{const [terms]=await pool.execute('SELECT term_id,term_name,start_date,end_date,is_current FROM academic_terms ORDER BY start_date DESC');res.json({terms});}
  catch(error){console.error('Terms list failed:',error.message);res.status(500).json({error:'Unable to load academic terms.'});}
});
router.post('/terms', async (req,res) => {
  const name=String(req.body?.termName||'').trim(), start=String(req.body?.startDate||''), end=String(req.body?.endDate||'');
  if(!name||!/^\d{4}-\d{2}-\d{2}$/.test(start)||!/^\d{4}-\d{2}-\d{2}$/.test(end)||end<start)return res.status(400).json({error:'Enter a term name and valid start and end dates.'});
  try{const [r]=await pool.execute('INSERT INTO academic_terms(term_name,start_date,end_date,created_by) VALUES(?,?,?,?)',[name,start,end,req.user.sub]);res.status(201).json({termId:r.insertId});}
  catch(error){if(error.code==='ER_DUP_ENTRY')return res.status(409).json({error:'That term already exists.'});console.error('Term create failed:',error.message);res.status(500).json({error:'Unable to create term.'});}
});
router.patch('/terms/:id/current', async (req,res) => {
  const id=Number(req.params.id);if(!Number.isSafeInteger(id)||id<1)return res.status(400).json({error:'Choose a valid term.'});
  const c=await pool.getConnection();
  try{await c.beginTransaction();const [rows]=await c.execute('SELECT term_id FROM academic_terms WHERE term_id=? FOR UPDATE',[id]);if(!rows[0]){await c.rollback();return res.status(404).json({error:'Term not found.'});}await c.execute('UPDATE academic_terms SET is_current=0');await c.execute('UPDATE academic_terms SET is_current=1 WHERE term_id=?',[id]);await c.commit();res.json({ok:true,currentTermId:id});}
  catch(error){await c.rollback();console.error('Current term update failed:',error.message);res.status(500).json({error:'Unable to set current term.'});}
  finally{c.release();}
});

router.get('/classes', async (_req,res) => {
  try{
    const [classes]=await pool.execute('SELECT c.class_id,c.class_name,c.school_level,c.term_id,t.term_name,c.class_teacher_id,u.full_name teacher_name FROM school_classes c LEFT JOIN academic_terms t ON t.term_id=c.term_id LEFT JOIN users u ON u.user_id=c.class_teacher_id ORDER BY c.class_name');
    const [teachers]=await pool.execute("SELECT user_id,username,full_name FROM users WHERE is_active=1 AND LOWER(role)='class teacher' ORDER BY full_name");
    const [terms]=await pool.execute('SELECT term_id,term_name,is_current FROM academic_terms ORDER BY start_date DESC');
    res.json({classes,teachers,terms});
  }catch(error){console.error('Class list failed:',error.message);res.status(500).json({error:'Unable to load classes.'});}
});
router.post('/classes', async (req,res) => {
  const name=String(req.body?.className||'').trim(), level=String(req.body?.schoolLevel||'').trim()||null, term=req.body?.termId?Number(req.body.termId):null, teacher=req.body?.classTeacherId?Number(req.body.classTeacherId):null;
  if(!name||name.length>100||(term!==null&&(!Number.isSafeInteger(term)||term<1))||(teacher!==null&&(!Number.isSafeInteger(teacher)||teacher<1)))return res.status(400).json({error:'Enter a class name and valid term and teacher.'});
  try{
    if(term){const [t]=await pool.execute('SELECT term_id FROM academic_terms WHERE term_id=?',[term]);if(!t[0])return res.status(400).json({error:'Select an existing term.'});}
    if(teacher){const [t]=await pool.execute("SELECT user_id FROM users WHERE user_id=? AND is_active=1 AND LOWER(role)='class teacher'",[teacher]);if(!t[0])return res.status(400).json({error:'Select an active class teacher.'});}
    const [r]=await pool.execute('INSERT INTO school_classes(class_name,school_level,term_id,class_teacher_id,created_by) VALUES(?,?,?,?,?)',[name,level,term,teacher,req.user.sub]);res.status(201).json({classId:r.insertId});
  }catch(error){if(error.code==='ER_DUP_ENTRY')return res.status(409).json({error:'That class already exists for this term.'});console.error('Class create failed:',error.message);res.status(500).json({error:'Unable to create class.'});}
});
router.patch('/classes/:id/teacher', async (req,res) => {
  const id=Number(req.params.id), teacher=req.body?.classTeacherId?Number(req.body.classTeacherId):null;
  if(!Number.isSafeInteger(id)||id<1||(teacher!==null&&(!Number.isSafeInteger(teacher)||teacher<1)))return res.status(400).json({error:'Choose a class and valid teacher.'});
  try{if(teacher){const [t]=await pool.execute("SELECT user_id FROM users WHERE user_id=? AND is_active=1 AND LOWER(role)='class teacher'",[teacher]);if(!t[0])return res.status(400).json({error:'Select an active class teacher.'});}const [r]=await pool.execute('UPDATE school_classes SET class_teacher_id=? WHERE class_id=?',[teacher,id]);if(!r.affectedRows)return res.status(404).json({error:'Class not found.'});res.json({ok:true});}
  catch(error){console.error('Class teacher update failed:',error.message);res.status(500).json({error:'Unable to assign teacher.'});}
});

router.patch('/students/:id/status', async (req,res) => {
  const id=Number(req.params.id), status=String(req.body?.status||'');
  if(!Number.isSafeInteger(id)||id<1||!['Active','Transferred','Graduated','Withdrawn'].includes(status))return res.status(400).json({error:'Choose Active, Transferred, Graduated or Withdrawn.'});
  const c=await pool.getConnection();
  try{
    await c.beginTransaction();const [r]=await c.execute('UPDATE students SET status=? WHERE student_id=?',[status,id]);if(!r.affectedRows){await c.rollback();return res.status(404).json({error:'Student not found.'});}
    if (status === 'Active') {
      const [active] = await c.execute("SELECT enrolment_id FROM student_enrolments WHERE student_id=? AND status='Active' LIMIT 1", [id]);
      if (!active[0]) {
        const [[term]] = await c.execute("SELECT term_id FROM academic_terms WHERE is_current=1 LIMIT 1");
        const termId = term && term.term_id ? term.term_id : null;
        await c.execute(
          "INSERT INTO student_enrolments(student_id,term_id,status,started_at,created_by) VALUES(?,?, 'Active', CURDATE(), ?)",
          [id, termId, req.user.sub],
        );
      }
    } else {
      await c.execute("UPDATE student_enrolments SET status=?,ended_at=CURDATE() WHERE student_id=? AND status='Active'", [status, id]);
    }
    await c.commit();res.json({ok:true,status});
  }catch(error){await c.rollback();console.error('Student status update failed:',error.message);res.status(500).json({error:'Unable to update student enrolment status.'});}
  finally{c.release();}
});


router.get('/medicines', async (_req,res) => {
  try{const [medicines]=await pool.execute('SELECT medicine_id,medicine_name,quantity,reorder_level,expires_on FROM medicine_inventory ORDER BY medicine_name');res.json({medicines});}
  catch(error){console.error('Medicine list failed:',error.message);res.status(500).json({error:'Unable to load medicine inventory.'});}
});
router.post('/medicines', async (req,res) => {
  const name=String(req.body?.medicineName||'').trim(),quantity=Number(req.body?.quantity),reorder=Number(req.body?.reorderLevel),expires=String(req.body?.expiresOn||'').trim()||null;
  if(!name||name.length>160||!Number.isInteger(quantity)||quantity<0||!Number.isInteger(reorder)||reorder<0||(expires&&!/^\\d{4}-\\d{2}-\\d{2}$/.test(expires)))return res.status(400).json({error:'Enter a medicine name, non-negative stock and reorder level, and an optional valid expiry date.'});
  try{const [r]=await pool.execute('INSERT INTO medicine_inventory(medicine_name,quantity,reorder_level,expires_on,updated_by) VALUES(?,?,?,?,?)',[name,quantity,reorder,expires,req.user.sub]);res.status(201).json({medicineId:r.insertId});}
  catch(error){console.error('Medicine create failed:',error.message);res.status(500).json({error:'Unable to add medicine.'});}
});
router.patch('/medicines/:id/stock', async (req,res) => {
  const id=Number(req.params.id),quantity=Number(req.body?.quantity),reorder=Number(req.body?.reorderLevel);
  if(!Number.isSafeInteger(id)||id<1||!Number.isInteger(quantity)||quantity<0||!Number.isInteger(reorder)||reorder<0)return res.status(400).json({error:'Enter valid non-negative stock and reorder quantities.'});
  try{const [r]=await pool.execute('UPDATE medicine_inventory SET quantity=?,reorder_level=?,updated_by=? WHERE medicine_id=?',[quantity,reorder,req.user.sub,id]);if(!r.affectedRows)return res.status(404).json({error:'Medicine was not found.'});res.json({ok:true});}
  catch(error){console.error('Medicine stock update failed:',error.message);res.status(500).json({error:'Unable to update stock.'});}
});

router.get('/reports', async (_req,res) => {
  try{
    const [expiredMedicines]=await pool.execute('SELECT medicine_id,medicine_name,quantity,reorder_level,expires_on FROM medicine_inventory WHERE expires_on IS NOT NULL AND expires_on<CURDATE() ORDER BY expires_on');
    const [lowStockMedicines]=await pool.execute('SELECT medicine_id,medicine_name,quantity,reorder_level,expires_on FROM medicine_inventory WHERE quantity<=reorder_level ORDER BY quantity');
    const [overdueImmunisations]=await pool.execute('SELECT i.immunisation_id,i.student_id,s.full_name,s.admission_no,v.vaccine_name,i.next_due_date FROM immunisations i JOIN students s ON s.student_id=i.student_id LEFT JOIN vaccines v ON v.vaccine_id=i.vaccine_id WHERE i.next_due_date IS NOT NULL AND i.next_due_date<CURDATE() ORDER BY i.next_due_date');
    const [severeAllergies]=await pool.execute("SELECT a.allergy_id,a.student_id,s.full_name,s.admission_no,a.allergen,a.severity,a.reaction FROM allergies a JOIN students s ON s.student_id=a.student_id WHERE LOWER(COALESCE(a.severity,'')) IN ('severe','high','life-threatening','life threatening') ORDER BY s.full_name");
    const [missingContacts]=await pool.execute("SELECT s.student_id,s.full_name,s.admission_no FROM students s WHERE LOWER(s.status)='active' AND NOT EXISTS(SELECT 1 FROM emergency_contacts c WHERE c.student_id=s.student_id) ORDER BY s.full_name");
    const [missingReferrals]=await pool.execute('SELECT v.visit_id,v.student_id,s.full_name,s.admission_no,v.visit_datetime,v.complaint,v.diagnosis FROM clinic_visits v JOIN students s ON s.student_id=v.student_id LEFT JOIN referrals r ON r.clinic_visit_id=v.visit_id WHERE v.referral_required=1 AND r.referral_id IS NULL ORDER BY v.visit_datetime DESC');
        const [cols] = await pool.query('SHOW COLUMNS FROM parent_notifications');
    const fields = new Set(cols.map((c) => c.Field));
    const ack = fields.has('acknowledged') ? 'acknowledged' : fields.has('is_read') ? 'is_read' : null;
    let unacknowledgedNotifications = [];
    if (ack) {
      const sent = fields.has('sent_at') ? 'sent_at' : fields.has('created_at') ? 'created_at' : 'notification_id';
      const sql = 'SELECT n.notification_id, n.student_id, s.full_name, s.admission_no, n.message, n.' + sent + ' AS sent_at FROM parent_notifications n JOIN students s ON s.student_id=n.student_id WHERE n.' + ack + '=0 ORDER BY n.' + sent + ' DESC';
      const [n] = await pool.execute(sql);
      unacknowledgedNotifications = n;
    }

    res.json({ expiredMedicines, lowStockMedicines, overdueImmunisations, severeAllergies, missingContacts, missingReferrals, unacknowledgedNotifications });
  } catch (error) {
    console.error('Reports failed:', error.message);
    res.status(500).json({ error: 'Unable to load reports.' });
  }

});

router.get('/audit-log', async (req,res) => {
  const limit=Math.min(200,Math.max(1,Number(req.query.limit)||100)),offset=Math.max(0,Number(req.query.offset)||0);
  try {
    const sql = "SELECT a.log_id AS audit_id, a.user_id AS actor_id, a.actor_role, a.action, a.table_affected AS entity, a.record_id, a.ip_address, a.action_time AS occurred_at, COALESCE(u.full_name,u.username,s.full_name,s.admission_no,CONCAT('User ',a.user_id),'System') actor_name FROM audit_log a LEFT JOIN users u ON u.user_id=a.user_id LEFT JOIN students s ON s.student_id=a.user_id ORDER BY a.action_time DESC, a.log_id DESC LIMIT ? OFFSET ?";
    const [entries] = await pool.execute(sql, [limit, offset]);
    res.json({ entries, limit, offset });
  } catch (error) {
    console.error('Audit log failed:', error.message);
    res.status(500).json({ error: 'Unable to load the audit log.' });
  }
});

module.exports = router;
