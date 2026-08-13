"""Gateway nodes for master schema data retrieval."""

import json
from typing import Any

from library_ai_data_client.data_service_client import DataServiceClient
from library_ai_logging.logging_config import setup_logging

from app.observability import described_component as component

logger = setup_logging()


@component
class EncounterRetrieverNode:
    """Node to retrieve encounter and person_id from claims database via SQL."""

    def __init__(self, data_client: DataServiceClient | None = None) -> None:
        """Initialize the encounter retriever node."""
        self.data_client = data_client or DataServiceClient()

    @component.output_types(person_id=str, enc_id=str)
    def run(self, claim_id: str, connection_id: str, org_id: str) -> dict[str, Any]:
        """Sync wrapper for run_async."""
        raise NotImplementedError(
            f"{self.__class__.__name__} only supports async execution. "
            "Use run_async() or add this component to an AsyncPipeline."
        )

    @component.output_types(person_id=str, enc_id=str)
    async def run_async(
        self, claim_id: str, connection_id: str, org_id: str
    ) -> dict[str, Any]:
        """Retrieve encounter and person_id from claims database via SQL.

        Args:
            claim_id: The claim identifier to query
            connection_id: Database connection identifier
            org_id: Organization identifier for multi-tenant isolation

        Returns:
            Dictionary containing:
                - person_id: The person identifier from the claim
                - enc_id: The encounter identifier from the claim

        """
        logger.info(
            f"Retrieving encounter data for claim_id={claim_id}, org_id={org_id}"
        )
        try:
            sql = (
                f"SELECT person_id, enc_id FROM dbo.claims "
                f"WHERE claim_id = '{claim_id}'"
            )

            result = await self.data_client.execute_sql(
                connection_id=connection_id,
                sql=sql,
            )

            rows = result.get("rows", [])
            if not rows:
                raise ValueError(
                    f"No encounter found for claim_id={claim_id}, org_id={org_id}"
                )

            data = rows[0]

            logger.info(
                f"Retrieved encounter: person_id={data.get('person_id')}, "
                f"enc_id={data.get('enc_id')}"
            )

            return {
                "person_id": str(data.get("person_id", "")),
                "enc_id": str(data.get("enc_id", "")),
            }

        except Exception as e:
            logger.error(
                f"Failed to retrieve encounter data for claim_id={claim_id}: {e}"
            )
            raise RuntimeError(
                f"Encounter retrieval failed for claim_id={claim_id}"
            ) from e


@component
class TransDetailRetrieverNode:
    """Node to retrieve transaction detail records via SQL."""

    def __init__(self, data_client: DataServiceClient | None = None) -> None:
        """Initialize the transaction detail retriever node."""
        self.data_client = data_client or DataServiceClient()

    @component.output_types(trans_detail=list[dict])
    def run(self, trans_id: str, connection_id: str) -> dict[str, Any]:
        """Sync wrapper for run_async."""
        raise NotImplementedError(
            f"{self.__class__.__name__} only supports async execution. "
            "Use run_async() or add this component to an AsyncPipeline."
        )

    @component.output_types(trans_detail=list[dict])
    async def run_async(self, trans_id: str, connection_id: str) -> dict[str, Any]:
        """Retrieve transaction detail records from database.

        Args:
            trans_id: Transaction identifier
            connection_id: Database connection identifier

        Returns:
            Dictionary containing trans_detail as list of records

        """
        logger.info(f"Retrieving transaction details for trans_id={trans_id}")
        try:
            sql = f"SELECT * FROM dbo.trans_detail WHERE trans_id = '{trans_id}'"

            result = await self.data_client.execute_sql(
                connection_id=connection_id,
                sql=sql,
            )

            rows = result.get("rows", [])
            logger.info(f"Retrieved {len(rows)} transaction detail records")

            return {"trans_detail": rows}

        except Exception as e:
            logger.error(f"Failed to retrieve transaction details: {e}")
            raise RuntimeError(
                f"Transaction detail retrieval failed for trans_id={trans_id}"
            ) from e


