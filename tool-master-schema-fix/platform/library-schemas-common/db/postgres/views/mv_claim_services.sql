-- mv_claim_services
-- Preserves the service-line-oriented read shape required for reporting and workflow access.

CREATE MATERIALIZED VIEW mv_claim_services AS
SELECT 
    cs.id AS claim_service_id,
    cs.claim_id,
    cs.procedure_code,
    cs.procedure_type,
    cs.service_from,
    cs.service_to,
    cs.billed_amount,
    cs.allowed_amount,
    cs.paid_amount,
    cs.denied_amount,
    cs.potential_amount,
    c.status AS claim_status,
    c.contract_id,
    c.contract_name,
    p.id AS patient_id,
    p.firstname AS patient_firstname,
    p.lastname AS patient_lastname,
    pr.id AS provider_id,
    pr.npi AS provider_npi,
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
            FROM claim_service_modifier csm
            JOIN contract_modifier cm ON cm.id = csm.modifier_id
            WHERE csm.claim_service_id = cs.id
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
            FROM claim_service_provision csp
            JOIN contract_provision cp ON cp.id = csp.provision_id
            WHERE csp.claim_service_id = cs.id
        ),
        '[]'::jsonb
    ) AS provisions
FROM claim_service cs
JOIN claim c ON cs.claim_id = c.id
LEFT JOIN patient p ON c.patient_id = p.id
LEFT JOIN provider pr ON c.provider_id = pr.id
LEFT JOIN payer pay ON c.payer_id = pay.id;

CREATE UNIQUE INDEX idx_mv_claim_services_claim_service_id ON mv_claim_services(claim_service_id);
