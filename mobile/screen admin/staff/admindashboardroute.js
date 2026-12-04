/**
 * adminDashboard.routes.js
 * Read-only stats for the admin dashboard's alert tiles. Every query here
 * was checked against the actual schema — no new columns/tables needed
 * for any of these seven.
 *
 * `pool` is your mysql2 (or equivalent) connection pool — swap the
 * require path to wherever yours lives.
 */

const express = require('express');
const pool = require('./db/pool');
const requireAdminAuth = require('./middleware/requireAdminAuth');

const router = express.Router();

router.get('/dashboard/stats', requireAdminAuth, async (req, res) => {
  try {
    const [[lowStock]] = await pool.query(
      `SELECT COUNT(*) AS count FROM medicines WHERE quantity_in_stock <= reorder_level`
    );
    const [[expiredMeds]] = await pool.query(
      `SELECT COUNT(*) AS count FROM medicines WHERE expiry_date IS NOT NULL AND expiry_date < CURDATE()`
    );
    const [[overdueVaccines]] = await pool.query(
      `SELECT COUNT(*) AS count FROM immunisations WHERE next_due_date IS NOT NULL AND next_due_date < CURDATE()`
    );
    const [[severeAllergies]] = await pool.query(
      `SELECT COUNT(*) AS count FROM allergies WHERE severity = 'Severe'`
    );
    const [[missingContacts]] = await pool.query(
      `SELECT COUNT(*) AS count FROM students s
       LEFT JOIN emergency_contacts ec ON ec.student_id = s.student_id
       WHERE s.status = 'Active' AND ec.contact_id IS NULL`
    );
    const [[unreferredVisits]] = await pool.query(
      `SELECT COUNT(*) AS count FROM clinic_visits cv
       LEFT JOIN referrals r ON r.visit_id = cv.visit_id
       WHERE cv.outcome = 'Referred' AND r.referral_id IS NULL`
    );
    const [[unacknowledgedNotifications]] = await pool.query(
      `SELECT COUNT(*) AS count FROM parent_notifications WHERE acknowledged = FALSE`
    );

    res.json({
      low_stock: lowStock.count,
      expired_meds: expiredMeds.count,
      overdue_vaccines: overdueVaccines.count,
      severe_allergies: severeAllergies.count,
      missing_contacts: missingContacts.count,
      unreferred_visits: unreferredVisits.count,
      unacknowledged_notifications: unacknowledgedNotifications.count,
    });
  } catch (err) {
    console.error('dashboard/stats error:', err);
    res.status(500).json({ message: 'Could not load dashboard stats.' });
  }
});

// Account listing — supports "disable/re-enable any account" (#4),
// which has nowhere to start from without a browsable list.
router.get('/accounts', requireAdminAuth, async (req, res) => {
  const { role, status, q } = req.query; // optional filters
  const conditions = [];
  const params = [];

  if (role) { conditions.push('role = ?'); params.push(role); }
  if (status === 'active') conditions.push('is_active = TRUE');
  if (status === 'inactive') conditions.push('is_active = FALSE');
  if (q) { conditions.push('(username LIKE ? OR email LIKE ? OR full_name LIKE ?)'); params.push(`%${q}%`, `%${q}%`, `%${q}%`); }

  const where = conditions.length ? `WHERE ${conditions.join(' AND ')}` : '';
  const [rows] = await pool.query(
    `SELECT user_id, username, email, full_name, role, is_active, last_login
     FROM users ${where} ORDER BY full_name ASC LIMIT 200`,
    params
  );
  res.json({ accounts: rows });
});

router.patch('/accounts/:userId/status', requireAdminAuth, async (req, res) => {
  const { userId } = req.params;
  const { is_active, reason } = req.body;
  if (typeof is_active !== 'boolean') {
    return res.status(400).json({ message: 'is_active (boolean) is required.' });
  }

  await pool.query(`UPDATE users SET is_active = ? WHERE user_id = ?`, [is_active, userId]);
  await pool.query(
    `INSERT INTO audit_log (user_id, action, table_affected, record_id, details)
     VALUES (?, 'UPDATE', 'users', ?, ?)`,
    [req.user.user_id, userId, JSON.stringify({ field: 'is_active', new_value: is_active, reason: reason || null })]
  );

  res.json({ message: is_active ? 'Account re-enabled.' : 'Account disabled.' });
});

module.exports = router;