@component
class AdjustmentsRetrieverNode:
    """Node to retrieve claim adjustments and join with reason codes via SQL."""

    def __init__(self, data_client: DataServiceClient | None = None) -> None:
        """Initialize the adjustments retriever node."""
        self.data_client = data_client or DataServiceClient()

    @component.output_types(adjustments=list[dict])
    def run(self, trans_id: str, connection_id: str) -> dict[str, Any]:
        """Sync wrapper for run_async."""
        raise NotImplementedError(
            f"{self.__class__.__name__} only supports async execution. "
            "Use run_async() or add this component to an AsyncPipeline."
        )

    @component.output_types(adjustments=list[dict])
    async def run_async(self, trans_id: str, connection_id: str) -> dict[str, Any]:
        """Retrieve claim adjustments and join with reason code descriptions.

        Args:
            trans_id: Transaction identifier
            connection_id: Database connection identifier

        Returns:
            Dictionary containing adjustments as list of records with descriptions

        """
        logger.info(f"Retrieving adjustments for trans_id={trans_id}")
        try:
            sql = f"""
                SELECT
                    cta.*,
                    rcm.description
                FROM dbo.claim_trans_adjustments cta
                LEFT JOIN (
                    SELECT
                        reazon_code,
                        library_id,
                        description,
                        ROW_NUMBER() OVER (
                            PARTITION BY reazon_code, library_id
                            ORDER BY modify_timestamp DESC
                        ) AS rn
                    FROM dbo.reason_code_mstr
                ) rcm ON rcm.reazon_code = cta.group_code
                         + CAST(cta.reason_code AS varchar(10))
                      AND rcm.library_id = '2AAEE60D-DA9F-4A24-8572-7BCEC26D9500'
                      AND rcm.rn = 1
                WHERE cta.trans_id = '{trans_id}'
            """

            result = await self.data_client.execute_sql(
                connection_id=connection_id,
                sql=sql,
            )

            rows = result.get("rows", [])
            logger.info(f"Retrieved {len(rows)} adjustment records with descriptions")

            return {"adjustments": rows}

        except Exception as e:
            logger.error(f"Failed to retrieve adjustments: {e}")
            raise RuntimeError(
                f"Adjustments retrieval failed for trans_id={trans_id}"
            ) from e


@component
class Loop2300And2000ARetrieverNode:
    """Node to retrieve claim-level data (diagnosis, providers, facilities) via SQL.

    Executes a complex SQL query with LEFT JOINs and subquery aggregations:
    - claims table (40+ fields including diagnosis codes, providers, facility info)
    - patient_encounter for enc_nbr
    - claim_detail aggregation for total_line_charges and extra_narrative_data
    """

    def __init__(self, data_client: DataServiceClient | None = None) -> None:
        """Initialize the loop 2300/2000A retriever node."""
        self.data_client = data_client or DataServiceClient()

    @component.output_types(loop_2300_2000a=list[dict])
    def run(self, claim_id: str, connection_id: str) -> dict[str, Any]:
        """Sync wrapper for run_async."""
        raise NotImplementedError(
            f"{self.__class__.__name__} only supports async execution. "
            "Use run_async() or add this component to an AsyncPipeline."
        )

    @component.output_types(loop_2300_2000a=list[dict])
    async def run_async(self, claim_id: str, connection_id: str) -> dict[str, Any]:
        """Retrieve claim-level loop data including diagnosis codes and providers.

        Args:
            claim_id: Claim identifier
            connection_id: Database connection identifier

        Returns:
            Dictionary containing loop_2300_2000a as list of records with 40+ fields

        """
        logger.info(f"Retrieving loop 2300/2000A data for claim_id={claim_id}")
        try:
            sql = f"""
                SELECT
                    c.claim_id,
                    c.diagnosis_code_id_1,
                    c.diagnosis_code_id_2,
                    c.diagnosis_code_id_3,
                    c.diagnosis_code_id_4,
                    c.diagnosis_code_id_5,
                    c.diagnosis_code_id_6,
                    c.diagnosis_code_id_7,
                    c.diagnosis_code_id_8,
                    c.diagnosis_code_id_9,
                    c.diagnosis_code_id_10,
                    c.diagnosis_code_id_11,
                    c.diagnosis_code_id_12,
                    c.refer_provider_last,
                    c.refer_provider_first,
                    c.refer_provider_mi,
                    c.refer_phys_npi_nbr,
                    c.phys_last_name,
                    c.phys_first_name,
                    c.phys_mi,
                    c.rend_phys_npi_nbr,
                    c.taxonomy_code,
                    c.phys_tax_id,
                    c.fac_entity_id,
                    c.phys_org_name,
                    c.service_fac_npi_nbr,
                    c.facility_lab_address_line_1,
                    c.facility_lab_city,
                    c.facility_lab_state,
                    c.facility_lab_zip,
                    c.facility_lab_nbr,
                    c.bill_to_name,
                    c.bill_to_address_line_1,
                    c.bill_to_address_line_2,
                    c.bill_to_city,
                    c.bill_to_state,
                    c.bill_to_zip,
                    c.phys_address_line_1,
                    c.phys_address_line_2,
                    c.phys_city,
                    c.phys_state,
                    c.phys_zip,
                    pe.enc_nbr,
                    claim_totals.total_line_charges,
                    claim_totals.extra_narrative_data
                FROM dbo.claims c
                LEFT JOIN dbo.patient_encounter pe ON c.enc_id = pe.enc_id
                LEFT JOIN (
                    SELECT
                        claim_id,
                        SUM(line_charges) as total_line_charges,
                        CONCAT('[',
                               STRING_AGG(
                                   CONCAT('{{"extra_narrative_data":"',
                                          ISNULL(extra_narrative_data, ''),
                                          '"}}'), ','
                               ) WITHIN GROUP (ORDER BY sequence_nbr),
                               ']') as extra_narrative_data
                    FROM dbo.claim_detail
                    WHERE claim_id = '{claim_id}'
                    GROUP BY claim_id
                ) claim_totals ON c.claim_id = claim_totals.claim_id
                WHERE c.claim_id = '{claim_id}'
            """

            result = await self.data_client.execute_sql(
                connection_id=connection_id,
                sql=sql,
            )

            rows = result.get("rows", [])
            logger.info(
                f"Retrieved {len(rows)} loop 2300/2000A record(s) with joined data"
            )

            return {"loop_2300_2000a": rows}

        except Exception as e:
            logger.error(f"Failed to retrieve loop 2300/2000A data: {e}")
            raise RuntimeError(
                f"Loop 2300/2000A retrieval failed for claim_id={claim_id}"
            ) from e


