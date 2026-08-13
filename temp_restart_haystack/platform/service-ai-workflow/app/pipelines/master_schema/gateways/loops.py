"""Claim loop retrieval gateway nodes for master schema."""

from typing import Any

from library_ai_data_client.data_service_client import DataServiceClient
from library_ai_logging.logging_config import setup_logging

from app.observability import described_component as component

logger = setup_logging()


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
                f"Loop 2300/2000A retrieval failed for claim_id={claim_id}: {e}"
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
                    c.claim_id,
                    c.resp_party_entity_type,
                    c.claim_type,
                    c.patient_last_name,
                    c.patient_first_name,
                    c.patient_mi,
                    c.resp_party_address_line_1,
                    c.resp_party_address_line_2,
                    c.resp_party_city,
                    c.resp_party_state,
                    c.resp_party_zip,
                    c.patient_birthdate,
                    c.patient_sex,
                    c.patient_country,
                    c.claim_payer_name,
                    c.payer_alias_name,
                    c.patient_control_nbr,
                    c.create_timestamp,
                    c.modify_timestamp,
                    c.claim_id_nbr,
                    pp.group_nbr,
                    pp.policy_nbr,
                    pm.payer_nbr,
                    pm.address_line_1 as payer_address_line_1,
                    pm.address_line_2 as payer_address_line_2,
                    pm.city as payer_city,
                    pm.state as payer_state,
                    pm.zip as payer_zip
                FROM dbo.claims c
                LEFT JOIN dbo.person_payer pp
                    ON pp.person_payer_id = c.person_payer_id
                    AND pp.person_id = c.person_id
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
                f"Loop 2000B retrieval failed for claim_id={claim_id}: {e}"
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
                f"Loop 2400 retrieval failed for claim_id={claim_id}: {e}"
            ) from e
