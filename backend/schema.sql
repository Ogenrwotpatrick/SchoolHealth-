CREATE DATABASE IF NOT EXISTS school_health_db;
USE school_health_db;

CREATE TABLE IF NOT EXISTS students (
  student_id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  admission_no VARCHAR(50) NOT NULL,
  first_name VARCHAR(80) NOT NULL,
  last_name VARCHAR(80) NOT NULL,
  full_name VARCHAR(160) NOT NULL,
  date_of_birth DATE NOT NULL,
  gender VARCHAR(30) NOT NULL,
  school_level VARCHAR(30) NOT NULL,
  registration_no VARCHAR(40) NOT NULL,
  email VARCHAR(254) NOT NULL,
  personal_phone VARCHAR(20) NULL,
  guardian_phone VARCHAR(20) NULL,
  password_hash VARCHAR(255) NOT NULL,
  auth_provider ENUM('local', 'google', 'facebook') NOT NULL DEFAULT 'local',
  provider_id VARCHAR(255) NULL DEFAULT NULL,
  status ENUM('Active', 'Inactive') NOT NULL DEFAULT 'Active',
  role ENUM('student') NOT NULL DEFAULT 'student',
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (student_id),
  UNIQUE KEY uq_students_admission_no (admission_no),
  UNIQUE KEY uq_students_registration_no (registration_no),
  UNIQUE KEY uq_students_email (email),
  UNIQUE KEY uq_students_provider (auth_provider, provider_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS student_health_profiles (
  profile_id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  student_id BIGINT UNSIGNED NOT NULL,
  blood_group VARCHAR(10) NULL,
  height_cm DECIMAL(5,2) NULL,
  weight_kg DECIMAL(5,2) NULL,
  bmi DECIMAL(5,2) NULL,
  insurance_provider VARCHAR(120) NULL,
  insurance_policy_no VARCHAR(100) NULL,
  notes TEXT NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (profile_id),
  KEY idx_student_health_profile_student (student_id),
  CONSTRAINT fk_student_health_profile_student FOREIGN KEY (student_id) REFERENCES students(student_id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS student_allergies (
  allergy_id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  student_id BIGINT UNSIGNED NOT NULL,
  allergen VARCHAR(150) NOT NULL,
  reaction VARCHAR(200) NULL,
  severity VARCHAR(30) NULL,
  notes TEXT NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (allergy_id),
  KEY idx_student_allergy_student (student_id),
  CONSTRAINT fk_student_allergy_student FOREIGN KEY (student_id) REFERENCES students(student_id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS student_immunisations (
  immunisation_id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  student_id BIGINT UNSIGNED NOT NULL,
  vaccine_name VARCHAR(150) NOT NULL,
  administered_date DATE NULL,
  due_date DATE NULL,
  status ENUM('up-to-date', 'overdue', 'pending') NOT NULL DEFAULT 'up-to-date',
  notes TEXT NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (immunisation_id),
  KEY idx_student_immunisation_student (student_id),
  CONSTRAINT fk_student_immunisation_student FOREIGN KEY (student_id) REFERENCES students(student_id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS student_clinic_visits (
  clinic_visit_id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  student_id BIGINT UNSIGNED NOT NULL,
  visit_date DATE NOT NULL,
  clinic_name VARCHAR(150) NOT NULL,
  reason VARCHAR(200) NOT NULL,
  diagnosis VARCHAR(200) NULL,
  treatment VARCHAR(250) NULL,
  outcome VARCHAR(200) NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (clinic_visit_id),
  KEY idx_student_clinic_visit_student (student_id),
  CONSTRAINT fk_student_clinic_visit_student FOREIGN KEY (student_id) REFERENCES students(student_id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS student_referrals (
  referral_id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  student_id BIGINT UNSIGNED NOT NULL,
  referral_date DATE NOT NULL,
  referred_to VARCHAR(150) NOT NULL,
  reason VARCHAR(200) NOT NULL,
  status VARCHAR(50) NOT NULL DEFAULT 'Pending',
  outcome VARCHAR(250) NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (referral_id),
  KEY idx_student_referral_student (student_id),
  CONSTRAINT fk_student_referral_student FOREIGN KEY (student_id) REFERENCES students(student_id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS student_examinations (
  examination_id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  student_id BIGINT UNSIGNED NOT NULL,
  examination_type VARCHAR(120) NOT NULL,
  examination_date DATE NOT NULL,
  results VARCHAR(250) NULL,
  follow_up VARCHAR(250) NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (examination_id),
  KEY idx_student_examination_student (student_id),
  CONSTRAINT fk_student_examination_student FOREIGN KEY (student_id) REFERENCES students(student_id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS parent_notifications (
  notification_id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  student_id BIGINT UNSIGNED NOT NULL,
  sender_name VARCHAR(150) NOT NULL,
  subject VARCHAR(200) NOT NULL,
  message TEXT NOT NULL,
  sent_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  is_read TINYINT(1) NOT NULL DEFAULT 0,
  PRIMARY KEY (notification_id),
  KEY idx_parent_notification_student (student_id),
  CONSTRAINT fk_parent_notification_student FOREIGN KEY (student_id) REFERENCES students(student_id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS emergency_contacts (
  emergency_contact_id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  student_id BIGINT UNSIGNED NOT NULL,
  contact_name VARCHAR(150) NOT NULL,
  relationship VARCHAR(80) NOT NULL,
  phone_number VARCHAR(30) NOT NULL,
  email VARCHAR(254) NULL,
  is_primary TINYINT(1) NOT NULL DEFAULT 0,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (emergency_contact_id),
  KEY idx_emergency_contact_student (student_id),
  CONSTRAINT fk_emergency_contact_student FOREIGN KEY (student_id) REFERENCES students(student_id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

INSERT INTO students (
  admission_no, first_name, last_name, full_name, date_of_birth, gender, school_level,
  registration_no, email, personal_phone, guardian_phone, password_hash,
  auth_provider, status, role
) VALUES (
  'ADM-1001', 'Jane', 'Doe', 'Jane Doe', '2012-05-15', 'Female', 'Primary',
  '25/U/1001/SHMS', 'jane.doe@example.com', '+256700123456', '+256700123457',
  '$2b$12$hZlguYun.RlMExY5QEaKm.r.CqACGesj4fQNu1J4me6Igx5TCXW1m',
  'local', 'Active', 'student'
) ON DUPLICATE KEY UPDATE password_hash = VALUES(password_hash), status = VALUES(status);

INSERT INTO student_health_profiles (student_id, blood_group, height_cm, weight_kg, bmi, insurance_provider, insurance_policy_no, notes)
SELECT student_id, 'O+', 128.00, 32.50, 20.10, 'AAR Health', 'AAR-1001', 'Record updated during school entry assessment.'
FROM students WHERE admission_no = 'ADM-1001'
ON DUPLICATE KEY UPDATE blood_group = VALUES(blood_group);

INSERT INTO student_allergies (student_id, allergen, reaction, severity, notes)
SELECT student_id, 'Peanuts', 'Swelling and skin rash', 'Moderate', 'Avoid all peanut-based products.'
FROM students WHERE admission_no = 'ADM-1001'
ON DUPLICATE KEY UPDATE allergen = VALUES(allergen);

INSERT INTO student_allergies (student_id, allergen, reaction, severity, notes)
SELECT student_id, 'Dust', 'Wheezing', 'Mild', 'Keep classroom dust-free when possible.'
FROM students WHERE admission_no = 'ADM-1001'
ON DUPLICATE KEY UPDATE reaction = VALUES(reaction);

INSERT INTO student_immunisations (student_id, vaccine_name, administered_date, due_date, status, notes)
SELECT student_id, 'MMR Vaccine', '2023-02-15', '2023-02-15', 'up-to-date', 'Completed on schedule.'
FROM students WHERE admission_no = 'ADM-1001'
ON DUPLICATE KEY UPDATE vaccine_name = VALUES(vaccine_name);

INSERT INTO student_immunisations (student_id, vaccine_name, administered_date, due_date, status, notes)
SELECT student_id, 'Diphtheria Booster', '2021-06-10', '2024-06-10', 'overdue', 'Please complete booster before the next term.'
FROM students WHERE admission_no = 'ADM-1001'
ON DUPLICATE KEY UPDATE status = VALUES(status);

INSERT INTO student_clinic_visits (student_id, visit_date, clinic_name, reason, diagnosis, treatment, outcome)
SELECT student_id, '2024-03-12', 'School Clinic', 'Fever and sore throat', 'Upper respiratory infection', 'Rest, fluids and paracetamol', 'Recovered within 2 days.'
FROM students WHERE admission_no = 'ADM-1001'
ON DUPLICATE KEY UPDATE diagnosis = VALUES(diagnosis);

INSERT INTO student_referrals (student_id, referral_date, referred_to, reason, status, outcome)
SELECT student_id, '2024-04-05', 'City Hospital', 'Vision screening follow-up', 'Complete', 'Prescription glasses issued.'
FROM students WHERE admission_no = 'ADM-1001'
ON DUPLICATE KEY UPDATE outcome = VALUES(outcome);

INSERT INTO student_examinations (student_id, examination_type, examination_date, results, follow_up)
SELECT student_id, 'Vision Screening', '2024-02-10', 'Mild short-sightedness', 'Follow-up review in 6 months.'
FROM students WHERE admission_no = 'ADM-1001'
ON DUPLICATE KEY UPDATE results = VALUES(results);

INSERT INTO parent_notifications (student_id, sender_name, subject, message)
SELECT student_id, 'School Nurse', 'Hearing review required', 'Please ensure your child attends the hearing review session next Thursday.'
FROM students WHERE admission_no = 'ADM-1001'
ON DUPLICATE KEY UPDATE subject = VALUES(subject);

INSERT INTO emergency_contacts (student_id, contact_name, relationship, phone_number, email, is_primary)
SELECT student_id, 'Mary Doe', 'Mother', '+256700123457', 'mary.doe@example.com', 1
FROM students WHERE admission_no = 'ADM-1001'
ON DUPLICATE KEY UPDATE phone_number = VALUES(phone_number);

INSERT INTO emergency_contacts (student_id, contact_name, relationship, phone_number, email, is_primary)
SELECT student_id, 'John Doe', 'Father', '+256700765432', 'john.doe@example.com', 0
FROM students WHERE admission_no = 'ADM-1001'
ON DUPLICATE KEY UPDATE relationship = VALUES(relationship);