@component
class Loop2000BRetrieverNode:
    """Node to retrieve subscriber/patient information via SQL.

    Joins claims with person_payer and payer_mstr for complete subscriber data.
    """

    def __init__(self, data_client: DataServiceClient | None = None) -> None:
        """Initialize the loop 2000B retriever node."""
        self.data_client = data_client or DataServiceClient()

    @component.output_types(loop_2000b=list[dict])
    def run(self, claim_id: str, connection_id: str) -> dict[str, Any]:
        """Sync wrapper for run_async."""
        raise NotImplementedError(
            f"{self.__class__.__name__} only supports async execution. "
            "Use run_async() or add this component to an AsyncPipeline."
        )

    @component.output_types(loop_2000b=list[dict])
    async def run_async(self, claim_id: str, connection_id: str) -> dict[str, Any]:
        """Retrieve subscriber/patient demographic and payer information.

        Args:
            claim_id: Claim identifier
            connection_id: Database connection identifier

        Returns:
            Dictionary containing loop_2000b as list of records with joined payer data

        """
        logger.info(f"Retrieving loop 2000B data for claim_id={claim_id}")
        try:
            sql = f"""
                SELECT
                    -- =========================================================
                    -- CLAIM IDENTIFIERS
                    -- =========================================================
                    c.claim_id,              -- Primary key (GUID)
                    c.claim_id_nbr,          -- Human-readable claim number
                    c.patient_control_nbr,   -- Patient account/control number
                    c.create_timestamp,      -- Claim created date
                    c.modify_timestamp,      -- Claim last modified date

                    -- =========================================================
                    -- PATIENT DEMOGRAPHICS
                    -- =========================================================
                    c.patient_last_name,
                    c.patient_first_name,
                    c.patient_mi,
                    c.patient_birthdate,
                    c.patient_sex,
                    c.patient_country,

                    -- =========================================================
                    -- PRIMARY PAYER IDENTIFICATION
                    -- =========================================================
                    cp.payer_nbr_id AS payer_nbr,       -- CLEARINGHOUSE PAYER ID
                    cp.claim_group_nbr AS group_nbr,    -- PLAN/GROUP ID
                                                        -- (plan-level identifier)
                    cp.claim_group_name,                -- Consolidated group name
                                                        -- (may be empty)

                    -- =========================================================
                    -- INSURANCE CLASSIFICATION
                    -- =========================================================
                    cp.ins_type_code AS insurance_type, -- X12 INSURANCE TYPE
                                                        -- (21 standard codes)
                                                        -- MP, C1, SP, MC, MB, HN, etc.

                    cp.source_of_pay AS claim_type,     -- X12 CLAIM TYPE
                                                        -- (15 detailed codes)
                                                        -- MB, CI, BL, MC, HM, etc.

                    cp.financial_class_desc,            -- High-level categorization
                                                        -- (45.6% populated)

                    cp.claim_filing_ind,                -- CLAIM FORM TYPE
                                                        -- 'P'=Professional (CMS-1500)
                                                        -- 'I'=Institutional (UB-04)

                    -- =========================================================
                    -- COORDINATION OF BENEFITS
                    -- =========================================================
                    cp.sequence_nbr,    -- '01'=Primary, '02'=Secondary, '03'=Tertiary
                                        -- This query filters to '01' only

                    -- =========================================================
                    -- PAYER DISPLAY NAMES (for UI only - not for grouping)
                    -- =========================================================
                    cp.payer_alias_name,    -- Normalized payer name
                    cp.claim_payer_name,    -- Staff-entered name

                    -- =========================================================
                    -- RESPONSIBLE PARTY & BILLING ADDRESS
                    -- =========================================================
                    c.resp_party_entity_type,
                    c.resp_party_address_line_1,
                    c.resp_party_address_line_2,
                    c.resp_party_city,
                    c.resp_party_state,
                    c.resp_party_zip,

                    -- =========================================================
                    -- PAYER ADDRESS (from payer master - not always populated)
                    -- =========================================================
                    pm.address_line_1 as payer_address_line_1,
                    pm.address_line_2 as payer_address_line_2,
                    pm.city as payer_city,
                    pm.state as payer_state,
                    pm.zip as payer_zip,

                    -- =========================================================
                    -- SUPPLEMENTAL: Patient Policy Info
                    -- =========================================================
                    pp.policy_nbr   -- Patient's insurance policy number
                                    -- (may be outdated - use with caution)

                FROM dbo.claims c

                    -- PRIMARY DATA SOURCE: claim_payers
                    LEFT JOIN dbo.claim_payers cp
                        ON cp.claim_id = c.claim_id
                        AND cp.sequence_nbr IN ('01', '1') -- Primary payer only

                    -- SECONDARY: Patient insurance record (for policy_nbr only)
                    LEFT JOIN dbo.person_payer pp
                        ON pp.person_payer_id = c.person_payer_id
                        AND pp.person_id = c.person_id

                    -- TERTIARY: Payer master for address info
                    -- (not always populated, but useful when available)
                    LEFT JOIN dbo.payer_mstr pm ON pm.payer_id = c.payer_id

                WHERE c.claim_id = '{claim_id}'
            """

            result = await self.data_client.execute_sql(
                connection_id=connection_id,
                sql=sql,
            )

            rows = result.get("rows", [])
            logger.info(f"Retrieved {len(rows)} loop 2000B record(s) with joined data")

            return {"loop_2000b": rows}

        except Exception as e:
            logger.error(f"Failed to retrieve loop 2000B data: {e}")
            raise RuntimeError(
                f"Loop 2000B retrieval failed for claim_id={claim_id}"
            ) from e


