INSERT INTO carc (id, code, description) VALUES 
('00000000-0000-0000-0000-000000000001', '1', 'Deductible Amount'),
('00000000-0000-0000-0000-000000000002', '2', 'Coinsurance Amount'),
('00000000-0000-0000-0000-000000000003', '3', 'Co-payment Amount'),
('00000000-0000-0000-0000-000000000004', '4', 'The procedure code is inconsistent with the modifier used or a required modifier is missing.')
ON CONFLICT (code) DO NOTHING;
