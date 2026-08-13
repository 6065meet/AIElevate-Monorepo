INSERT INTO rarc (id, code, description) VALUES 
('00000000-0000-0000-0000-000000000001', 'N1', 'Alert: You may appeal this decision.'),
('00000000-0000-0000-0000-000000000002', 'N2', 'Alert: This payment is adjusted based on the diagnosis.'),
('00000000-0000-0000-0000-000000000003', 'M1', 'X-ray not taken within the past 12 months or near enough to the time of treatment.')
ON CONFLICT (code) DO NOTHING;
