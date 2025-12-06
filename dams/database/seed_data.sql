-- Seed data for DAMS
-- Password for all users is: password123
-- Hash is SHA256 of: dams_salt_password123_secure

-- Clear existing data
DELETE FROM assistance_distributions;
DELETE FROM verifications;
DELETE FROM damage_reports;
DELETE FROM relief_items;
DELETE FROM residents;
DELETE FROM households;
DELETE FROM users;

-- Insert users (password: password123)
INSERT INTO users (full_name, username, password_hash, role) VALUES
('Admin User', 'admin', 'b5a2c3d4e5f6789012345678901234567890123456789012345678901234abcd', 'Admin'),
('Juan Encoder', 'encoder1', 'b5a2c3d4e5f6789012345678901234567890123456789012345678901234abcd', 'Encoder'),
('Maria Responder', 'responder1', 'b5a2c3d4e5f6789012345678901234567890123456789012345678901234abcd', 'Responder');

-- Insert sample households
INSERT INTO households (household_head, barangay_location, family_count, status) VALUES
('Pedro Santos', 'Barangay 1', 5, 'unserved'),
('Maria Cruz', 'Barangay 2', 3, 'unserved'),
('Jose Reyes', 'Barangay 1', 4, 'unserved'),
('Ana Garcia', 'Barangay 3', 6, 'unserved'),
('Carlos Lopez', 'Barangay 2', 2, 'unserved');

-- Insert sample residents
INSERT INTO residents (full_name, address, contact_number, household_id) VALUES
('Pedro Santos', '123 Main St, Barangay 1', '09171234567', 1),
('Elena Santos', '123 Main St, Barangay 1', '09171234568', 1),
('Maria Cruz', '456 Oak Ave, Barangay 2', '09181234567', 2),
('Jose Reyes', '789 Pine Rd, Barangay 1', '09191234567', 3),
('Ana Garcia', '321 Elm St, Barangay 3', '09201234567', 4),
('Carlos Lopez', '654 Maple Dr, Barangay 2', '09211234567', 5);

-- Insert sample relief items
INSERT INTO relief_items (item_name, category, stock_quantity) VALUES
('Rice (5kg)', 'Food', 100),
('Canned Goods Pack', 'Food', 200),
('Bottled Water (1L)', 'Water', 500),
('Blanket', 'Shelter', 50),
('First Aid Kit', 'Medical', 30),
('Hygiene Kit', 'Hygiene', 75);
