-- DAMS (Damage and Assistance Management System) Database Schema
-- PostgreSQL compatible with pgAdmin

-- Drop tables if exist (for clean setup)
DROP TABLE IF EXISTS assistance_distributions CASCADE;
DROP TABLE IF EXISTS verifications CASCADE;
DROP TABLE IF EXISTS damage_reports CASCADE;
DROP TABLE IF EXISTS relief_items CASCADE;
DROP TABLE IF EXISTS residents CASCADE;
DROP TABLE IF EXISTS households CASCADE;
DROP TABLE IF EXISTS users CASCADE;

-- Users table (Admin, Encoder, Responder)
CREATE TABLE users (
    user_id SERIAL PRIMARY KEY,
    full_name VARCHAR(100) NOT NULL,
    username VARCHAR(50) UNIQUE NOT NULL,
    password_hash VARCHAR(255) NOT NULL,
    role VARCHAR(20) NOT NULL CHECK (role IN ('Admin', 'Encoder', 'Responder')),
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- Households table
CREATE TABLE households (
    household_id SERIAL PRIMARY KEY,
    household_head VARCHAR(100) NOT NULL,
    barangay_location VARCHAR(100) NOT NULL,
    family_count INTEGER NOT NULL CHECK (family_count > 0),
    status VARCHAR(20) DEFAULT 'unserved' CHECK (status IN ('served', 'unserved')),
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- Residents table
CREATE TABLE residents (
    resident_id SERIAL PRIMARY KEY,
    full_name VARCHAR(100) NOT NULL,
    address VARCHAR(255),
    contact_number VARCHAR(20),
    household_id INTEGER NOT NULL REFERENCES households(household_id) ON DELETE CASCADE,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- Relief Items inventory
CREATE TABLE relief_items (
    item_id SERIAL PRIMARY KEY,
    item_name VARCHAR(100) NOT NULL,
    category VARCHAR(50) NOT NULL,
    stock_quantity INTEGER NOT NULL DEFAULT 0 CHECK (stock_quantity >= 0),
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- Damage Reports
CREATE TABLE damage_reports (
    damage_id SERIAL PRIMARY KEY,
    household_id INTEGER NOT NULL REFERENCES households(household_id) ON DELETE CASCADE,
    reporter_id INTEGER REFERENCES users(user_id) ON DELETE SET NULL,
    damage_level VARCHAR(20) NOT NULL CHECK (damage_level IN ('Minor', 'Moderate', 'Severe', 'Total')),
    description TEXT,
    report_date TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    verification_status VARCHAR(20) DEFAULT 'Pending' CHECK (verification_status IN ('Pending', 'Verified', 'Rejected'))
);

-- Verifications
CREATE TABLE verifications (
    verification_id SERIAL PRIMARY KEY,
    damage_id INTEGER NOT NULL REFERENCES damage_reports(damage_id) ON DELETE CASCADE,
    responder_id INTEGER REFERENCES users(user_id) ON DELETE SET NULL,
    verification_notes TEXT,
    verification_date TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    photo_evidence VARCHAR(500)
);

-- Assistance Distributions
CREATE TABLE assistance_distributions (
    distribution_id SERIAL PRIMARY KEY,
    household_id INTEGER NOT NULL REFERENCES households(household_id) ON DELETE CASCADE,
    item_id INTEGER NOT NULL REFERENCES relief_items(item_id) ON DELETE CASCADE,
    quantity INTEGER NOT NULL CHECK (quantity > 0),
    distribution_date TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    encoded_by INTEGER REFERENCES users(user_id) ON DELETE SET NULL
);

-- Indexes for performance
CREATE INDEX idx_households_status ON households(status);
CREATE INDEX idx_households_barangay ON households(barangay_location);
CREATE INDEX idx_damage_reports_status ON damage_reports(verification_status);
CREATE INDEX idx_damage_reports_level ON damage_reports(damage_level);
CREATE INDEX idx_distributions_date ON assistance_distributions(distribution_date);

-- Trigger to update household status when assistance is distributed
CREATE OR REPLACE FUNCTION update_household_status()
RETURNS TRIGGER AS $$
BEGIN
    UPDATE households SET status = 'served', updated_at = CURRENT_TIMESTAMP
    WHERE household_id = NEW.household_id;
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER trigger_update_household_status
AFTER INSERT ON assistance_distributions
FOR EACH ROW EXECUTE FUNCTION update_household_status();

-- Trigger to update timestamps
CREATE OR REPLACE FUNCTION update_timestamp()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = CURRENT_TIMESTAMP;
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER trigger_households_timestamp
BEFORE UPDATE ON households
FOR EACH ROW EXECUTE FUNCTION update_timestamp();

CREATE TRIGGER trigger_relief_items_timestamp
BEFORE UPDATE ON relief_items
FOR EACH ROW EXECUTE FUNCTION update_timestamp();