@component
class Loop2400RetrieverNode:
    """Node to retrieve service line detail data via SQL.

    Joins claim_detail with claim_charges and service_item_mstr for complete
    service line information including procedure descriptions.
    """

    def __init__(self, data_client: DataServiceClient | None = None) -> None:
        """Initialize the loop 2400 retriever node."""
        self.data_client = data_client or DataServiceClient()

    @component.output_types(loop_2400=list[dict])
    def run(self, claim_id: str, connection_id: str) -> dict[str, Any]:
        """Sync wrapper for run_async."""
        raise NotImplementedError(
            f"{self.__class__.__name__} only supports async execution. "
            "Use run_async() or add this component to an AsyncPipeline."
        )

    @component.output_types(loop_2400=list[dict])
    async def run_async(self, claim_id: str, connection_id: str) -> dict[str, Any]:
        """Retrieve service line detail data with procedure descriptions.

        Args:
            claim_id: Claim identifier
            connection_id: Database connection identifier

        Returns:
            Dictionary containing loop_2400 as list of records ordered by sequence

        """
        logger.info(f"Retrieving loop 2400 data for claim_id={claim_id}")
        try:
            sql = f"""
                SELECT
                    cd.sequence_nbr,
                    cd.hcpcs_procedure_code,
                    cd.hcpcs_modifier_1,
                    sm.description AS hcpcs_procedure_description,
                    cd.line_charges,
                    cd.units_of_service,
                    cd.diag_code_pointer_1,
                    cd.diag_code_pointer_2,
                    cd.diag_code_pointer_3,
                    cd.diag_code_pointer_4,
                    cd.service_from_date,
                    cd.charge_payer_link_id,
                    cd.national_drug_code,
                    cd.national_drug_units,
                    cc.charge_id
                FROM dbo.claim_detail cd
                JOIN dbo.claim_charges cc
                    ON cd.charge_payer_link_id = cc.charge_payer_link_id
                OUTER APPLY (
                    SELECT TOP 1 description
                    FROM dbo.service_item_mstr sm
                    WHERE sm.service_item_id = cd.hcpcs_procedure_code
                    ORDER BY sm.modify_timestamp DESC
                ) sm
                WHERE cd.claim_id = '{claim_id}'
                ORDER BY sequence_nbr ASC
            """

            result = await self.data_client.execute_sql(
                connection_id=connection_id,
                sql=sql,
            )

            rows = result.get("rows", [])
            logger.info(f"Retrieved {len(rows)} loop 2400 records with joined data")

            return {"loop_2400": rows}

        except Exception as e:
            logger.error(f"Failed to retrieve loop 2400 data: {e}")
            raise RuntimeError(
                f"Loop 2400 retrieval failed for claim_id={claim_id}"
            ) from e


