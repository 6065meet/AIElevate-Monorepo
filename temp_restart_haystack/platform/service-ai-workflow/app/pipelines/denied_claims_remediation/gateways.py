# app/components/gateways/denied_claims.py
"""Retrieve denied claims from database using Data Service SQL endpoint."""

from datetime import datetime
from typing import Any

from library_ai_data_client.data_service_client import DataServiceClient
from library_ai_logging.logging_config import setup_logging

from app.core.config import settings
from app.models.denied_claims import DeniedClaim
from app.observability import described_component as component

logger = setup_logging()


@component
class DeniedClaimsRetrieverNode:
    """Retrieve denied claims from database using Data Service SQL endpoint."""

    def __init__(self, data_client: DataServiceClient | None = None):
        """Initialize the retriever with a data service client."""
        # Set timeout for Data Service SQL queries (70 seconds)
        if data_client:
            self.data_client = data_client
        else:
            self.data_client = DataServiceClient(timeout=70)

    @component.output_types(claims=list[DeniedClaim])
    async def run(
        self, connection_id: str, org_id: str, run_by_timestamp: str | None = None
    ) -> dict[str, Any]:
        """Retrieve denied claims from database using Data Service SQL."""
        logger.info(f"Retrieving denied claims for org_id={org_id}")

        # If no timestamp provided, determine from claim_processing index
        if not run_by_timestamp:
            run_by_timestamp = await self._determine_run_by_timestamp(org_id)

        formatted_timestamp = run_by_timestamp
        if run_by_timestamp:
            try:
                clean_ts = run_by_timestamp.replace("Z", "+00:00")
                dt = datetime.fromisoformat(clean_ts)
                formatted_timestamp = dt.strftime("%Y-%m-%d %H:%M:%S.%f")[:-3]
            except ValueError as e:
                logger.warning(
                    f"""Could not parse timestamp {run_by_timestamp}
                                with fromisoformat: {e}"""
                )
                # Fallback simple string replacement
                ts_str = str(run_by_timestamp).replace("T", " ").replace("Z", "")
                if "+" in ts_str:
                    ts_str = ts_str.split("+")[0]
                if " " in ts_str:
                    parts = ts_str.split(" ")
                    if "-" in parts[1]:
                        parts[1] = parts[1].split("-")[0]
                    ts_str = f"{parts[0]} {parts[1]}"
                if "." in ts_str:
                    main_ts, frac = ts_str.split(".")
                    ts_str = f"{main_ts}.{frac[:3]}"
                elif " " in ts_str:
                    ts_str = f"{ts_str}.000"
                formatted_timestamp = ts_str
        # Build the complex SQL query from the original workflow
        sql_query = f"""
        WITH DeniedServiceLines AS (
            SELECT
                td.charge_id,
                td.trans_id,
                td.create_timestamp
            FROM trans_detail td
            WHERE td.paid_amt = 0
                AND td.allowed_amt = 0
                AND td.create_timestamp > '{formatted_timestamp}'
        ),
        UnresolvedDeniedLines AS (
            SELECT dsl.*
            FROM DeniedServiceLines dsl
            WHERE NOT EXISTS (
                SELECT 1
                FROM trans_detail td2
                WHERE td2.charge_id = dsl.charge_id
                  AND td2.rebill_ind = 'Y'
            )
        ),
        LatestDeniedPerCharge AS (
            SELECT *,
                ROW_NUMBER() OVER 
               (PARTITION BY charge_id ORDER BY create_timestamp DESC) AS rn
            FROM UnresolvedDeniedLines
        ),
        LatestUnresolvedDeniedLines AS (
            SELECT charge_id, trans_id, create_timestamp
            FROM LatestDeniedPerCharge
            WHERE rn = 1
        ),
        DeniedWithClaimTransID AS (
            SELECT
                lud.charge_id,
                lud.trans_id,
                ctd.claim_trans_id,
                lud.create_timestamp AS denial_timestamp
            FROM LatestUnresolvedDeniedLines lud
            JOIN claim_trans_detail ctd ON ctd.trans_id = lud.trans_id
        ),
        FinalResult AS (
            SELECT
                dwc.claim_trans_id,
                cc.claim_id,
                cc.create_timestamp AS claim_create_timestamp,
                dwc.denial_timestamp,
                dwc.trans_id
            FROM DeniedWithClaimTransID dwc
            CROSS APPLY (
                SELECT TOP 1 claim_id, create_timestamp
                FROM claim_charges
                WHERE charge_id = dwc.charge_id
                  AND create_timestamp < dwc.denial_timestamp
                ORDER BY create_timestamp DESC
            ) cc
        ),
        DedupedFinal AS (
            SELECT *,
                ROW_NUMBER() OVER 
                (PARTITION BY claim_id ORDER BY denial_timestamp DESC) AS rn
            FROM FinalResult
        )
        SELECT claim_id, claim_create_timestamp, denial_timestamp, trans_id
        FROM DedupedFinal
        WHERE rn = 1;
        """

        try:
            # Use Data Service SQL endpoint with increased timeout
            # IMPORTANT: We need to set timeout at DataServiceClient instance level
            # because execute_sql doesn't accept timeout parameter
            result = await self.data_client.execute_sql(
                connection_id=connection_id,
                sql=sql_query,
                timeout_ms=60000,  # 60 seconds server-side timeout
            )

            claims = self._parse_sql_response(result)

            # Add org_id to each claim
            for claim in claims:
                claim.org_id = org_id

            logger.info(f"Retrieved {len(claims)} denied claims for org_id={org_id}")
            return {"claims": claims}

        except Exception as e:
            logger.error(f"Failed to retrieve denied claims: {e}")
            raise RuntimeError(f"Denied claims retrieval failed: {e}") from e

    async def _determine_run_by_timestamp(self, org_id: str) -> str:
        """Determine run_by_timestamp based on claim_processing index state for org.

        Logic:
        1. Query claim_processing for this org sorted by claim_create_timestamp DESC.
        2. If empty, use DEFAULT env var.
        3. If not empty, use the latest claim_create_timestamp as run_by_timestamp.
           (claim_create_timestamp maps to source_created_at on the source system)
        """
        try:
            # Single query: get the most recent doc for this org from claim_processing
            query = {
                "query": {"term": {"org_id.keyword": org_id}},
                "sort": [{"claim_create_timestamp": {"order": "desc"}}],
                "size": 1,
            }
            response = await self.data_client.search_docs(
                "claim_processing",
                query,
            )
            hits = response.get("hits", {}).get("hits", [])

            # If no docs exist for this org yet, use the DEFAULT env var
            if not hits:
                run_by_timestamp = settings.RUN_BY_TIMESTAMP
                logger.info(
                    f"claim_processing index is empty for org_id={org_id}, "
                    f"using DEFAULT: {run_by_timestamp}"
                )
                return run_by_timestamp

            # Use the latest claim_create_timestamp as the new run_by_timestamp
            claim_create_timestamp = (
                hits[0].get("_source", {}).get("claim_create_timestamp")
            )

            if not claim_create_timestamp:
                run_by_timestamp = settings.RUN_BY_TIMESTAMP
                logger.warning(
                    f"Most recent claim_processing doc missing claim_create_timestamp "
                    f"for org_id={org_id}, using DEFAULT: {run_by_timestamp}"
                )
                return run_by_timestamp

            logger.info(
                f"Determined run_by_timestamp from claim_processing "
                f"for org_id={org_id}: {claim_create_timestamp}"
            )
            return claim_create_timestamp

        except Exception as e:
            logger.error(
                f"Error determining run_by_timestamp for org_id={org_id}: {e}, "
                f"falling back to DEFAULT"
            )
            return settings.RUN_BY_TIMESTAMP

    def _parse_sql_response(self, result) -> list[DeniedClaim]:
        """Parse SQL response into list of DeniedClaim objects."""
        if not result.get("rows"):
            return []

        claims = []
        for row in result["rows"]:
            try:
                claim = DeniedClaim(
                    claim_id=str(row["claim_id"]),
                    claim_create_timestamp=row["claim_create_timestamp"],
                    denial_timestamp=row["denial_timestamp"],
                    trans_id=str(row["trans_id"]),
                    org_id="",  # Will be filled later
                )
                claims.append(claim)
            except (KeyError, ValueError) as e:
                logger.warning(f"Skipping malformed claim row: {e}")
                continue

        return claims
