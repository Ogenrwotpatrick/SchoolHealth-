USE school_health_db;

ALTER TABLE students MODIFY status VARCHAR(20) NOT NULL DEFAULT 'Active';

CREATE TABLE IF NOT EXISTS academic_terms (
  term_id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  term_name VARCHAR(100) NOT NULL,
  start_date DATE NOT NULL,
  end_date DATE NOT NULL,
  is_current TINYINT(1) NOT NULL DEFAULT 0,
  created_by BIGINT UNSIGNED NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (term_id),
  UNIQUE KEY uq_academic_term_name (term_name)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS school_classes (
  class_id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  class_name VARCHAR(100) NOT NULL,
  school_level VARCHAR(50) NULL,
  term_id BIGINT UNSIGNED NULL,
  class_teacher_id BIGINT UNSIGNED NULL,
  created_by BIGINT UNSIGNED NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (class_id),
  UNIQUE KEY uq_class_term (class_name, term_id),
  KEY idx_class_teacher (class_teacher_id),
  CONSTRAINT fk_school_class_term FOREIGN KEY (term_id) REFERENCES academic_terms(term_id) ON DELETE SET NULL,
  CONSTRAINT fk_school_class_teacher FOREIGN KEY (class_teacher_id) REFERENCES users(user_id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS student_enrolments (
  enrolment_id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  student_id BIGINT UNSIGNED NOT NULL,
  class_id BIGINT UNSIGNED NULL,
  term_id BIGINT UNSIGNED NULL,
  status VARCHAR(20) NOT NULL DEFAULT 'Active',
  started_at DATE NOT NULL DEFAULT (CURRENT_DATE),
  ended_at DATE NULL,
  created_by BIGINT UNSIGNED NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (enrolment_id),
  KEY idx_enrolment_student (student_id, status),
  KEY idx_enrolment_class (class_id, term_id),
  CONSTRAINT fk_enrolment_student FOREIGN KEY (student_id) REFERENCES students(student_id) ON DELETE CASCADE,
  CONSTRAINT fk_enrolment_class FOREIGN KEY (class_id) REFERENCES school_classes(class_id) ON DELETE SET NULL,
  CONSTRAINT fk_enrolment_term FOREIGN KEY (term_id) REFERENCES academic_terms(term_id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS medicine_inventory (
  medicine_id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  medicine_name VARCHAR(160) NOT NULL,
  quantity INT NOT NULL DEFAULT 0,
  reorder_level INT NOT NULL DEFAULT 10,
  expires_on DATE NULL,
  updated_by BIGINT UNSIGNED NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (medicine_id),
  KEY idx_medicine_expiry (expires_on),
  KEY idx_medicine_quantity (quantity, reorder_level)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS audit_log (
  audit_id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  actor_id VARCHAR(80) NULL,
  actor_role VARCHAR(60) NOT NULL DEFAULT 'anonymous',
  action VARCHAR(12) NOT NULL,
  entity VARCHAR(100) NOT NULL,
  record_id VARCHAR(100) NULL,
  ip_address VARCHAR(64) NULL,
  occurred_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (audit_id),
  KEY idx_audit_log_time (occurred_at),
  KEY idx_audit_log_actor (actor_id, occurred_at),
  KEY idx_audit_log_entity (entity, occurred_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

ALTER TABLE clinic_visits ADD COLUMN referral_required TINYINT(1) NOT NULL DEFAULT 0;
ALTER TABLE referrals ADD COLUMN clinic_visit_id BIGINT UNSIGNED NULL;