@component
class DiagnosisCodeRetrieverNode:
    """Node to retrieve diagnosis code descriptions from Elasticsearch.

    Queries the medical_codes index for ICD10 codes and returns their descriptions
    for enriching claim service lines.
    """

    def __init__(
        self,
        data_client: DataServiceClient | None = None,
        index: str = "main_medical_codes",
    ) -> None:
        """Initialize the diagnosis code retriever node.

        Args:
            data_client: Optional DataServiceClient instance.
            index: The medical codes index. Defaults to "main_medical_codes".

        """
        self.data_client = data_client or DataServiceClient()
        self.index = index

    @component.output_types(es_response=dict[str, Any])
    def run(self, dx_codes: list[str]) -> dict[str, Any]:
        """Sync wrapper for run_async."""
        raise NotImplementedError(
            f"{self.__class__.__name__} only supports async execution. "
            "Use run_async() or add this component to an AsyncPipeline."
        )

    @component.output_types(es_response=dict[str, Any])
    async def run_async(
        self,
        dx_codes: list[str],
    ) -> dict[str, Any]:
        """Query Elasticsearch for diagnosis code descriptions.

        Args:
            dx_codes: List of ICD-10 diagnosis codes to look up.

        Returns:
            Dictionary with Elasticsearch response under "es_response" key.

        """
        logger.info(f"Retrieving diagnosis code descriptions for {len(dx_codes)} codes")

        if not dx_codes:
            logger.info("No diagnosis codes to look up")
            return {"es_response": {"hits": {"hits": []}}}

        # Build nested query for ICD10 codes with inner_hits (matches Dify workflow)
        query_body = {
            "size": 100,
            "query": {
                "bool": {
                    "should": [
                        {
                            "nested": {
                                "path": "codes",
                                "query": {
                                    "bool": {
                                        "must": [
                                            {"term": {"codes.type": "ICD10"}},
                                            {"terms": {"codes.code": dx_codes}},
                                        ]
                                    }
                                },
                                "inner_hits": {
                                    "name": "dx",
                                    "_source": [
                                        "codes.code",
                                        "codes.type",
                                        "codes.description",
                                    ],
                                    "size": 100,
                                },
                            }
                        }
                    ],
                    "minimum_should_match": 1,
                }
            },
        }

        try:
            result = await self.data_client.search_docs(
                index=self.index,
                query_body=query_body,
            )
            logger.info("Retrieved diagnosis code descriptions from Elasticsearch")
            return {"es_response": result}
        except Exception as e:
            # Handle missing index or ES connection issues gracefully
            # Return empty response so pipeline can continue without dx descriptions
            logger.warning(f"Failed to search diagnosis codes (non-fatal): {e}")
            return {"es_response": {"hits": {"hits": []}}}


# ============================================================================
# Stage 5: Encounter Timestamp Retrieval
# ============================================================================


@component
class EncounterTimestampRetrieverNode:
    """Node to retrieve encounter timestamp from patient_encounter table via SQL.

    Queries for the most recent create_timestamp for a given encounter ID
    to establish the temporal context for clinical data queries.
    """

    def __init__(self, data_client: DataServiceClient | None = None) -> None:
        """Initialize the encounter timestamp retriever node."""
        self.data_client = data_client or DataServiceClient()

    @component.output_types(timestamp_data=list[dict[str, Any]])
    def run(self, enc_id: str, connection_id: str) -> dict[str, Any]:
        """Sync wrapper for run_async."""
        raise NotImplementedError(
            f"{self.__class__.__name__} only supports async execution. "
            "Use run_async() or add this component to an AsyncPipeline."
        )

    @component.output_types(timestamp_data=list[dict[str, Any]])
    async def run_async(
        self,
        enc_id: str,
        connection_id: str,
    ) -> dict[str, Any]:
        """Query patient_encounter for create_timestamp.

        Args:
            enc_id: Encounter ID from Stage 1 encounter retrieval.
            connection_id: Database connection identifier.

        Returns:
            Dictionary with 'timestamp_data' containing the encounter timestamp.

        """
        logger.info(f"Retrieving encounter timestamp for enc_id={enc_id}")
        try:
            sql = f"""
                SELECT TOP 1 create_timestamp
                FROM dbo.patient_encounter
                WHERE enc_id = '{enc_id}'
                ORDER BY create_timestamp DESC
            """

            result = await self.data_client.execute_sql(
                connection_id=connection_id,
                sql=sql,
            )

            rows = result.get("rows", [])
            logger.info(f"Retrieved encounter timestamp: {len(rows)} record(s)")

            return {"timestamp_data": rows}

        except Exception as e:
            logger.error(f"Encounter timestamp retrieval failed: {e}")
            raise RuntimeError(
                f"Encounter timestamp retrieval failed for enc_id={enc_id}"
            ) from e


# ============================================================================
# Stage 6: Parallel Clinical Data Queries
# ============================================================================


