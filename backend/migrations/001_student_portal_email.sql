-- Run once against the existing XAMPP school-health database.
USE school_health_db;

ALTER TABLE students
  ADD COLUMN IF NOT EXISTS admission_no VARCHAR(50) NULL AFTER student_id,
  ADD COLUMN IF NOT EXISTS first_name VARCHAR(80) NULL AFTER admission_no,
  ADD COLUMN IF NOT EXISTS last_name VARCHAR(80) NULL AFTER first_name,
  ADD COLUMN IF NOT EXISTS date_of_birth DATE NULL AFTER last_name,
  ADD COLUMN IF NOT EXISTS gender VARCHAR(30) NULL AFTER date_of_birth,
  ADD COLUMN IF NOT EXISTS school_level VARCHAR(30) NULL AFTER gender,
  ADD COLUMN IF NOT EXISTS registration_no VARCHAR(40) NULL AFTER school_level,
  ADD COLUMN IF NOT EXISTS email VARCHAR(254) NULL UNIQUE AFTER registration_no,
  ADD COLUMN IF NOT EXISTS password_hash VARCHAR(255) NULL AFTER email,
  ADD COLUMN IF NOT EXISTS status ENUM('Active', 'Inactive') NOT NULL DEFAULT 'Active' AFTER password_hash;
