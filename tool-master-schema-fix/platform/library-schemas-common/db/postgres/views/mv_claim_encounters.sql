-- mv_claim_encounters
-- Preserves the encounter-oriented read shape required for reporting and query access.

CREATE MATERIALIZED VIEW mv_claim_encounters AS
SELECT 
    c.id AS claim_id,
    c.status,
    c.billed_amount,
    c.allowed_amount,
    c.paid_amount,
    c.denied_amount,
    c.potential_amount,
    c.summary AS claim_summary,
    c.contract_id,
    c.contract_name,
    e.id AS encounter_id,
    e.checkin,
    e.checkout,
    p.id AS patient_id,
    p.firstname AS patient_firstname,
    p.lastname AS patient_lastname,
    p.birthdate AS patient_birthdate,
    pr.id AS provider_id,
    pr.npi AS provider_npi,
    pr.firstname AS provider_firstname,
    pr.lastname AS provider_lastname,
    pay.id AS payer_id,
    pay.name AS payer_name,
    COALESCE(
        (
            SELECT jsonb_agg(
                jsonb_build_object(
                    'id', cm.external_id,
                    'name', cm.name
                )
                ORDER BY cm.name, cm.external_id
            )
            FROM claim_modifier cmod
            JOIN contract_modifier cm ON cm.id = cmod.modifier_id
            WHERE cmod.claim_id = c.id
        ),
        '[]'::jsonb
    ) AS modifiers,
    COALESCE(
        (
            SELECT jsonb_agg(
                jsonb_build_object(
                    'id', cp.external_id,
                    'name', cp.name
                )
                ORDER BY cp.name, cp.external_id
            )
            FROM claim_provision cprov
            JOIN contract_provision cp ON cp.id = cprov.provision_id
            WHERE cprov.claim_id = c.id
        ),
        '[]'::jsonb
    ) AS provisions
FROM claim c
LEFT JOIN encounter e ON c.encounter_id = e.id
LEFT JOIN patient p ON c.patient_id = p.id
LEFT JOIN provider pr ON c.provider_id = pr.id
LEFT JOIN payer pay ON c.payer_id = pay.id;

CREATE UNIQUE INDEX idx_mv_claim_encounters_claim_id ON mv_claim_encounters(claim_id);