@component
class PhysicalExamRetrieverNode:
    """Node to retrieve physical exam history from PhysExamExtPop_ table via SQL.

    Queries for physical exam findings for a patient up to the encounter date,
    excluding negative results and null findings.
    """

    def __init__(self, data_client: DataServiceClient | None = None) -> None:
        """Initialize the physical exam retriever node."""
        self.data_client = data_client or DataServiceClient()

    @component.output_types(physical_exam_data=list[dict[str, Any]])
    def run(
        self, person_id: str, encounter_timestamp: str, connection_id: str
    ) -> dict[str, Any]:
        """Sync wrapper for run_async."""
        raise NotImplementedError(
            f"{self.__class__.__name__} only supports async execution. "
            "Use run_async() or add this component to an AsyncPipeline."
        )

    @component.output_types(physical_exam_data=list[dict[str, Any]])
    async def run_async(
        self,
        person_id: str,
        encounter_timestamp: str,
        connection_id: str,
    ) -> dict[str, Any]:
        """Query PhysExamExtPop_ for physical exam findings.

        Args:
            person_id: Person ID from Stage 1 encounter retrieval.
            encounter_timestamp: Encounter timestamp from Stage 5.
            connection_id: Database connection identifier.

        Returns:
            Dictionary with 'physical_exam_data' containing exam records.

        """
        logger.info(f"Retrieving physical exam history for person_id={person_id}")
        try:
            sql = f"""
                SELECT
                    create_timestamp,
                    ExamFindings,
                    ExamResult,
                    ExamName
                FROM dbo.[PhysExamExtPop_]
                WHERE person_id = '{person_id}'
                    AND create_timestamp <= CAST('{encounter_timestamp}' AS DATETIME2)
                    AND create_timestamp > CAST('2016-01-01 00:00:00' AS DATETIME2)
                    AND ExamResult != 'Neg'
                    AND ExamFindings IS NOT NULL
                ORDER BY create_timestamp DESC
            """

            result = await self.data_client.execute_sql(
                connection_id=connection_id,
                sql=sql,
            )

            rows = result.get("rows", [])
            logger.info(f"Retrieved physical exam history: {len(rows)} record(s)")

            return {"physical_exam_data": rows}

        except Exception as e:
            logger.error(f"Physical exam retrieval failed: {e}")
            raise RuntimeError(
                f"Physical exam retrieval failed for person_id={person_id}"
            ) from e


@component
class DAPRetrieverNode:
    """Node to retrieve DAP (Diagnosis/Assessment/Plan) history from CARD_DAP_ table.

    Queries for DAP records for a patient up to the encounter date via SQL.
    """

    def __init__(self, data_client: DataServiceClient | None = None) -> None:
        """Initialize the DAP retriever node."""
        self.data_client = data_client or DataServiceClient()

    @component.output_types(dap_data=list[dict[str, Any]])
    def run(
        self, person_id: str, encounter_timestamp: str, connection_id: str
    ) -> dict[str, Any]:
        """Sync wrapper for run_async."""
        raise NotImplementedError(
            f"{self.__class__.__name__} only supports async execution. "
            "Use run_async() or add this component to an AsyncPipeline."
        )

    @component.output_types(dap_data=list[dict[str, Any]])
    async def run_async(
        self,
        person_id: str,
        encounter_timestamp: str,
        connection_id: str,
    ) -> dict[str, Any]:
        """Query CARD_DAP_ for diagnosis/assessment/plan records.

        Args:
            person_id: Person ID from Stage 1 encounter retrieval.
            encounter_timestamp: Encounter timestamp from Stage 5.
            connection_id: Database connection identifier.

        Returns:
            Dictionary with 'dap_data' containing DAP records.

        """
        logger.info(f"Retrieving DAP history for person_id={person_id}")
        try:
            sql = f"""
                SELECT
                    enc_id,
                    DAP,
                    Description,
                    diagnosis_code_id,
                    PriorityDisplay,
                    DiagnosisPriority,
                    EncounterDate,
                    create_timestamp
                FROM dbo.[CARD_DAP_]
                WHERE person_id = '{person_id}'
                    AND create_timestamp <= CAST('{encounter_timestamp}' AS DATETIME2)
                    AND create_timestamp > CAST('2016-01-01 00:00:00' AS DATETIME2)
            """
            logger.info(f"Executing DAP SQL: {sql}")

            result = await self.data_client.execute_sql(
                connection_id=connection_id,
                sql=sql,
            )

            rows = result.get("rows", [])
            logger.info(f"Retrieved DAP history: {len(rows)} record(s)")

            return {"dap_data": rows}

        except Exception as e:
            logger.error(f"DAP retrieval failed: {e}")
            raise RuntimeError(f"DAP retrieval failed for person_id={person_id}") from e


