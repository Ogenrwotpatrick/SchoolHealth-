const pool = require('./db');

let ready;

function ensureColumn(table, column, definition) {
  return pool.query(`SHOW COLUMNS FROM ${table} LIKE ?`, [column]).then(([rows]) => {
    if (!rows.length) return pool.query(`ALTER TABLE ${table} ADD COLUMN ${column} ${definition}`);
    return undefined;
  });
}

async function ensureAdminSchema() {
  if (ready) return ready;
  ready = (async () => {
    await pool.query("ALTER TABLE students MODIFY status VARCHAR(20) NOT NULL DEFAULT 'Active'");
    await pool.query(`
      CREATE TABLE IF NOT EXISTS users (
        user_id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
        username VARCHAR(80) NOT NULL UNIQUE,
        password_hash VARCHAR(255) NOT NULL,
        full_name VARCHAR(160) NOT NULL,
        role VARCHAR(80) NOT NULL,
        email VARCHAR(254) NULL,
        is_active TINYINT(1) NOT NULL DEFAULT 1,
        status VARCHAR(30) NOT NULL DEFAULT 'Active',
        last_login DATETIME NULL,
        linked_id BIGINT UNSIGNED NULL,
        created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
        updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
        KEY idx_users_role (role),
        KEY idx_users_linked_id (linked_id)
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4
    `);
    await pool.query(`
      CREATE TABLE IF NOT EXISTS staff (
        staff_id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
        staff_number VARCHAR(50) NOT NULL UNIQUE,
        full_name VARCHAR(160) NOT NULL,
        gender VARCHAR(30) NULL,
        phone VARCHAR(30) NULL,
        email VARCHAR(254) NULL,
        staff_type VARCHAR(80) NULL,
        role VARCHAR(80) NOT NULL,
        status VARCHAR(30) NOT NULL DEFAULT 'Active',
        is_active TINYINT(1) NOT NULL DEFAULT 1,
        linked_id BIGINT UNSIGNED NULL,
        created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
        updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
        KEY idx_staff_linked_id (linked_id),
        KEY idx_staff_role (role),
        CONSTRAINT fk_staff_user FOREIGN KEY (linked_id) REFERENCES users(user_id) ON DELETE SET NULL
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4
    `);
    await pool.query(`
      CREATE TABLE IF NOT EXISTS academic_terms (
        term_id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
        term_name VARCHAR(100) NOT NULL UNIQUE,
        start_date DATE NOT NULL,
        end_date DATE NOT NULL,
        is_current TINYINT(1) NOT NULL DEFAULT 0,
        created_by BIGINT UNSIGNED NULL,
        created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
        updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4
    `);
    await pool.query(`
      CREATE TABLE IF NOT EXISTS school_classes (
        class_id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
        class_name VARCHAR(100) NOT NULL,
        school_level VARCHAR(50) NULL,
        term_id BIGINT UNSIGNED NULL,
        class_teacher_id BIGINT UNSIGNED NULL,
        created_by BIGINT UNSIGNED NULL,
        created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
        updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
        UNIQUE KEY uq_class_term (class_name, term_id),
        KEY idx_class_teacher (class_teacher_id)
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4
    `);
    await pool.query(`
      CREATE TABLE IF NOT EXISTS student_enrolments (
        enrolment_id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
        student_id BIGINT UNSIGNED NOT NULL,
        class_id BIGINT UNSIGNED NULL,
        term_id BIGINT UNSIGNED NULL,
        status VARCHAR(20) NOT NULL DEFAULT 'Active',
        started_at DATE NOT NULL,
        ended_at DATE NULL,
        created_by BIGINT UNSIGNED NULL,
        created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
        updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
        KEY idx_enrolment_student (student_id, status),
        KEY idx_enrolment_class (class_id, term_id)
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4
    `);
    await pool.query(`
      CREATE TABLE IF NOT EXISTS medicine_inventory (
        medicine_id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
        medicine_name VARCHAR(160) NOT NULL,
        quantity INT NOT NULL DEFAULT 0,
        reorder_level INT NOT NULL DEFAULT 10,
        expires_on DATE NULL,
        updated_by BIGINT UNSIGNED NULL,
        created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
        updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
        KEY idx_medicine_expiry (expires_on),
        KEY idx_medicine_quantity (quantity, reorder_level)
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4
    `);
    await pool.query(`
      CREATE TABLE IF NOT EXISTS system_settings (
        setting_id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
        setting_key VARCHAR(120) NOT NULL UNIQUE,
        setting_value TEXT NULL,
        setting_group VARCHAR(80) NULL,
        description TEXT NULL,
        updated_by BIGINT UNSIGNED NULL,
        updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
        created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4
    `);
    await ensureColumn('users', 'email', 'VARCHAR(254) NULL');
    await ensureColumn('users', 'is_active', 'TINYINT(1) NOT NULL DEFAULT 1');
    await ensureColumn('users', 'status', 'VARCHAR(30) NOT NULL DEFAULT "Active"');
    await ensureColumn('users', 'last_login', 'DATETIME NULL');
    await ensureColumn('users', 'linked_id', 'BIGINT UNSIGNED NULL');
    await ensureColumn('staff', 'linked_id', 'BIGINT UNSIGNED NULL');
    await ensureColumn('staff', 'status', 'VARCHAR(30) NOT NULL DEFAULT "Active"');
    await ensureColumn('staff', 'is_active', 'TINYINT(1) NOT NULL DEFAULT 1');
    const [clinicTables] = await pool.query("SHOW TABLES LIKE 'clinic_visits'");
    if (clinicTables.length) await ensureColumn('clinic_visits', 'referral_required', 'TINYINT(1) NOT NULL DEFAULT 0');
    const [referralTables] = await pool.query("SHOW TABLES LIKE 'referrals'");
    if (referralTables.length) await ensureColumn('referrals', 'clinic_visit_id', 'BIGINT UNSIGNED NULL');
  })().catch((error) => {
    ready = null;
    throw error;
  });
  return ready;
}

module.exports = ensureAdminSchema;
