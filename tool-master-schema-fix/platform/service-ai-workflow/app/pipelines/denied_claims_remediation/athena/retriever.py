"""Athena REST-backed phase-1 denied claims discovery."""

from __future__ import annotations

from typing import Any

from library_ai_athena_api import (
    AthenaApiClient,
    AthenaClaim,
    AthenaDepartment,
    ClaimFilter,
)
from library_ai_data_client.data_service_client import DataServiceClient
from library_ai_logging.logging_config import setup_logging

from app.core.config import settings
from app.models.denied_claims import DeniedClaim
from app.observability import described_component as component
from app.pipelines.denied_claims_remediation.athena.connection import (
    AthenaClientBundle,
    AthenaClientFactory,
    AthenaConnectionResolver,
)
from app.pipelines.denied_claims_remediation.athena.cursor import (
    AthenaClaimsCursor,
    AthenaClaimsDateRange,
)
from app.pipelines.denied_claims_remediation.athena.normalizer import (
    AthenaDeniedClaimNormalizer,
)
from app.pipelines.denied_claims_remediation.watermark import (
    determine_run_by_timestamp_from_claim_processing,
)

logger = setup_logging()


@component
class AthenaDeniedClaimsRetrieverNode:
    """Retrieve Athena denied-claim candidates from Athena claims search."""

    CLAIM_FILTER = ClaimFilter.OPEN

    def __init__(
        self,
        *,
        connection_resolver: AthenaConnectionResolver | None = None,
        cursor: AthenaClaimsCursor | None = None,
        normalizer: AthenaDeniedClaimNormalizer | None = None,
        athena_client_factory: Any | None = None,
        data_client: DataServiceClient | None = None,
        page_limit: int | None = None,
    ) -> None:
        """Initialize the Athena retriever with injectable collaborators."""
        self.connection_resolver = connection_resolver or AthenaConnectionResolver()
        self.cursor = cursor or AthenaClaimsCursor()
        self.normalizer = normalizer or AthenaDeniedClaimNormalizer()
        self.data_client = data_client or DataServiceClient()
        self.athena_client_factory = athena_client_factory or AthenaClientFactory(
            connection_resolver=self.connection_resolver
        )
        self.page_limit = page_limit or settings.ATHENA_CLAIMS_PAGE_LIMIT
        self._validate_limits()

    @component.output_types(claims=list[DeniedClaim])
    async def run(
        self,
        connection_id: str,
        org_id: str,
        run_by_timestamp: str | None = None,
    ) -> dict[str, Any]:
        """Retrieve Athena denied claims from claim-created searches."""
        if not run_by_timestamp:
            run_by_timestamp = await self._determine_run_by_timestamp(org_id)

        bundle = await self._create_client_bundle(connection_id)
        created_date_range = self.cursor.created_date_range(
            run_by_timestamp=run_by_timestamp,
        )
        logger.info(
            "Retrieving Athena claims for org_id=%s connection_id=%s "
            "effective_run_by_timestamp=%s createdstartdate=%s createdenddate=%s",
            org_id,
            connection_id,
            run_by_timestamp,
            created_date_range.start_date.isoformat()
            if created_date_range is not None
            else None,
            created_date_range.end_date.isoformat()
            if created_date_range is not None
            else None,
        )

        try:
            claims = await self._discover_claims(
                athena_client=bundle.api_client,
                org_id=org_id,
                created_date_range=created_date_range,
            )
        finally:
            await bundle.close()

        logger.info(
            "Retrieved %s Athena denied-claim candidates for org_id=%s",
            len(claims),
            org_id,
        )
        return {"claims": claims}

    async def _determine_run_by_timestamp(self, org_id: str) -> str:
        """Determine run_by_timestamp from claim_processing, matching NextGen."""
        return await determine_run_by_timestamp_from_claim_processing(
            self.data_client,
            org_id,
            logger=logger,
        )

    async def _create_client_bundle(self, connection_id: str) -> AthenaClientBundle:
        """Create a shared Athena client bundle, preserving legacy test injection."""
        create = getattr(self.athena_client_factory, "create", None)
        if create is not None:
            return await create(connection_id)

        connection = await self.connection_resolver.resolve(connection_id)
        athena_client, auth = self.athena_client_factory(connection)
        return AthenaClientBundle(
            connection_id=connection.connection_id,
            base_url=getattr(connection, "base_url", ""),
            practice_id=getattr(connection, "practice_id", ""),
            last_processed_at=connection.last_processed_at,
            api_client=athena_client,
            fhir_client=None,
            auth=auth,
        )

    async def _discover_claims(
        self,
        *,
        athena_client: AthenaApiClient,
        org_id: str,
        created_date_range: AthenaClaimsDateRange | None,
    ) -> list[DeniedClaim]:
        seen_claim_ids: set[str] = set()
        discovered: list[DeniedClaim] = []
        department_ids = await self._department_ids(athena_client)

        for department_id in department_ids:
            query = self._claim_search_query(
                created_date_range=created_date_range,
                department_id=department_id,
            )
            async for page in athena_client.iter_claim_pages(
                query,
                limit=self.page_limit,
                offset=0,
            ):
                page_claims = self._new_claims_from_page(page.items, seen_claim_ids)
                if not page_claims:
                    continue

                page_results = []
                for claim in page_claims:
                    claim_for_normalization = await self._claim_for_normalization(
                        athena_client=athena_client,
                        claim=claim,
                    )
                    page_results.append(
                        self._normalize_claim(
                            org_id=org_id,
                            claim=claim_for_normalization,
                        )
                    )
                discovered.extend(claim for claim in page_results if claim is not None)

        return discovered

    async def _department_ids(self, athena_client: AthenaApiClient) -> list[str]:
        department_ids: list[str] = []
        async for department in athena_client.iter_departments(
            {"showalldepartments": True},
            limit=self.page_limit,
            offset=0,
        ):
            department_id = self._department_id(department)
            if department_id is None:
                logger.warning("Skipping Athena department with missing departmentid.")
                continue
            department_ids.append(department_id)

        if not department_ids:
            logger.warning("No Athena departments returned for claims discovery.")
        return department_ids

    def _claim_search_query(
        self,
        *,
        created_date_range: AthenaClaimsDateRange | None,
        department_id: str,
    ) -> dict[str, Any]:
        query: dict[str, Any] = {
            "claimfilters": [self.CLAIM_FILTER],
            "departmentid": department_id,
            "showservicetypeaddons": True,
            "showcustomfields": True,
            "showlocalpatientid": True,
        }
        if created_date_range is not None:
            query["createdstartdate"] = created_date_range.start_date
            query["createdenddate"] = created_date_range.end_date
        return query

    def _new_claims_from_page(
        self,
        claims: list[AthenaClaim],
        seen_claim_ids: set[str],
    ) -> list[AthenaClaim]:
        new_claims = []
        for claim in claims:
            claim_id = self._claim_id(claim)
            if claim_id is None:
                logger.warning("Skipping Athena claim with missing claimid.")
                continue
            if claim_id in seen_claim_ids:
                continue
            seen_claim_ids.add(claim_id)
            new_claims.append(claim)
        return new_claims

    async def _claim_for_normalization(
        self,
        *,
        athena_client: AthenaApiClient,
        claim: AthenaClaim,
    ) -> AthenaClaim:
        """Fetch claim detail when list results lack a transaction id."""
        if self._claim_has_transaction_id(claim):
            return claim

        claim_id = self._claim_id(claim)
        if claim_id is None:
            return claim

        try:
            return await athena_client.get_claim(claim_id)
        except Exception:
            logger.warning(
                "Unable to fetch Athena claim detail for claim_id=%s; "
                "falling back to list payload.",
                claim_id,
                exc_info=True,
            )
            return claim

    def _normalize_claim(
        self,
        *,
        org_id: str,
        claim: AthenaClaim,
    ) -> DeniedClaim | None:
        claim_id = self._claim_id(claim)
        if claim_id is None:
            return None

        return self.normalizer.normalize(org_id=org_id, claim=claim)

    def _validate_limits(self) -> None:
        if self.page_limit <= 0:
            raise ValueError("ATHENA_CLAIMS_PAGE_LIMIT must be greater than 0.")

    @staticmethod
    def _claim_id(claim: AthenaClaim) -> str | None:
        if claim.claim_id is None:
            return None
        claim_id = str(claim.claim_id).strip()
        return claim_id or None

    @staticmethod
    def _claim_has_transaction_id(claim: AthenaClaim) -> bool:
        if getattr(claim, "transaction_id", None):
            return True
        procedures = getattr(claim, "procedures", None) or []
        for procedure in procedures:
            transaction_id = getattr(procedure, "transaction_id", None)
            if transaction_id:
                return True
        return False

    @staticmethod
    def _department_id(department: AthenaDepartment) -> str | None:
        if department.department_id is None:
            return None
        department_id = str(department.department_id).strip()
        return department_id or None