@component
class OrdersRetrieverNode:
    """Node to retrieve order history from order_ table via SQL.

    Queries for order records for a patient up to the encounter date.
    """

    def __init__(self, data_client: DataServiceClient | None = None) -> None:
        """Initialize the orders retriever node."""
        self.data_client = data_client or DataServiceClient()

    @component.output_types(orders_data=list[dict[str, Any]])
    def run(
        self, person_id: str, encounter_timestamp: str, connection_id: str
    ) -> dict[str, Any]:
        """Sync wrapper for run_async."""
        raise NotImplementedError(
            f"{self.__class__.__name__} only supports async execution. "
            "Use run_async() or add this component to an AsyncPipeline."
        )

    @component.output_types(orders_data=list[dict[str, Any]])
    async def run_async(
        self,
        person_id: str,
        encounter_timestamp: str,
        connection_id: str,
    ) -> dict[str, Any]:
        """Query order_ for order history records.

        Args:
            person_id: Person ID from Stage 1 encounter retrieval.
            encounter_timestamp: Encounter timestamp from Stage 5.
            connection_id: Database connection identifier.

        Returns:
            Dictionary with 'orders_data' containing order records.

        """
        logger.info(f"Retrieving order history for person_id={person_id}")
        try:
            sql = f"""
                SELECT
                    create_timestamp,
                    actClass,
                    actComments,
                    actDescription,
                    actDiagnosis,
                    actDiagnosisCode,
                    actStatus,
                    actText,
                    actTextDisplay,
                    obsValue,
                    actSubClass
                FROM dbo.[order_]
                WHERE person_id = '{person_id}'
                    AND create_timestamp <= CAST('{encounter_timestamp}' AS DATETIME2)
                    AND create_timestamp > CAST('2016-01-01 00:00:00' AS DATETIME2)
                ORDER BY create_timestamp DESC
            """

            result = await self.data_client.execute_sql(
                connection_id=connection_id,
                sql=sql,
            )

            rows = result.get("rows", [])
            logger.info(f"Retrieved order history: {len(rows)} record(s)")

            return {"orders_data": rows}

        except Exception as e:
            logger.error(f"Orders retrieval failed: {e}")
            raise RuntimeError(
                f"Orders retrieval failed for person_id={person_id}"
            ) from e


@component
class HOPIRetrieverNode:
    """Node to retrieve HOPI (History of Present Illness) from hopi_ex_ table via SQL.

    Queries for HOPI records for a patient up to the encounter date.
    """

    def __init__(self, data_client: DataServiceClient | None = None) -> None:
        """Initialize the HOPI retriever node."""
        self.data_client = data_client or DataServiceClient()

    @component.output_types(hopi_data=list[dict[str, Any]])
    def run(
        self, person_id: str, encounter_timestamp: str, connection_id: str
    ) -> dict[str, Any]:
        """Sync wrapper for run_async."""
        raise NotImplementedError(
            f"{self.__class__.__name__} only supports async execution. "
            "Use run_async() or add this component to an AsyncPipeline."
        )

    @component.output_types(hopi_data=list[dict[str, Any]])
    async def run_async(
        self,
        person_id: str,
        encounter_timestamp: str,
        connection_id: str,
    ) -> dict[str, Any]:
        """Query hopi_ex_ for history of present illness records.

        Args:
            person_id: Person ID from Stage 1 encounter retrieval.
            encounter_timestamp: Encounter timestamp from Stage 5.
            connection_id: Database connection identifier.

        Returns:
            Dictionary with 'hopi_data' containing HOPI records.

        """
        logger.info(f"Retrieving HOPI history for person_id={person_id}")
        try:
            sql = f"""
                SELECT
                    create_timestamp,
                    txt_chief_complaint AS ChiefComplaint,
                    txt_note AS Note
                FROM dbo.[hopi_ex_]
                WHERE person_id = '{person_id}'
                    AND create_timestamp <= CAST('{encounter_timestamp}' AS DATETIME2)
                    AND create_timestamp > CAST('2016-01-01 00:00:00' AS DATETIME2)
                ORDER BY create_timestamp DESC
            """

            result = await self.data_client.execute_sql(
                connection_id=connection_id,
                sql=sql,
            )

            rows = result.get("rows", [])
            logger.info(f"Retrieved HOPI history: {len(rows)} record(s)")

            return {"hopi_data": rows}

        except Exception as e:
            logger.error(f"HOPI retrieval failed: {e}")
            raise RuntimeError(
                f"HOPI retrieval failed for person_id={person_id}"
            ) from e


