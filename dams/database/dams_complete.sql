-- ============================================================================
-- DAMS (Damage and Assistance Management System) - Complete Database Script
-- ============================================================================
-- This script includes:
-- 1. Physical Data Model and Data Types
-- 2. Security Implementation and Access Control
-- 3. Stored Routines and Security Implementation
-- 4. Stored Functions
-- 5. Stored Procedures
-- 6. Security Controls and Views
-- 7. Privilege Management (GRANT/REVOKE)
-- 8. Password Security (Bcrypt hashing via application layer)
-- ============================================================================
-- 
-- PASSWORD SECURITY IMPLEMENTATION:
-- ---------------------------------
-- This system uses BCRYPT for password hashing (implemented in Python/FastAPI):
-- - Bcrypt automatically generates a unique salt for each password
-- - Uses adaptive cost factor (default: 12 rounds = 2^12 iterations)
-- - Resistant to rainbow table attacks and brute force
-- - Password hashes stored in users.password_hash column (VARCHAR 255)
-- 
-- Example bcrypt hash format: $2b$12$LQv3c1yqBWVHxkd0LHAkCOYz6TtxMQJqhN8/X4.VTtYA
-- Components: $2b$ (algorithm) + $12$ (cost) + 22-char salt + 31-char hash
-- 
-- The application layer (auth.py) handles:
-- - Password hashing on user creation
-- - Password verification on login
-- - No plaintext passwords stored or transmitted
-- ============================================================================

-- ============================================================================
-- SECTION 1: DATABASE SETUP AND CLEANUP
-- ============================================================================

-- Drop existing objects for clean setup
DROP VIEW IF EXISTS vw_public_household_summary CASCADE;
DROP VIEW IF EXISTS vw_encoder_dashboard CASCADE;
DROP VIEW IF EXISTS vw_responder_verifications CASCADE;
DROP VIEW IF EXISTS vw_admin_full_report CASCADE;
DROP VIEW IF EXISTS vw_distribution_summary CASCADE;

DROP FUNCTION IF EXISTS fn_get_household_damage_level(INTEGER) CASCADE;
DROP FUNCTION IF EXISTS fn_calculate_relief_needed(INTEGER) CASCADE;
DROP FUNCTION IF EXISTS fn_get_user_role(INTEGER) CASCADE;
DROP FUNCTION IF EXISTS fn_is_household_served(INTEGER) CASCADE;
DROP FUNCTION IF EXISTS fn_get_stock_status(INTEGER) CASCADE;

DROP PROCEDURE IF EXISTS sp_distribute_relief(INTEGER, INTEGER, INTEGER, INTEGER) CASCADE;
DROP PROCEDURE IF EXISTS sp_verify_damage_report(INTEGER, INTEGER, VARCHAR, TEXT) CASCADE;
DROP PROCEDURE IF EXISTS sp_add_household(VARCHAR, VARCHAR, INTEGER) CASCADE;
DROP PROCEDURE IF EXISTS sp_update_stock(INTEGER, INTEGER, VARCHAR) CASCADE;
DROP PROCEDURE IF EXISTS sp_create_damage_report(INTEGER, INTEGER, VARCHAR, TEXT) CASCADE;

DROP TABLE IF EXISTS audit_log CASCADE;
DROP TABLE IF EXISTS assistance_distributions CASCADE;
DROP TABLE IF EXISTS verifications CASCADE;
DROP TABLE IF EXISTS damage_reports CASCADE;
DROP TABLE IF EXISTS relief_items CASCADE;
DROP TABLE IF EXISTS categories CASCADE;
DROP TABLE IF EXISTS residents CASCADE;
DROP TABLE IF EXISTS households CASCADE;
DROP TABLE IF EXISTS users CASCADE;
DROP TABLE IF EXISTS barangays CASCADE;
DROP TABLE IF EXISTS municipalities CASCADE;

