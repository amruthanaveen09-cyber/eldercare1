-- ElderCare database schema (MySQL 8)
-- Generated from the same specification as the JPA entities, so they always match.
-- The Spring Boot app can also create these tables itself (spring.jpa.hibernate.ddl-auto=update).

CREATE DATABASE IF NOT EXISTS eldercare_db;
USE eldercare_db;

-- A user role: ADMIN, CAREGIVER, DOCTOR or MANAGEMENT.
CREATE TABLE IF NOT EXISTS roles (
    id BIGINT NOT NULL AUTO_INCREMENT,
    name VARCHAR(30) NOT NULL UNIQUE,
    description VARCHAR(200),
    PRIMARY KEY (id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- A login account. The password is stored only as a BCrypt hash.
CREATE TABLE IF NOT EXISTS users (
    id BIGINT NOT NULL AUTO_INCREMENT,
    username VARCHAR(50) NOT NULL UNIQUE,
    password VARCHAR(100) NOT NULL,
    full_name VARCHAR(100) NOT NULL,
    email VARCHAR(100),
    phone VARCHAR(20),
    role_id BIGINT NOT NULL,
    active BOOLEAN NOT NULL DEFAULT TRUE,
    created_at DATETIME(6),
    PRIMARY KEY (id),
    CONSTRAINT fk_users_role_id FOREIGN KEY (role_id) REFERENCES roles(id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- An on-board doctor of the old-age home.
CREATE TABLE IF NOT EXISTS doctors (
    id BIGINT NOT NULL AUTO_INCREMENT,
    user_id BIGINT UNIQUE,
    full_name VARCHAR(100) NOT NULL,
    qualification VARCHAR(100),
    specialization VARCHAR(100),
    phone VARCHAR(20) NOT NULL,
    email VARCHAR(100),
    emergency_phone VARCHAR(20),
    availability VARCHAR(30) NOT NULL DEFAULT 'AVAILABLE',
    working_hours VARCHAR(100),
    active BOOLEAN NOT NULL DEFAULT TRUE,
    PRIMARY KEY (id),
    CONSTRAINT fk_doctors_user_id FOREIGN KEY (user_id) REFERENCES users(id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- A caregiver who gives medicines to assigned residents.
CREATE TABLE IF NOT EXISTS caregivers (
    id BIGINT NOT NULL AUTO_INCREMENT,
    user_id BIGINT UNIQUE,
    full_name VARCHAR(100) NOT NULL,
    phone VARCHAR(20),
    email VARCHAR(100),
    shift VARCHAR(30) NOT NULL DEFAULT 'MORNING',
    employment_status VARCHAR(30) NOT NULL DEFAULT 'ACTIVE',
    PRIMARY KEY (id),
    CONSTRAINT fk_caregivers_user_id FOREIGN KEY (user_id) REFERENCES users(id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- An elderly resident of the home.
CREATE TABLE IF NOT EXISTS residents (
    id BIGINT NOT NULL AUTO_INCREMENT,
    full_name VARCHAR(100) NOT NULL,
    date_of_birth DATE NOT NULL,
    gender VARCHAR(10) NOT NULL,
    room_number VARCHAR(10) NOT NULL,
    contact_number VARCHAR(20),
    admission_date DATE NOT NULL,
    emergency_contact_name VARCHAR(100),
    emergency_contact_number VARCHAR(20),
    blood_group VARCHAR(5),
    allergies TEXT,
    medical_conditions TEXT,
    medical_notes TEXT,
    photo_url VARCHAR(255),
    doctor_id BIGINT,
    caregiver_id BIGINT,
    active BOOLEAN NOT NULL DEFAULT TRUE,
    PRIMARY KEY (id),
    CONSTRAINT fk_residents_doctor_id FOREIGN KEY (doctor_id) REFERENCES doctors(id),
    CONSTRAINT fk_residents_caregiver_id FOREIGN KEY (caregiver_id) REFERENCES caregivers(id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- A medicine in the home's catalogue (not yet linked to a resident).
CREATE TABLE IF NOT EXISTS medicines (
    id BIGINT NOT NULL AUTO_INCREMENT,
    name VARCHAR(100) NOT NULL UNIQUE,
    form VARCHAR(30),
    strength VARCHAR(50),
    description VARCHAR(255),
    PRIMARY KEY (id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- A medicine prescribed to one resident, with the dose and the daily times.
CREATE TABLE IF NOT EXISTS prescriptions (
    id BIGINT NOT NULL AUTO_INCREMENT,
    resident_id BIGINT NOT NULL,
    medicine_id BIGINT NOT NULL,
    dosage VARCHAR(100) NOT NULL,
    frequency VARCHAR(50) NOT NULL,
    schedule_times VARCHAR(100) NOT NULL,
    start_date DATE NOT NULL,
    end_date DATE,
    food_instruction VARCHAR(30) NOT NULL DEFAULT 'AFTER_FOOD',
    prescribed_by_id BIGINT,
    prescription_reference VARCHAR(100),
    special_instructions TEXT,
    status VARCHAR(30) NOT NULL DEFAULT 'ACTIVE',
    created_at DATETIME(6),
    PRIMARY KEY (id),
    CONSTRAINT fk_prescriptions_resident_id FOREIGN KEY (resident_id) REFERENCES residents(id),
    CONSTRAINT fk_prescriptions_medicine_id FOREIGN KEY (medicine_id) REFERENCES medicines(id),
    CONSTRAINT fk_prescriptions_prescribed_by_id FOREIGN KEY (prescribed_by_id) REFERENCES doctors(id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- One single dose that is due at a date and time (generated from a prescription).
CREATE TABLE IF NOT EXISTS medication_schedules (
    id BIGINT NOT NULL AUTO_INCREMENT,
    prescription_id BIGINT NOT NULL,
    resident_id BIGINT NOT NULL,
    scheduled_at DATETIME(6) NOT NULL,
    time_slot VARCHAR(30) NOT NULL,
    status VARCHAR(30) NOT NULL DEFAULT 'PENDING',
    snoozed_until DATETIME(6),
    pre_reminder_sent BOOLEAN NOT NULL DEFAULT FALSE,
    due_reminder_sent BOOLEAN NOT NULL DEFAULT FALSE,
    overdue_reminder_sent BOOLEAN NOT NULL DEFAULT FALSE,
    version BIGINT,
    PRIMARY KEY (id),
    CONSTRAINT uk_schedule_prescription_time UNIQUE (prescription_id, scheduled_at),
    CONSTRAINT fk_medication_schedules_prescription_id FOREIGN KEY (prescription_id) REFERENCES prescriptions(id),
    CONSTRAINT fk_medication_schedules_resident_id FOREIGN KEY (resident_id) REFERENCES residents(id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- The permanent record of what happened to one dose (given, skipped or missed).
CREATE TABLE IF NOT EXISTS medication_administrations (
    id BIGINT NOT NULL AUTO_INCREMENT,
    schedule_id BIGINT NOT NULL UNIQUE,
    resident_id BIGINT NOT NULL,
    medicine_id BIGINT NOT NULL,
    caregiver_id BIGINT,
    scheduled_at DATETIME(6) NOT NULL,
    administered_at DATETIME(6),
    recorded_at DATETIME(6),
    status VARCHAR(30) NOT NULL,
    dosage_given VARCHAR(100),
    remarks VARCHAR(255),
    skip_reason VARCHAR(255),
    PRIMARY KEY (id),
    CONSTRAINT fk_medication_administrations_schedule_id FOREIGN KEY (schedule_id) REFERENCES medication_schedules(id),
    CONSTRAINT fk_medication_administrations_resident_id FOREIGN KEY (resident_id) REFERENCES residents(id),
    CONSTRAINT fk_medication_administrations_medicine_id FOREIGN KEY (medicine_id) REFERENCES medicines(id),
    CONSTRAINT fk_medication_administrations_caregiver_id FOREIGN KEY (caregiver_id) REFERENCES users(id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- A batch of a medicine in stock.
CREATE TABLE IF NOT EXISTS medicine_inventory (
    id BIGINT NOT NULL AUTO_INCREMENT,
    medicine_id BIGINT NOT NULL,
    batch_number VARCHAR(50) NOT NULL,
    quantity INT NOT NULL DEFAULT 0,
    min_stock_level INT NOT NULL DEFAULT 10,
    expiry_date DATE NOT NULL,
    supplier VARCHAR(100),
    low_stock_alerted_on DATE,
    expiry_alerted_on DATE,
    PRIMARY KEY (id),
    CONSTRAINT fk_medicine_inventory_medicine_id FOREIGN KEY (medicine_id) REFERENCES medicines(id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- A message shown to one user in the notification bell.
CREATE TABLE IF NOT EXISTS notifications (
    id BIGINT NOT NULL AUTO_INCREMENT,
    recipient_id BIGINT NOT NULL,
    type VARCHAR(30) NOT NULL,
    title VARCHAR(150) NOT NULL,
    message VARCHAR(500),
    link VARCHAR(150),
    schedule_id BIGINT,
    read_flag BOOLEAN NOT NULL DEFAULT FALSE,
    created_at DATETIME(6),
    PRIMARY KEY (id),
    CONSTRAINT fk_notifications_recipient_id FOREIGN KEY (recipient_id) REFERENCES users(id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- A family member or guardian to call in an emergency.
CREATE TABLE IF NOT EXISTS emergency_contacts (
    id BIGINT NOT NULL AUTO_INCREMENT,
    resident_id BIGINT NOT NULL,
    name VARCHAR(100) NOT NULL,
    relationship VARCHAR(50),
    phone VARCHAR(20) NOT NULL,
    alternate_phone VARCHAR(20),
    primary_contact BOOLEAN NOT NULL DEFAULT FALSE,
    PRIMARY KEY (id),
    CONSTRAINT fk_emergency_contacts_resident_id FOREIGN KEY (resident_id) REFERENCES residents(id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- An emergency reported by a caregiver about a resident.
CREATE TABLE IF NOT EXISTS emergency_reports (
    id BIGINT NOT NULL AUTO_INCREMENT,
    resident_id BIGINT NOT NULL,
    reported_by_id BIGINT NOT NULL,
    emergency_type VARCHAR(60) NOT NULL,
    description TEXT NOT NULL,
    status VARCHAR(30) NOT NULL DEFAULT 'REPORTED',
    reported_at DATETIME(6),
    handled_by_id BIGINT,
    updated_at DATETIME(6),
    resolution_notes TEXT,
    PRIMARY KEY (id),
    CONSTRAINT fk_emergency_reports_resident_id FOREIGN KEY (resident_id) REFERENCES residents(id),
    CONSTRAINT fk_emergency_reports_reported_by_id FOREIGN KEY (reported_by_id) REFERENCES users(id),
    CONSTRAINT fk_emergency_reports_handled_by_id FOREIGN KEY (handled_by_id) REFERENCES users(id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- Notes written by a doctor after seeing a resident.
CREATE TABLE IF NOT EXISTS doctor_consultations (
    id BIGINT NOT NULL AUTO_INCREMENT,
    resident_id BIGINT NOT NULL,
    doctor_id BIGINT NOT NULL,
    consultation_date DATETIME(6) NOT NULL,
    reason VARCHAR(200),
    notes TEXT NOT NULL,
    follow_up_date DATE,
    PRIMARY KEY (id),
    CONSTRAINT fk_doctor_consultations_resident_id FOREIGN KEY (resident_id) REFERENCES residents(id),
    CONSTRAINT fk_doctor_consultations_doctor_id FOREIGN KEY (doctor_id) REFERENCES doctors(id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- Who did what and when. Used for accountability.
CREATE TABLE IF NOT EXISTS audit_logs (
    id BIGINT NOT NULL AUTO_INCREMENT,
    username VARCHAR(50),
    action VARCHAR(60) NOT NULL,
    entity_type VARCHAR(60),
    entity_id BIGINT,
    details VARCHAR(500),
    created_at DATETIME(6),
    PRIMARY KEY (id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- A key/value setting such as reminder intervals.
CREATE TABLE IF NOT EXISTS system_settings (
    id BIGINT NOT NULL AUTO_INCREMENT,
    setting_key VARCHAR(60) NOT NULL UNIQUE,
    setting_value VARCHAR(255) NOT NULL,
    description VARCHAR(255),
    PRIMARY KEY (id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