@component
class FrontendEncounterRetrieverNode:
    """Node to retrieve patient encounter data for frontend display via SQL.

    Queries patient_encounter table for encounter details needed by the UI.
    """

    def __init__(self, data_client: DataServiceClient | None = None) -> None:
        """Initialize the frontend encounter retriever node."""
        self.data_client = data_client or DataServiceClient()

    @component.output_types(frontend_encounter_data=list[dict[str, Any]])
    def run(self, enc_id: str, connection_id: str) -> dict[str, Any]:
        """Sync wrapper for run_async."""
        raise NotImplementedError(
            f"{self.__class__.__name__} only supports async execution. "
            "Use run_async() or add this component to an AsyncPipeline."
        )

    @component.output_types(frontend_encounter_data=list[dict[str, Any]])
    async def run_async(
        self,
        enc_id: str,
        connection_id: str,
    ) -> dict[str, Any]:
        """Query patient_encounter for frontend display data.

        Args:
            enc_id: Encounter ID from Stage 1 encounter retrieval.
            connection_id: Database connection identifier.

        Returns:
            Dictionary with 'frontend_encounter_data' containing encounter records.

        """
        logger.info(f"Retrieving frontend encounter data for enc_id={enc_id}")
        try:
            sql = f"""
                SELECT
                    checkin_datetime,
                    checkout_datetime,
                    enc_nbr,
                    practice_id,
                    person_id
                FROM dbo.patient_encounter
                WHERE enc_id = '{enc_id}'
            """

            result = await self.data_client.execute_sql(
                connection_id=connection_id,
                sql=sql,
            )

            rows = result.get("rows", [])
            logger.info(f"Retrieved frontend encounter data: {len(rows)} record(s)")

            return {"frontend_encounter_data": rows}

        except Exception as e:
            logger.error(f"Frontend encounter retrieval failed: {e}")
            raise RuntimeError(
                f"Frontend encounter retrieval failed for enc_id={enc_id}"
            ) from e


# ============================================================================
# Stage 9: Elasticsearch Persistence
# ============================================================================


def normalize_nulls_to_empty_strings(obj: Any) -> Any:
    """Recursively convert None/null values to empty strings for ES indexing.

    This ensures consistency with the original Dify workflow output which
    uses "" instead of null for empty string fields.

    Args:
        obj: Any object (dict, list, scalar value)

    Returns:
        The same object with all None values replaced by ""

    """
    if obj is None:
        return ""
    elif isinstance(obj, dict):
        return {k: normalize_nulls_to_empty_strings(v) for k, v in obj.items()}
    elif isinstance(obj, list):
        return [normalize_nulls_to_empty_strings(item) for item in obj]
    else:
        return obj


@component
class ElasticsearchPusherNode:
    """Stage 9: Persist master schema document to Elasticsearch.

    This component takes the final JSON payload from Stage 8 and indexes it
    into the master_schema Elasticsearch index. Each document is auto-assigned
    a unique ID by Elasticsearch.

    Inputs:
        master_schema_json: JSON string from MasterSchemaAssemblerNode

    Outputs:
        save_result: Elasticsearch indexing result containing document ID and status
    """

    def __init__(
        self,
        index: str = "master_schema",
        data_client: DataServiceClient | None = None,
    ) -> None:
        """Initialize the Elasticsearch pusher node.

        Args:
            index: Elasticsearch index name for master schema documents.
            data_client: Optional DataServiceClient instance.
                         If not provided, a new instance will be created.

        """
        self.index = index
        self.data_client = data_client or DataServiceClient()

    @component.output_types(save_result=dict[str, Any], master_schema_json=str)
    def run(self, master_schema_json: str) -> dict[str, Any]:
        """Sync wrapper for run_async."""
        raise NotImplementedError(
            f"{self.__class__.__name__} only supports async execution. "
            "Use run_async() or add this component to an AsyncPipeline."
        )

    @component.output_types(save_result=dict[str, Any], master_schema_json=str)
    async def run_async(
        self,
        master_schema_json: str,
    ) -> dict[str, Any]:
        """Persist master schema JSON to Elasticsearch (async version).

        Inserts the master schema as a new document (without specifying an ID,
        allowing Elasticsearch to auto-generate the document ID). This ensures
        each processed result is stored as a separate document.

        Args:
            master_schema_json: JSON string containing the complete master schema.

        Returns:
            Dictionary with save result under "save_result" key containing:
                - _id: Auto-generated document ID
                - _index: Index name
                - result: "created" or "updated"

        Raises:
            RuntimeError: If save fails.

        """
        try:
            # Parse JSON string to dict for indexing
            document_body = json.loads(master_schema_json)

            # Normalize null values to empty strings for consistency with
            # original output
            document_body = normalize_nulls_to_empty_strings(document_body)

            logger.info(
                f"Indexing master schema to {self.index}: "
                f"claim_id={document_body.get('claim_id')}"
            )
            result = await self.data_client.create_document(
                index=self.index,
                document_body=document_body,
            )

            # Data service returns: {doc_id, index, version, result}
            doc_id = result.get("doc_id")

            logger.info(
                f"Master schema indexed successfully: "
                f"doc_id={doc_id}, es_result={result.get('result')}"
            )
            return {"save_result": result, "master_schema_json": master_schema_json}
        except Exception as e:
            logger.error(f"Failed to index master schema: {e}")
            raise RuntimeError(f"Failed to save master schema: {e}") from e