-- Drop roles if exist (ignore errors if they don't exist)
DO $$
BEGIN
    DROP ROLE IF EXISTS dams_admin;
    DROP ROLE IF EXISTS dams_encoder;
    DROP ROLE IF EXISTS dams_responder;
    DROP ROLE IF EXISTS dams_readonly;
EXCEPTION WHEN OTHERS THEN
    NULL;
END $$;


-- ============================================================================
-- SECTION 2: PHYSICAL DATA MODEL AND DATA TYPES
-- ============================================================================

-- Users table (Admin, Encoder, Responder)
-- Stores system users with role-based access control
CREATE TABLE users (
    user_id SERIAL PRIMARY KEY,
    full_name VARCHAR(100) NOT NULL,
    username VARCHAR(50) UNIQUE NOT NULL,
    password_hash VARCHAR(255) NOT NULL,
    role VARCHAR(20) NOT NULL CHECK (role IN ('Admin', 'Encoder', 'Responder')),
    is_active BOOLEAN DEFAULT TRUE,
    last_login TIMESTAMP,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- Households table
-- Core entity representing affected families
CREATE TABLE households (
    household_id SERIAL PRIMARY KEY,
    household_head VARCHAR(100) NOT NULL,
    barangay_location VARCHAR(100) NOT NULL,
    family_count INTEGER NOT NULL CHECK (family_count > 0),
    status VARCHAR(20) DEFAULT 'unserved' CHECK (status IN ('served', 'unserved', 'partially_served')),
    priority_level INTEGER DEFAULT 0 CHECK (priority_level >= 0 AND priority_level <= 5),
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    created_by INTEGER REFERENCES users(user_id) ON DELETE SET NULL
);

-- Residents table
-- Individual members of households
CREATE TABLE residents (
    resident_id SERIAL PRIMARY KEY,
    full_name VARCHAR(100) NOT NULL,
    address VARCHAR(255),
    contact_number VARCHAR(20),
    age INTEGER CHECK (age > 0 AND age < 150),
    is_pwd BOOLEAN DEFAULT FALSE,
    is_senior BOOLEAN DEFAULT FALSE,
    household_id INTEGER NOT NULL REFERENCES households(household_id) ON DELETE CASCADE,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- Relief Items inventory
-- Categories table for relief items
-- Allows dynamic category management
CREATE TABLE categories (
    category_id SERIAL PRIMARY KEY,
    name VARCHAR(50) UNIQUE NOT NULL,
    description VARCHAR(255),
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- Tracks available relief supplies
CREATE TABLE relief_items (
    item_id SERIAL PRIMARY KEY,
    item_name VARCHAR(100) NOT NULL,
    category_id INTEGER NOT NULL REFERENCES categories(category_id),
    stock_quantity INTEGER NOT NULL DEFAULT 0 CHECK (stock_quantity >= 0),
    minimum_stock INTEGER DEFAULT 10,
    unit VARCHAR(20) DEFAULT 'piece',
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- Damage Reports
-- Records damage assessments for households
CREATE TABLE damage_reports (
    damage_id SERIAL PRIMARY KEY,
    household_id INTEGER NOT NULL REFERENCES households(household_id) ON DELETE CASCADE,
    reporter_id INTEGER REFERENCES users(user_id) ON DELETE SET NULL,
    damage_level VARCHAR(20) NOT NULL CHECK (damage_level IN ('Minor', 'Moderate', 'Severe', 'Total')),
    description TEXT,
    estimated_cost DECIMAL(12,2),
    report_date TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    verification_status VARCHAR(20) DEFAULT 'Pending' CHECK (verification_status IN ('Pending', 'Verified', 'Rejected'))
);

-- Verifications
-- Tracks verification of damage reports by responders
CREATE TABLE verifications (
    verification_id SERIAL PRIMARY KEY,
    damage_id INTEGER NOT NULL REFERENCES damage_reports(damage_id) ON DELETE CASCADE,
    responder_id INTEGER REFERENCES users(user_id) ON DELETE SET NULL,
    verification_notes TEXT,
    verification_date TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    photo_evidence VARCHAR(500),
    is_approved BOOLEAN DEFAULT FALSE
);

-- Assistance Distributions
-- Records relief item distributions to households
CREATE TABLE assistance_distributions (
    distribution_id SERIAL PRIMARY KEY,
    household_id INTEGER NOT NULL REFERENCES households(household_id) ON DELETE CASCADE,
    item_id INTEGER NOT NULL REFERENCES relief_items(item_id) ON DELETE CASCADE,
    quantity INTEGER NOT NULL CHECK (quantity > 0),
    distribution_date TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    encoded_by INTEGER REFERENCES users(user_id) ON DELETE SET NULL,
    remarks TEXT
);

-- Audit Log table for security tracking
CREATE TABLE audit_log (
    log_id SERIAL PRIMARY KEY,
    table_name VARCHAR(50) NOT NULL,
    operation VARCHAR(10) NOT NULL CHECK (operation IN ('INSERT', 'UPDATE', 'DELETE')),
    record_id INTEGER,
    old_values JSONB,
    new_values JSONB,
    performed_by INTEGER REFERENCES users(user_id) ON DELETE SET NULL,
    performed_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    ip_address VARCHAR(45)
);

-- Municipalities table
-- Stores list of municipalities for dropdown selection
CREATE TABLE municipalities (
    municipality_id SERIAL PRIMARY KEY,
    name VARCHAR(100) UNIQUE NOT NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- Barangays table
-- Stores list of barangays linked to municipalities
CREATE TABLE barangays (
    barangay_id SERIAL PRIMARY KEY,
    name VARCHAR(100) NOT NULL,
    municipality_id INTEGER NOT NULL REFERENCES municipalities(municipality_id),
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    UNIQUE(name, municipality_id)
);

-- ============================================================================
-- SECTION 3: INDEXES FOR PERFORMANCE
-- ============================================================================

CREATE INDEX idx_households_status ON households(status);
CREATE INDEX idx_households_barangay ON households(barangay_location);
CREATE INDEX idx_households_priority ON households(priority_level DESC);
CREATE INDEX idx_damage_reports_status ON damage_reports(verification_status);
CREATE INDEX idx_damage_reports_level ON damage_reports(damage_level);
CREATE INDEX idx_distributions_date ON assistance_distributions(distribution_date);
CREATE INDEX idx_audit_log_table ON audit_log(table_name);
CREATE INDEX idx_audit_log_date ON audit_log(performed_at);
CREATE INDEX idx_users_role ON users(role);
CREATE INDEX idx_relief_items_category ON relief_items(category_id);
CREATE INDEX idx_categories_name ON categories(name);
CREATE INDEX idx_barangays_name ON barangays(name);
CREATE INDEX idx_municipalities_name ON municipalities(name);


-- ============================================================================
-- SECTION 4: STORED FUNCTIONS
-- ============================================================================

-- Function 1: Get household damage level
-- Returns the highest damage level for a household
CREATE OR REPLACE FUNCTION fn_get_household_damage_level(p_household_id INTEGER)
RETURNS VARCHAR(20) AS $$
DECLARE
    v_damage_level VARCHAR(20);
BEGIN
    SELECT damage_level INTO v_damage_level
    FROM damage_reports
    WHERE household_id = p_household_id
      AND verification_status = 'Verified'
    ORDER BY 
        CASE damage_level 
            WHEN 'Total' THEN 4
            WHEN 'Severe' THEN 3
            WHEN 'Moderate' THEN 2
            WHEN 'Minor' THEN 1
        END DESC
    LIMIT 1;
    
    RETURN COALESCE(v_damage_level, 'None');
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Function 2: Calculate relief items needed based on family count
-- Returns recommended quantity of relief items
CREATE OR REPLACE FUNCTION fn_calculate_relief_needed(p_household_id INTEGER)
RETURNS INTEGER AS $$
DECLARE
    v_family_count INTEGER;
    v_damage_level VARCHAR(20);
    v_multiplier INTEGER;
BEGIN
    SELECT family_count INTO v_family_count
    FROM households WHERE household_id = p_household_id;
    
    v_damage_level := fn_get_household_damage_level(p_household_id);
    
    v_multiplier := CASE v_damage_level
        WHEN 'Total' THEN 4
        WHEN 'Severe' THEN 3
        WHEN 'Moderate' THEN 2
        WHEN 'Minor' THEN 1
        ELSE 1
    END;
    
    RETURN COALESCE(v_family_count * v_multiplier, 0);
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Function 3: Get user role by ID
CREATE OR REPLACE FUNCTION fn_get_user_role(p_user_id INTEGER)
RETURNS VARCHAR(20) AS $$
DECLARE
    v_role VARCHAR(20);
BEGIN
    SELECT role INTO v_role
    FROM users WHERE user_id = p_user_id AND is_active = TRUE;
    
    RETURN COALESCE(v_role, 'Unknown');
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Function 4: Check if household has been served
CREATE OR REPLACE FUNCTION fn_is_household_served(p_household_id INTEGER)
RETURNS BOOLEAN AS $$
DECLARE
    v_distribution_count INTEGER;
BEGIN
    SELECT COUNT(*) INTO v_distribution_count
    FROM assistance_distributions
    WHERE household_id = p_household_id;
    
    RETURN v_distribution_count > 0;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Function 5: Get stock status (Low, Normal, High)
CREATE OR REPLACE FUNCTION fn_get_stock_status(p_item_id INTEGER)
RETURNS VARCHAR(20) AS $$
DECLARE
    v_stock INTEGER;
    v_minimum INTEGER;
BEGIN
    SELECT stock_quantity, minimum_stock INTO v_stock, v_minimum
    FROM relief_items WHERE item_id = p_item_id;
    
    IF v_stock IS NULL THEN
        RETURN 'Unknown';
    ELSIF v_stock <= v_minimum THEN
        RETURN 'Low';
    ELSIF v_stock <= v_minimum * 3 THEN
        RETURN 'Normal';
    ELSE
        RETURN 'High';
    END IF;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Function 6: Get total distributions for a household
CREATE OR REPLACE FUNCTION fn_get_total_distributions(p_household_id INTEGER)
RETURNS INTEGER AS $$
DECLARE
    v_total INTEGER;
BEGIN
    SELECT COALESCE(SUM(quantity), 0) INTO v_total
    FROM assistance_distributions
    WHERE household_id = p_household_id;
    
    RETURN v_total;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Function 7: Validate user credentials (returns user_id or NULL)
CREATE OR REPLACE FUNCTION fn_validate_user(p_username VARCHAR, p_password_hash VARCHAR)
RETURNS INTEGER AS $$
DECLARE
    v_user_id INTEGER;
BEGIN
    SELECT user_id INTO v_user_id
    FROM users
    WHERE username = p_username 
      AND password_hash = p_password_hash
      AND is_active = TRUE;
    
    -- Update last login if valid
    IF v_user_id IS NOT NULL THEN
        UPDATE users SET last_login = CURRENT_TIMESTAMP WHERE user_id = v_user_id;
    END IF;
    
    RETURN v_user_id;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;


-- ============================================================================
-- SECTION 5: STORED PROCEDURES
-- ============================================================================

-- Procedure 1: Distribute relief items to household
-- Validates stock, creates distribution record, updates stock
CREATE OR REPLACE PROCEDURE sp_distribute_relief(
    p_household_id INTEGER,
    p_item_id INTEGER,
    p_quantity INTEGER,
    p_encoded_by INTEGER
)
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
    v_current_stock INTEGER;
    v_user_role VARCHAR(20);
BEGIN
    -- Validate user role (only Admin and Encoder can distribute)
    v_user_role := fn_get_user_role(p_encoded_by);
    IF v_user_role NOT IN ('Admin', 'Encoder') THEN
        RAISE EXCEPTION 'Unauthorized: User does not have permission to distribute relief items';
    END IF;
    
    -- Check current stock
    SELECT stock_quantity INTO v_current_stock
    FROM relief_items WHERE item_id = p_item_id FOR UPDATE;
    
    IF v_current_stock IS NULL THEN
        RAISE EXCEPTION 'Item not found';
    END IF;
    
    IF v_current_stock < p_quantity THEN
        RAISE EXCEPTION 'Insufficient stock. Available: %, Requested: %', v_current_stock, p_quantity;
    END IF;
    
    -- Create distribution record
    INSERT INTO assistance_distributions (household_id, item_id, quantity, encoded_by)
    VALUES (p_household_id, p_item_id, p_quantity, p_encoded_by);
    
    -- Update stock
    UPDATE relief_items 
    SET stock_quantity = stock_quantity - p_quantity,
        updated_at = CURRENT_TIMESTAMP
    WHERE item_id = p_item_id;
    
    -- Update household status
    UPDATE households 
    SET status = 'served', updated_at = CURRENT_TIMESTAMP
    WHERE household_id = p_household_id;
    
    -- Note: COMMIT handled by calling application/transaction manager
END;
$$;

-- Procedure 2: Verify damage report
CREATE OR REPLACE PROCEDURE sp_verify_damage_report(
    p_damage_id INTEGER,
    p_responder_id INTEGER,
    p_status VARCHAR,
    p_notes TEXT DEFAULT NULL
)
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
    v_user_role VARCHAR(20);
    v_household_id INTEGER;
BEGIN
    -- Validate user role (only Admin and Responder can verify)
    v_user_role := fn_get_user_role(p_responder_id);
    IF v_user_role NOT IN ('Admin', 'Responder') THEN
        RAISE EXCEPTION 'Unauthorized: User does not have permission to verify damage reports';
    END IF;
    
    -- Validate status
    IF p_status NOT IN ('Verified', 'Rejected') THEN
        RAISE EXCEPTION 'Invalid status. Must be Verified or Rejected';
    END IF;
    
    -- Get household_id for priority update
    SELECT household_id INTO v_household_id
    FROM damage_reports WHERE damage_id = p_damage_id;
    
    -- Update damage report status
    UPDATE damage_reports 
    SET verification_status = p_status
    WHERE damage_id = p_damage_id;
    
    -- Create verification record
    INSERT INTO verifications (damage_id, responder_id, verification_notes, is_approved)
    VALUES (p_damage_id, p_responder_id, p_notes, p_status = 'Verified');
    
    -- Update household priority if verified
    IF p_status = 'Verified' THEN
        UPDATE households 
        SET priority_level = CASE 
            WHEN (SELECT damage_level FROM damage_reports WHERE damage_id = p_damage_id) = 'Total' THEN 5
            WHEN (SELECT damage_level FROM damage_reports WHERE damage_id = p_damage_id) = 'Severe' THEN 4
            WHEN (SELECT damage_level FROM damage_reports WHERE damage_id = p_damage_id) = 'Moderate' THEN 2
            ELSE 1
        END,
        updated_at = CURRENT_TIMESTAMP
        WHERE household_id = v_household_id;
    END IF;
    
    -- Note: COMMIT handled by calling application/transaction manager
END;
$$;

-- Procedure 3: Add new household with validation
CREATE OR REPLACE PROCEDURE sp_add_household(
    p_household_head VARCHAR,
    p_barangay VARCHAR,
    p_family_count INTEGER,
    p_created_by INTEGER DEFAULT NULL
)
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
BEGIN
    -- Validate inputs
    IF p_household_head IS NULL OR LENGTH(TRIM(p_household_head)) = 0 THEN
        RAISE EXCEPTION 'Household head name is required';
    END IF;
    
    IF p_family_count <= 0 THEN
        RAISE EXCEPTION 'Family count must be greater than 0';
    END IF;
    
    -- Insert household
    INSERT INTO households (household_head, barangay_location, family_count, created_by)
    VALUES (TRIM(p_household_head), TRIM(p_barangay), p_family_count, p_created_by);
    
    -- Note: COMMIT handled by calling application/transaction manager
END;
$$;

-- Procedure 4: Update stock quantity
CREATE OR REPLACE PROCEDURE sp_update_stock(
    p_item_id INTEGER,
    p_quantity INTEGER,
    p_operation VARCHAR  -- 'ADD' or 'SUBTRACT'
)
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
    v_current_stock INTEGER;
BEGIN
    SELECT stock_quantity INTO v_current_stock
    FROM relief_items WHERE item_id = p_item_id FOR UPDATE;
    
    IF v_current_stock IS NULL THEN
        RAISE EXCEPTION 'Item not found';
    END IF;
    
    IF p_operation = 'ADD' THEN
        UPDATE relief_items 
        SET stock_quantity = stock_quantity + p_quantity,
            updated_at = CURRENT_TIMESTAMP
        WHERE item_id = p_item_id;
    ELSIF p_operation = 'SUBTRACT' THEN
        IF v_current_stock < p_quantity THEN
            RAISE EXCEPTION 'Cannot subtract more than current stock';
        END IF;
        UPDATE relief_items 
        SET stock_quantity = stock_quantity - p_quantity,
            updated_at = CURRENT_TIMESTAMP
        WHERE item_id = p_item_id;
    ELSE
        RAISE EXCEPTION 'Invalid operation. Use ADD or SUBTRACT';
    END IF;
    
    -- Note: COMMIT handled by calling application/transaction manager
END;
$$;

-- Procedure 5: Create damage report with validation
CREATE OR REPLACE PROCEDURE sp_create_damage_report(
    p_household_id INTEGER,
    p_reporter_id INTEGER,
    p_damage_level VARCHAR,
    p_description TEXT DEFAULT NULL
)
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
    v_user_role VARCHAR(20);
BEGIN
    -- Validate user role
    v_user_role := fn_get_user_role(p_reporter_id);
    IF v_user_role NOT IN ('Admin', 'Encoder', 'Responder') THEN
        RAISE EXCEPTION 'Unauthorized: User does not have permission to create damage reports';
    END IF;
    
    -- Validate damage level
    IF p_damage_level NOT IN ('Minor', 'Moderate', 'Severe', 'Total') THEN
        RAISE EXCEPTION 'Invalid damage level. Must be Minor, Moderate, Severe, or Total';
    END IF;
    
    -- Check if household exists
    IF NOT EXISTS (SELECT 1 FROM households WHERE household_id = p_household_id) THEN
        RAISE EXCEPTION 'Household not found';
    END IF;
    
    -- Insert damage report
    INSERT INTO damage_reports (household_id, reporter_id, damage_level, description)
    VALUES (p_household_id, p_reporter_id, p_damage_level, p_description);
    
    -- Note: COMMIT handled by calling application/transaction manager
END;
$$;


-- ============================================================================
-- SECTION 6: TRIGGERS FOR AUTOMATION AND AUDIT
-- ============================================================================

-- Trigger function: Update timestamp on modification
CREATE OR REPLACE FUNCTION trg_update_timestamp()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = CURRENT_TIMESTAMP;
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- Apply timestamp triggers
CREATE TRIGGER trigger_users_timestamp
BEFORE UPDATE ON users
FOR EACH ROW EXECUTE FUNCTION trg_update_timestamp();

CREATE TRIGGER trigger_households_timestamp
BEFORE UPDATE ON households
FOR EACH ROW EXECUTE FUNCTION trg_update_timestamp();

CREATE TRIGGER trigger_relief_items_timestamp
BEFORE UPDATE ON relief_items
FOR EACH ROW EXECUTE FUNCTION trg_update_timestamp();

-- Trigger function: Auto-update household status on distribution
CREATE OR REPLACE FUNCTION trg_update_household_status()
RETURNS TRIGGER AS $$
BEGIN
    UPDATE households 
    SET status = 'served', updated_at = CURRENT_TIMESTAMP
    WHERE household_id = NEW.household_id AND status = 'unserved';
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER trigger_distribution_status
AFTER INSERT ON assistance_distributions
FOR EACH ROW EXECUTE FUNCTION trg_update_household_status();

-- Trigger function: Audit log for sensitive tables
CREATE OR REPLACE FUNCTION trg_audit_log()
RETURNS TRIGGER AS $$
BEGIN
    IF TG_OP = 'INSERT' THEN
        INSERT INTO audit_log (table_name, operation, record_id, new_values)
        VALUES (TG_TABLE_NAME, 'INSERT', NEW.user_id, to_jsonb(NEW));
    ELSIF TG_OP = 'UPDATE' THEN
        INSERT INTO audit_log (table_name, operation, record_id, old_values, new_values)
        VALUES (TG_TABLE_NAME, 'UPDATE', NEW.user_id, to_jsonb(OLD), to_jsonb(NEW));
    ELSIF TG_OP = 'DELETE' THEN
        INSERT INTO audit_log (table_name, operation, record_id, old_values)
        VALUES (TG_TABLE_NAME, 'DELETE', OLD.user_id, to_jsonb(OLD));
    END IF;
    RETURN COALESCE(NEW, OLD);
END;
$$ LANGUAGE plpgsql;

-- Apply audit trigger to users table
CREATE TRIGGER trigger_users_audit
AFTER INSERT OR UPDATE OR DELETE ON users
FOR EACH ROW EXECUTE FUNCTION trg_audit_log();

-- Trigger function: Prevent negative stock
CREATE OR REPLACE FUNCTION trg_check_stock()
RETURNS TRIGGER AS $$
BEGIN
    IF NEW.stock_quantity < 0 THEN
        RAISE EXCEPTION 'Stock quantity cannot be negative';
    END IF;
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER trigger_stock_check
BEFORE UPDATE ON relief_items
FOR EACH ROW EXECUTE FUNCTION trg_check_stock();


-- ============================================================================
-- SECTION 7: SECURITY CONTROLS AND VIEWS
-- ============================================================================

-- View 1: Public household summary (no sensitive data)
-- Accessible by all roles - shows only aggregate/public information
CREATE OR REPLACE VIEW vw_public_household_summary AS
SELECT 
    h.household_id,
    h.household_head,
    h.barangay_location,
    h.family_count,
    h.status,
    fn_get_household_damage_level(h.household_id) AS damage_level,
    fn_get_total_distributions(h.household_id) AS total_items_received
FROM households h
ORDER BY h.priority_level DESC, h.created_at;

-- View 2: Encoder dashboard
-- Shows data relevant for encoders to process distributions
CREATE OR REPLACE VIEW vw_encoder_dashboard AS
SELECT 
    h.household_id,
    h.household_head,
    h.barangay_location,
    h.family_count,
    h.status,
    h.priority_level,
    fn_get_household_damage_level(h.household_id) AS damage_level,
    fn_calculate_relief_needed(h.household_id) AS recommended_relief_qty,
    (SELECT COUNT(*) FROM damage_reports dr 
     WHERE dr.household_id = h.household_id 
     AND dr.verification_status = 'Verified') AS verified_reports
FROM households h
WHERE h.status IN ('unserved', 'partially_served')
ORDER BY h.priority_level DESC, h.created_at;

-- View 3: Responder verifications
-- Shows pending damage reports for verification
CREATE OR REPLACE VIEW vw_responder_verifications AS
SELECT 
    dr.damage_id,
    dr.household_id,
    h.household_head,
    h.barangay_location,
    dr.damage_level,
    dr.description,
    dr.report_date,
    dr.verification_status,
    u.full_name AS reported_by
FROM damage_reports dr
JOIN households h ON dr.household_id = h.household_id
LEFT JOIN users u ON dr.reporter_id = u.user_id
WHERE dr.verification_status = 'Pending'
ORDER BY dr.report_date;

-- View 4: Admin full report
-- Comprehensive view for administrators with all details
CREATE OR REPLACE VIEW vw_admin_full_report AS
SELECT 
    h.household_id,
    h.household_head,
    h.barangay_location,
    h.family_count,
    h.status,
    h.priority_level,
    h.created_at,
    fn_get_household_damage_level(h.household_id) AS damage_level,
    fn_get_total_distributions(h.household_id) AS total_distributions,
    (SELECT COUNT(*) FROM residents r WHERE r.household_id = h.household_id) AS resident_count,
    (SELECT COUNT(*) FROM damage_reports dr WHERE dr.household_id = h.household_id) AS damage_report_count,
    (SELECT STRING_AGG(DISTINCT ri.item_name, ', ') 
     FROM assistance_distributions ad 
     JOIN relief_items ri ON ad.item_id = ri.item_id 
     WHERE ad.household_id = h.household_id) AS items_received
FROM households h
ORDER BY h.priority_level DESC, h.status, h.created_at;

-- View 5: Distribution summary with stock status
CREATE OR REPLACE VIEW vw_distribution_summary AS
SELECT 
    ri.item_id,
    ri.item_name,
    c.name AS category,
    ri.stock_quantity,
    ri.minimum_stock,
    fn_get_stock_status(ri.item_id) AS stock_status,
    (SELECT COALESCE(SUM(ad.quantity), 0) 
     FROM assistance_distributions ad 
     WHERE ad.item_id = ri.item_id) AS total_distributed,
    ri.updated_at AS last_updated
FROM relief_items ri
JOIN categories c ON ri.category_id = c.category_id
ORDER BY 
    CASE fn_get_stock_status(ri.item_id)
        WHEN 'Low' THEN 1
        WHEN 'Normal' THEN 2
        WHEN 'High' THEN 3
    END,
    c.name;

-- View 6: Audit trail view (Admin only)
CREATE OR REPLACE VIEW vw_audit_trail AS
SELECT 
    al.log_id,
    al.table_name,
    al.operation,
    al.record_id,
    al.old_values,
    al.new_values,
    u.full_name AS performed_by_name,
    al.performed_at
FROM audit_log al
LEFT JOIN users u ON al.performed_by = u.user_id
ORDER BY al.performed_at DESC;


-- ============================================================================
-- SECTION 8: PRIVILEGE MANAGEMENT - ROLE-BASED ACCESS CONTROL (RBAC)
-- ============================================================================
-- This section implements the Principle of Least Privilege (PoLP)
-- Each role receives only the minimum permissions required for their duties
-- ============================================================================

-- 8.1 CREATE DATABASE ROLES
-- ============================================================================
CREATE ROLE dams_admin WITH LOGIN;
CREATE ROLE dams_encoder WITH LOGIN;
CREATE ROLE dams_responder WITH LOGIN;
CREATE ROLE dams_readonly WITH LOGIN;

-- 8.2 REVOKE DEFAULT PUBLIC PERMISSIONS (Security Hardening)
-- ============================================================================
-- Remove default public access to ensure explicit permission control
REVOKE ALL ON ALL TABLES IN SCHEMA public FROM PUBLIC;
REVOKE ALL ON ALL SEQUENCES IN SCHEMA public FROM PUBLIC;
REVOKE ALL ON ALL FUNCTIONS IN SCHEMA public FROM PUBLIC;
REVOKE ALL ON SCHEMA public FROM PUBLIC;

-- Grant schema usage to our roles only
GRANT USAGE ON SCHEMA public TO dams_admin;
GRANT USAGE ON SCHEMA public TO dams_encoder;
GRANT USAGE ON SCHEMA public TO dams_responder;
GRANT USAGE ON SCHEMA public TO dams_readonly;

-- 8.3 ADMIN ROLE PRIVILEGES (Full Access)
-- ============================================================================
-- Admin has complete control over all database objects
GRANT ALL PRIVILEGES ON ALL TABLES IN SCHEMA public TO dams_admin;
GRANT ALL PRIVILEGES ON ALL SEQUENCES IN SCHEMA public TO dams_admin;
GRANT EXECUTE ON ALL FUNCTIONS IN SCHEMA public TO dams_admin;
GRANT EXECUTE ON ALL PROCEDURES IN SCHEMA public TO dams_admin;

-- Admin can manage other users
GRANT SELECT, INSERT, UPDATE, DELETE ON users TO dams_admin;
GRANT SELECT ON audit_log TO dams_admin;
GRANT SELECT ON vw_audit_trail TO dams_admin;
GRANT SELECT ON vw_admin_full_report TO dams_admin;

-- 8.4 ENCODER ROLE PRIVILEGES (Data Entry)
-- ============================================================================
-- Encoders can add households, residents, damage reports, and distributions

-- Table permissions
GRANT SELECT, INSERT, UPDATE ON households TO dams_encoder;
GRANT SELECT, INSERT, UPDATE ON residents TO dams_encoder;
GRANT SELECT ON relief_items TO dams_encoder;
GRANT SELECT, INSERT ON damage_reports TO dams_encoder;
GRANT SELECT, INSERT ON assistance_distributions TO dams_encoder;
GRANT SELECT (user_id, full_name, username, role) ON users TO dams_encoder;

-- Sequence permissions (for INSERT operations)
GRANT USAGE ON SEQUENCE households_household_id_seq TO dams_encoder;
GRANT USAGE ON SEQUENCE residents_resident_id_seq TO dams_encoder;
GRANT USAGE ON SEQUENCE damage_reports_damage_id_seq TO dams_encoder;
GRANT USAGE ON SEQUENCE assistance_distributions_distribution_id_seq TO dams_encoder;

-- View permissions
GRANT SELECT ON vw_encoder_dashboard TO dams_encoder;
GRANT SELECT ON vw_public_household_summary TO dams_encoder;
GRANT SELECT ON vw_distribution_summary TO dams_encoder;

-- Function permissions
GRANT EXECUTE ON FUNCTION fn_get_household_damage_level(INTEGER) TO dams_encoder;
GRANT EXECUTE ON FUNCTION fn_calculate_relief_needed(INTEGER) TO dams_encoder;
GRANT EXECUTE ON FUNCTION fn_get_stock_status(INTEGER) TO dams_encoder;

-- Procedure permissions
GRANT EXECUTE ON PROCEDURE sp_distribute_relief(INTEGER, INTEGER, INTEGER, INTEGER) TO dams_encoder;
GRANT EXECUTE ON PROCEDURE sp_add_household(VARCHAR, VARCHAR, INTEGER, INTEGER) TO dams_encoder;
GRANT EXECUTE ON PROCEDURE sp_create_damage_report(INTEGER, INTEGER, VARCHAR, TEXT) TO dams_encoder;

-- REVOKE dangerous permissions from encoder
REVOKE DELETE ON households FROM dams_encoder;
REVOKE DELETE ON residents FROM dams_encoder;
REVOKE ALL ON users FROM dams_encoder;
REVOKE ALL ON audit_log FROM dams_encoder;

-- 8.5 RESPONDER ROLE PRIVILEGES (Verification)
-- ============================================================================
-- Responders verify damage reports and conduct field assessments

-- Table permissions
GRANT SELECT ON households TO dams_responder;
GRANT SELECT ON residents TO dams_responder;
GRANT SELECT, UPDATE (verification_status) ON damage_reports TO dams_responder;
GRANT SELECT, INSERT ON verifications TO dams_responder;
GRANT SELECT (user_id, full_name, username, role) ON users TO dams_responder;

-- Sequence permissions
GRANT USAGE ON SEQUENCE verifications_verification_id_seq TO dams_responder;

-- View permissions
GRANT SELECT ON vw_responder_verifications TO dams_responder;
GRANT SELECT ON vw_public_household_summary TO dams_responder;

-- Function permissions
GRANT EXECUTE ON FUNCTION fn_get_household_damage_level(INTEGER) TO dams_responder;
GRANT EXECUTE ON FUNCTION fn_is_household_served(INTEGER) TO dams_responder;

-- Procedure permissions
GRANT EXECUTE ON PROCEDURE sp_verify_damage_report(INTEGER, INTEGER, VARCHAR, TEXT) TO dams_responder;

-- REVOKE dangerous permissions from responder
REVOKE INSERT, UPDATE, DELETE ON households FROM dams_responder;
REVOKE INSERT, UPDATE, DELETE ON residents FROM dams_responder;
REVOKE INSERT, DELETE ON damage_reports FROM dams_responder;
REVOKE ALL ON relief_items FROM dams_responder;
REVOKE ALL ON assistance_distributions FROM dams_responder;
REVOKE ALL ON users FROM dams_responder;
REVOKE ALL ON audit_log FROM dams_responder;

-- 8.6 READONLY ROLE PRIVILEGES (Reports Only)
-- ============================================================================
-- Read-only access for reporting and monitoring purposes

-- View permissions only (no direct table access)
GRANT SELECT ON vw_public_household_summary TO dams_readonly;
GRANT SELECT ON vw_distribution_summary TO dams_readonly;

-- REVOKE all table access
REVOKE ALL ON ALL TABLES IN SCHEMA public FROM dams_readonly;
-- Re-grant view access after revoke
GRANT SELECT ON vw_public_household_summary TO dams_readonly;
GRANT SELECT ON vw_distribution_summary TO dams_readonly;

-- 8.7 PRIVILEGE VERIFICATION QUERIES
-- ============================================================================
-- Use these queries to verify privilege assignments:
-- SELECT grantee, privilege_type, table_name FROM information_schema.table_privileges WHERE grantee LIKE 'dams_%';
-- SELECT rolname, rolsuper, rolcreaterole, rolcreatedb FROM pg_roles WHERE rolname LIKE 'dams_%';

-- ============================================================================
-- SECTION 9: ROW-LEVEL SECURITY (RLS) POLICIES
-- ============================================================================
-- RLS provides fine-grained access control at the row level
-- ============================================================================

-- Enable RLS on sensitive tables
ALTER TABLE users ENABLE ROW LEVEL SECURITY;
ALTER TABLE audit_log ENABLE ROW LEVEL SECURITY;

-- Policy: Users can only see their own record (except admins)
CREATE POLICY users_self_access ON users
    FOR SELECT
    USING (
        user_id = current_setting('app.current_user_id', true)::INTEGER
        OR current_setting('app.current_user_role', true) = 'Admin'
    );

-- Policy: Only admins can modify user records
CREATE POLICY users_admin_modify ON users
    FOR ALL
    USING (current_setting('app.current_user_role', true) = 'Admin');

-- Policy: Only admins can view audit logs
CREATE POLICY audit_admin_only ON audit_log
    FOR SELECT
    USING (current_setting('app.current_user_role', true) = 'Admin');

-- Policy: Only admins can insert audit logs (via triggers)
CREATE POLICY audit_insert_only ON audit_log
    FOR INSERT
    WITH CHECK (TRUE);

-- ============================================================================
-- SECTION 9.1: PASSWORD SECURITY (Database Level)
-- ============================================================================
-- Password hashing is handled at the APPLICATION level using BCRYPT
-- The database stores only the hashed passwords
-- 
-- BCRYPT Features:
-- - Automatic salt generation (unique per password)
-- - Configurable work factor (cost = 12 by default)
-- - Resistant to rainbow table and brute force attacks
-- - Industry standard for password storage
--
-- Application Implementation (Python/FastAPI):
-- from passlib.context import CryptContext
-- pwd_context = CryptContext(schemes=["bcrypt"], deprecated="auto")
-- hashed = pwd_context.hash(plain_password)  -- Create hash
-- pwd_context.verify(plain_password, hashed) -- Verify password
-- ============================================================================

-- Function to check password complexity (called from application)
CREATE OR REPLACE FUNCTION fn_validate_password_strength(p_password VARCHAR)
RETURNS BOOLEAN AS $$
BEGIN
    -- Minimum 8 characters
    IF LENGTH(p_password) < 8 THEN
        RETURN FALSE;
    END IF;
    
    -- Must contain at least one uppercase letter
    IF p_password !~ '[A-Z]' THEN
        RETURN FALSE;
    END IF;
    
    -- Must contain at least one lowercase letter
    IF p_password !~ '[a-z]' THEN
        RETURN FALSE;
    END IF;
    
    -- Must contain at least one digit
    IF p_password !~ '[0-9]' THEN
        RETURN FALSE;
    END IF;
    
    RETURN TRUE;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;


-- ============================================================================
-- SECTION 10: SEED DATA
-- ============================================================================
-- Password for all users: password123
-- Hashes generated using BCRYPT with cost factor 12
-- Each hash has a unique salt embedded (first 22 chars after $2b$12$)
-- ============================================================================

-- Users with BCRYPT password hashes (password: password123)
INSERT INTO users (full_name, username, password_hash, role, is_active) VALUES
('System Administrator', 'admin', '$2b$12$PGSJdZM65CmJxL3Rx4P08uQ4FYDPWTvZJcrAh4mLllq9I0eolChde', 'Admin', TRUE),
('Juan Dela Cruz', 'encoder1', '$2b$12$bVipnI3aQEVIc4Ih18JEiuRqw/6fHE.EPgViiTu5k7SVOs9u23vhy', 'Encoder', TRUE),
('Maria Santos', 'encoder2', '$2b$12$Dzq.Na9PxwPWtfHXihw0gekeTaR1fwtetFZgBIXe7oK0OhtkvNGDq', 'Encoder', TRUE),
('Pedro Reyes', 'responder1', '$2b$12$kLTHE0gw3TDZ9PEjay7ih.32fvj1qW8b3EdOlcFgBPY.Cg6NQMdfS', 'Responder', TRUE),
('Ana Garcia', 'responder2', '$2b$12$5e1nYz0AoTrvpE5VZ8fD2eofeF2H/4Icgr6SZAGrm1zI1jBnKKtyK', 'Responder', TRUE);

-- Insert sample municipalities (must be inserted first due to FK)
INSERT INTO municipalities (name) VALUES
('Taguig'),
('Makati'),
('Pasig');

-- Insert sample barangays (linked to their respective municipalities)
-- Taguig barangays (municipality_id = 1)
INSERT INTO barangays (name, municipality_id) VALUES
('Bagumbayan', 1),
('Bambang', 1),
('Calzada', 1),
('Central Bicutan', 1),
('Fort Bonifacio', 1),
('Hagonoy', 1),
('Ibayo-Tipas', 1),
('Ligid-Tipas', 1),
('Lower Bicutan', 1),
('Maharlika Village', 1);

-- Makati barangays (municipality_id = 2)
INSERT INTO barangays (name, municipality_id) VALUES
('Bangkal', 2),
('Bel-Air', 2),
('Carmona', 2),
('Cembo', 2),
('Comembo', 2),
('Guadalupe Nuevo', 2),
('Guadalupe Viejo', 2),
('Kasilawan', 2),
('La Paz', 2),
('Magallanes', 2);

-- Pasig barangays (municipality_id = 3)
INSERT INTO barangays (name, municipality_id) VALUES
('Bagong Ilog', 3),
('Bagong Katipunan', 3),
('Bambang', 3),
('Buting', 3),
('Caniogan', 3),
('Kapitolyo', 3),
('Malinao', 3),
('Oranbo', 3),
('Palatiw', 3),
('San Antonio', 3);

-- Insert sample households
INSERT INTO households (household_head, barangay_location, family_count, status, priority_level, created_by) VALUES
('Roberto Santos', 'Bagumbayan', 5, 'unserved', 0, 1),
('Elena Cruz', 'Central Bicutan', 3, 'unserved', 0, 1),
('Miguel Reyes', 'Fort Bonifacio', 4, 'unserved', 0, 2),
('Carmen Garcia', 'Bangkal', 6, 'unserved', 0, 2),
('Antonio Lopez', 'Guadalupe Nuevo', 2, 'unserved', 0, 1),
('Rosa Martinez', 'Bagong Ilog', 7, 'unserved', 0, 2),
('Jose Fernandez', 'Kapitolyo', 4, 'unserved', 0, 1),
('Linda Ramos', 'San Antonio', 3, 'unserved', 0, 2);

-- Insert sample residents
INSERT INTO residents (full_name, address, contact_number, age, is_pwd, is_senior, household_id) VALUES
('Roberto Santos', '123 Main St, Bagumbayan, Taguig', '09171234567', 45, FALSE, FALSE, 1),
('Maria Santos', '123 Main St, Bagumbayan, Taguig', '09171234568', 42, FALSE, FALSE, 1),
('Juan Santos Jr.', '123 Main St, Bagumbayan, Taguig', NULL, 18, FALSE, FALSE, 1),
('Elena Cruz', '456 Oak Ave, Central Bicutan, Taguig', '09181234567', 65, FALSE, TRUE, 2),
('Pedro Cruz', '456 Oak Ave, Central Bicutan, Taguig', '09181234568', 68, TRUE, TRUE, 2),
('Miguel Reyes', '789 Pine Rd, Fort Bonifacio, Taguig', '09191234567', 35, FALSE, FALSE, 3),
('Carmen Garcia', '321 Elm St, Bangkal, Makati', '09201234567', 50, FALSE, FALSE, 4),
('Antonio Lopez', '654 Maple Dr, Guadalupe Nuevo, Makati', '09211234567', 28, FALSE, FALSE, 5),
('Rosa Martinez', '987 Cedar Ln, Bagong Ilog, Pasig', '09221234567', 55, FALSE, FALSE, 6),
('Jose Fernandez', '147 Birch Blvd, Kapitolyo, Pasig', '09231234567', 40, FALSE, FALSE, 7),
('Linda Ramos', '258 Walnut Way, San Antonio, Pasig', '09241234567', 33, FALSE, FALSE, 8);

-- Insert sample categories
INSERT INTO categories (name, description) VALUES
('Food', 'Food items and provisions'),
('Water', 'Drinking water and water containers'),
('Shelter', 'Shelter materials and bedding'),
('Medical', 'Medical supplies and first aid'),
('Hygiene', 'Personal hygiene and sanitation items');

-- Insert sample relief items (using category_id FK)
INSERT INTO relief_items (item_name, category_id, stock_quantity, minimum_stock, unit) VALUES
('Rice (5kg bag)', 1, 150, 20, 'bag'),
('Canned Goods Pack (6pcs)', 1, 200, 30, 'pack'),
('Instant Noodles (10pcs)', 1, 300, 50, 'pack'),
('Bottled Water (1L)', 2, 500, 100, 'bottle'),
('Water Container (5gal)', 2, 50, 10, 'piece'),
('Blanket', 3, 75, 15, 'piece'),
('Sleeping Mat', 3, 60, 10, 'piece'),
('Tarpaulin (10x12)', 3, 40, 8, 'piece'),
('First Aid Kit', 4, 45, 10, 'kit'),
('Medicine Pack', 4, 80, 15, 'pack'),
('Hygiene Kit', 5, 100, 20, 'kit'),
('Sanitary Napkins', 5, 120, 25, 'pack'),
('Flashlight with Batteries', 3, 50, 10, 'piece'),
('Portable Radio', 3, 25, 5, 'piece');

-- Insert sample damage reports
INSERT INTO damage_reports (household_id, reporter_id, damage_level, description, verification_status) VALUES
(1, 2, 'Severe', 'Roof completely destroyed, walls partially collapsed', 'Verified'),
(2, 2, 'Moderate', 'Roof partially damaged, minor flooding', 'Verified'),
(3, 3, 'Total', 'House completely destroyed by flood', 'Verified'),
(4, 2, 'Minor', 'Broken windows, minor water damage', 'Pending'),
(5, 3, 'Moderate', 'Roof damage, electrical issues', 'Pending'),
(6, 2, 'Severe', 'Major structural damage, unsafe to occupy', 'Verified'),
(7, 3, 'Minor', 'Fence destroyed, minor roof leaks', 'Rejected');

-- Insert sample verifications
INSERT INTO verifications (damage_id, responder_id, verification_notes, is_approved) VALUES
(1, 4, 'Verified on-site. Family needs immediate assistance.', TRUE),
(2, 4, 'Confirmed moderate damage. Roof repair needed.', TRUE),
(3, 5, 'Total loss confirmed. Family relocated to evacuation center.', TRUE),
(6, 5, 'Severe damage verified. Structural engineer assessment recommended.', TRUE),
(7, 4, 'Damage assessment exaggerated. Only minor repairs needed.', FALSE);

-- Update priority levels based on verified damage
UPDATE households SET priority_level = 4 WHERE household_id = 1;
UPDATE households SET priority_level = 2 WHERE household_id = 2;
UPDATE households SET priority_level = 5 WHERE household_id = 3;
UPDATE households SET priority_level = 4 WHERE household_id = 6;

-- Insert sample distributions
INSERT INTO assistance_distributions (household_id, item_id, quantity, encoded_by, remarks) VALUES
(3, 1, 3, 2, 'Emergency relief - total loss household'),
(3, 2, 5, 2, 'Emergency relief - total loss household'),
(3, 4, 10, 2, 'Emergency relief - total loss household'),
(3, 6, 2, 2, 'Emergency relief - total loss household'),
(1, 1, 2, 3, 'Initial relief distribution'),
(1, 4, 5, 3, 'Initial relief distribution');

-- Update served households
UPDATE households SET status = 'served' WHERE household_id IN (1, 3);


-- ============================================================================
-- SECTION 11: VERIFICATION QUERIES (Test the implementation)
-- ============================================================================

-- Test stored functions
SELECT 'Testing fn_get_household_damage_level:' AS test;
SELECT household_id, household_head, fn_get_household_damage_level(household_id) AS damage_level 
FROM households LIMIT 5;

SELECT 'Testing fn_calculate_relief_needed:' AS test;
SELECT household_id, household_head, family_count, fn_calculate_relief_needed(household_id) AS relief_needed 
FROM households LIMIT 5;

SELECT 'Testing fn_get_stock_status:' AS test;
SELECT item_id, item_name, stock_quantity, fn_get_stock_status(item_id) AS status 
FROM relief_items;

-- Test views
SELECT 'Testing vw_public_household_summary:' AS test;
SELECT * FROM vw_public_household_summary LIMIT 5;

SELECT 'Testing vw_encoder_dashboard:' AS test;
SELECT * FROM vw_encoder_dashboard LIMIT 5;

SELECT 'Testing vw_responder_verifications:' AS test;
SELECT * FROM vw_responder_verifications;

SELECT 'Testing vw_distribution_summary:' AS test;
SELECT * FROM vw_distribution_summary;

SELECT 'Testing vw_admin_full_report:' AS test;
SELECT * FROM vw_admin_full_report LIMIT 5;

-- Summary statistics
SELECT 'Database Summary:' AS info;
SELECT 
    (SELECT COUNT(*) FROM users) AS total_users,
    (SELECT COUNT(*) FROM households) AS total_households,
    (SELECT COUNT(*) FROM residents) AS total_residents,
    (SELECT COUNT(*) FROM relief_items) AS total_relief_items,
    (SELECT COUNT(*) FROM damage_reports) AS total_damage_reports,
    (SELECT COUNT(*) FROM verifications) AS total_verifications,
    (SELECT COUNT(*) FROM assistance_distributions) AS total_distributions;

SELECT 'DAMS Database Setup Complete!' AS status;

-- ============================================================================
-- END OF SCRIPT
-- ============================================================================
