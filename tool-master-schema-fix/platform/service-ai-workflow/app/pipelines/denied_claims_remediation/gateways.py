# app/components/gateways/denied_claims.py
"""Retrieve denied claims from database using Data Service SQL endpoint."""

from datetime import datetime
from typing import Any

from library_ai_data_client.data_service_client import DataServiceClient
from library_ai_logging.logging_config import setup_logging

from app.models.denied_claims import DeniedClaim
from app.observability import described_component as component
from app.pipelines.denied_claims_remediation.athena import (
    AthenaDeniedClaimsRetrieverNode,
)
from app.pipelines.denied_claims_remediation.helpers import _maybe_await
from app.pipelines.denied_claims_remediation.watermark import (
    determine_run_by_timestamp_from_claim_processing,
)
from app.utils.ehr_vendor_resolver import OrganizationEhrVendorResolver
from app.utils.source_aware_retriever import SourceAwareRetrieverNode

logger = setup_logging()


@component
class DeniedClaimsRetrieverNode(SourceAwareRetrieverNode):
    """Retrieve denied claims from schema-driven query metadata."""

    schema_path = "misc.denied_claims"

    def __init__(self, data_client: DataServiceClient | None = None):
        """Initialize the retriever with a data service client."""
        SourceAwareRetrieverNode.__init__(
            self, data_client=data_client or DataServiceClient(timeout=70)
        )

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
                logger.warning(f"""Could not parse timestamp {run_by_timestamp}
                                with fromisoformat: {e}""")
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
        try:
            rows = await self.query_from_source(
                connection_id=connection_id,
                org_id=org_id,
                run_by_timestamp=formatted_timestamp,
                timeout_ms=60000,  # 60 seconds server-side timeout
            )

            claims = self._parse_sql_response(rows)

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
        return await determine_run_by_timestamp_from_claim_processing(
            self.data_client,
            org_id,
            logger=logger,
        )

    def _parse_sql_response(self, rows: list[dict[str, Any]]) -> list[DeniedClaim]:
        """Parse SQL response into list of DeniedClaim objects."""
        if not rows:
            return []

        claims = []
        for row in rows:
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


@component
class VendorAwareDeniedClaimsRetrieverNode:
    """Route phase-1 denied claims retrieval by organization EHR vendor."""

    def __init__(
        self,
        *,
        vendor_resolver: OrganizationEhrVendorResolver | None = None,
        nextgen_retriever: DeniedClaimsRetrieverNode | None = None,
        athena_retriever: AthenaDeniedClaimsRetrieverNode | None = None,
    ) -> None:
        """Initialize the vendor-aware retriever with injectable delegates."""
        self.vendor_resolver = vendor_resolver or OrganizationEhrVendorResolver()
        self.nextgen_retriever = nextgen_retriever or DeniedClaimsRetrieverNode()
        self.athena_retriever = athena_retriever or AthenaDeniedClaimsRetrieverNode()

    @component.output_types(claims=list[DeniedClaim])
    async def run(
        self,
        connection_id: str,
        org_id: str,
        run_by_timestamp: str | None = None,
    ) -> dict[str, Any]:
        """Retrieve denied claims through the organization-specific EHR route."""
        ehr_vendor_id = await self.vendor_resolver.resolve(org_id)
        if ehr_vendor_id == "nextgen":
            logger.info("Routing denied claims phase 1 through NextGen SQL.")
            return await self._run_delegate(
                self.nextgen_retriever,
                connection_id=connection_id,
                org_id=org_id,
                run_by_timestamp=run_by_timestamp,
            )

        if ehr_vendor_id == "athena":
            logger.info("Routing denied claims phase 1 through Athena REST.")
            return await self._run_delegate(
                self.athena_retriever,
                connection_id=connection_id,
                org_id=org_id,
                run_by_timestamp=run_by_timestamp,
            )

        raise RuntimeError(
            f"Unsupported organization EHR vendor '{ehr_vendor_id}' for org '{org_id}'."
        )

    async def _run_delegate(
        self,
        retriever: Any,
        *,
        connection_id: str,
        org_id: str,
        run_by_timestamp: str | None,
    ) -> dict[str, Any]:
        if hasattr(retriever, "run_async"):
            result = retriever.run_async(
                connection_id=connection_id,
                org_id=org_id,
                run_by_timestamp=run_by_timestamp,
            )
        else:
            result = retriever.run(
                connection_id=connection_id,
                org_id=org_id,
                run_by_timestamp=run_by_timestamp,
            )
        return await _maybe_await(result)
