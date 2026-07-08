-- Seed data for Mini Inventory and Order Management System
-- Passwords below are bcrypt hashes for the plaintext shown in comments.
-- Run `node utils/generateHashes.js` if you want to regenerate them.

USE inventory_system;

-- Admin password: Admin@123
-- Staff password: Staff@123
INSERT INTO users (name, email, password_hash, role) VALUES
('Arunvel R', 'admin@inventory.com', '$2b$10$PeeWnRA8sx3kNmnUByLcHeP9AnEo.o/SaiHJcvAvCzizDQNdv.JbC', 'admin'),
('Staff User', 'staff@inventory.com', '$2b$10$/VLV3XKeouqO3IQmGFuc1uBYg2rUfEWenUD68NDIRIKGO.SZn9eC.', 'staff');

INSERT INTO products (name, sku, category, price, stock_quantity, low_stock_limit, status) VALUES
('Wireless Mouse', 'ELEC-MOU-001', 'Electronics', 599.00, 50, 10, 'active'),
('Mechanical Keyboard', 'ELEC-KEY-002', 'Electronics', 2499.00, 25, 5, 'active'),
('USB-C Cable 1m', 'ELEC-CAB-003', 'Electronics', 199.00, 100, 20, 'active'),
('27" LED Monitor', 'ELEC-MON-004', 'Electronics', 12999.00, 8, 5, 'active'),
('Office Chair', 'FURN-CHR-005', 'Furniture', 5499.00, 3, 5, 'active'),
('Standing Desk', 'FURN-DSK-006', 'Furniture', 15999.00, 6, 3, 'active'),
('A4 Notebook Pack', 'STAT-NOT-007', 'Stationery', 149.00, 200, 30, 'active'),
('Ballpoint Pen Box', 'STAT-PEN-008', 'Stationery', 99.00, 150, 25, 'active'),
('Desk Lamp', 'FURN-LMP-009', 'Furniture', 899.00, 4, 5, 'active'),
('Bluetooth Speaker', 'ELEC-SPK-010', 'Electronics', 1799.00, 15, 5, 'active');

-- Sample audit entries for seed products
INSERT INTO audit_logs (action_type, entity_type, entity_id, description, performed_by, performed_by_name)
SELECT 'PRODUCT_CREATE', 'product', id, CONCAT('Product "', name, '" created via seed data'), 1, 'Arunvel R'
FROM products;
