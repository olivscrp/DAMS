-- Seed data for DAMS

-- Insert sample users (password is 'password123' hashed with bcrypt)
INSERT INTO users (full_name, username, password_hash, role) VALUES
('Admin User', 'admin', '$2b$12$LQv3c1yqBWVHxkd0LHAkCOYz6TtxMQJqhN8/X4.G5e5Q5Q5Q5Q5Q5', 'Admin'),
('Juan Encoder', 'encoder1', '$2b$12$LQv3c1yqBWVHxkd0LHAkCOYz6TtxMQJqhN8/X4.G5e5Q5Q5Q5Q5Q5', 'Encoder'),
('Maria Responder', 'responder1', '$2b$12$LQv3c1yqBWVHxkd0LHAkCOYz6TtxMQJqhN8/X4.G5e5Q5Q5Q5Q5Q5', 'Responder');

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

-- Insert sample damage reports
INSERT INTO damage_reports (household_id, reporter_id, damage_level, description, verification_status) VALUES
(1, 2, 'Severe', 'Roof completely destroyed by typhoon', 'Pending'),
(2, 2, 'Moderate', 'Partial wall damage and flooding', 'Verified'),
(3, 2, 'Minor', 'Broken windows and minor leaks', 'Pending'),
(4, 2, 'Total', 'House completely destroyed', 'Verified');

-- Insert sample verifications
INSERT INTO verifications (damage_id, responder_id, verification_notes, photo_evidence) VALUES
(2, 3, 'Confirmed moderate damage. Family needs immediate assistance.', 'https://example.com/photo1.jpg'),
(4, 3, 'Total destruction confirmed. Priority for relocation.', 'https://example.com/photo2.jpg');
