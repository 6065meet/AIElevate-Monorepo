"""Manages interactions with healthcare claims."""

from datetime import datetime, timezone
from typing import Any
from uuid import NAMESPACE_URL, UUID, uuid5

import pyodbc
from fastapi import HTTPException
from httpx import HTTPStatusError
from library_ai_connections_client.connections_service_client import (
    ConnectionsServiceClient,
)
from library_ai_data_client.data_service_client import DataServiceClient
from library_ai_feature_flags import RELATIONAL_DB_FLAG, FeatureFlagClient
from library_ai_logging.logging_config import setup_logging
from library_ai_relational_data_client import RelationalDataServiceClient
from sqlalchemy.exc import DBAPIError, OperationalError

from app.core.config import settings
from app.models.claim_notes import (
    CreateNoteRequest,
    CreateNoteResponse,
    DatabaseConnectionConfig,
)
from app.providers.sql import SQLConnectionProvider

try:
    from pydantic_generated_models.claims import Claim, DenialCodeItem
except ImportError as e:
    raise ImportError(
        "Generated models not found. "
        "Please run 'poetry run generate-pydantic-models' first."
    ) from e

# ── Module-level singletons ────────────────────────────────────────────────────
_ff_client = FeatureFlagClient(
    base_url=settings.FEATURE_FLAG_SERVICE_URL,
    service_name=settings.SERVICE_NAME,
    environment=settings.AILEVATE_CUSTOMER_ENVIRONMENT,
)


# Sentinel for adjustments that carry no CARC/RARC code. Must equal the
# UNKNOWN_DENIAL_CODE_SENTINEL constant in the common library (TS) and the
# service-ai-workflow pipeline so the '(unknown)' bucket is consistent across the
# write-side and the read-side denial-codes filter/facet.
# NOTE: denial-code aggregation now lives ONLY at ingest (here and the
# service-ai-workflow pipeline) — the read side just reads the stored
# `denial_code_items`. The two Python implementations don't share aggregation
# code, but the OUTPUT SHAPE is enforced (not just commented): both build items
# through the shared generated `DenialCodeItem` model (pydantic_generated_models),
# which is generated from the same JSON schema the TS `DenialCodeItemSchema`
# derives from — one shape, three call sites. Keep the aggregation RULES (paid
# suppression, '(unknown)' sentinel, count-per-adjustment) in lockstep here and
# in the workflow pipeline.
UNKNOWN_DENIAL_CODE = "(unknown)"
UNSUPPORTED_NOTE_EHR_VENDOR_IDS = {"athena"}


def _is_service_paid(service: dict[str, Any]) -> bool:
    """Return whether a service is paid (approved).

    Paid means no denied amount and a positive paid amount. Mirrors the shared
    ``isServicePaid`` predicate in the common library.
    """
    payment = service.get("payment") or {}
    denied = payment.get("denied_amount", 0) or 0
    paid = payment.get("paid_amount", 0) or 0
    return denied <= 0 and paid > 0


def _build_denial_code_items(services: list[dict[str, Any]]) -> list[dict[str, Any]]:
    """Aggregate a service list's CARC/RARC codes into DenialCodeItem dicts.

    The canonical ingest aggregation (kept in lockstep with the service-ai-workflow
    pipeline): paid services are suppressed, adjustments with no recognised code
    contribute the ``(unknown)`` sentinel, codes are counted once per adjustment,
    and items are sorted by count desc then code asc. The ``denial_code_items.code``
    keyword subfield backs the denial-codes filter/search/facet; the items drive
    display. The read side never re-aggregates — it reads this stored field.
    """
    counts: dict[str, int] = {}
    descriptions: dict[str, str] = {}
    for service in services or []:
        if _is_service_paid(service):
            continue
        for adjustment in service.get("adjustments") or []:
            if not isinstance(adjustment, dict):
                continue
            adjustment_codes: set[str] = set()
            for field in ("carc_code", "rarc_code"):
                code = str(adjustment.get(field, "")).strip()
                if code:
                    adjustment_codes.add(code)
            for entries_field in ("carcs", "rarcs"):
                for entry in adjustment.get(entries_field) or []:
                    if not isinstance(entry, dict):
                        continue
                    code = str(entry.get("code", "")).strip()
                    if not code:
                        continue
                    adjustment_codes.add(code)
                    desc = str(entry.get("description", "")).strip()
                    if desc and code not in descriptions:
                        descriptions[code] = desc
            if not adjustment_codes:
                adjustment_codes.add(UNKNOWN_DENIAL_CODE)
            adj_desc = str(adjustment.get("description", "")).strip()
            for code in adjustment_codes:
                if adj_desc and code not in descriptions:
                    descriptions[code] = adj_desc
                counts[code] = counts.get(code, 0) + 1

    return _denial_code_items_from_counts(counts, descriptions)


def _merge_denial_code_items(
    items_lists: list[list[dict[str, Any]]],
) -> list[dict[str, Any]]:
    """Union DenialCodeItem lists across an encounter's claims.

    Counts are summed per code, the first-seen description wins, and items are
    sorted by count desc then code asc. Mirrors the TS encounter-detail resolver,
    which aggregates across all of the encounter's claims.
    """
    counts: dict[str, int] = {}
    descriptions: dict[str, str] = {}
    for items in items_lists or []:
        for item in items or []:
            if not isinstance(item, dict):
                continue
            code = str(item.get("code", "")).strip()
            if not code:
                continue
            counts[code] = counts.get(code, 0) + int(item.get("count", 0) or 0)
            desc = str(item.get("description", "")).strip()
            if desc and code not in descriptions:
                descriptions[code] = desc

    return _denial_code_items_from_counts(counts, descriptions)


def _denial_code_items_from_counts(
    counts: dict[str, int], descriptions: dict[str, str]
) -> list[dict[str, Any]]:
    """Shape count/description maps into the sorted DenialCodeItem list.

    Each item is built through the shared generated ``DenialCodeItem`` model
    (extra='forbid'), so the stored shape is enforced in code — not just by a
    comment — and stays in lockstep with the TS ``DenialCodeItemSchema`` and the
    service-ai-workflow pipeline: all three derive from the same JSON schema
    (``claim.denial_code_items``). Sorted by count desc, then code asc.
    """
    items = [
        DenialCodeItem(code=code, count=count, description=descriptions.get(code))
        for code, count in counts.items()
    ]
    items.sort(key=lambda item: (-item.count, item.code))
    return [item.model_dump(exclude_none=True) for item in items]


class ClaimsManager:
    """Handles persistence logic for healthcare claims."""

    CLAIM_SERVICES_INDEX = settings.CLAIM_SERVICES_INDEX
    CLAIM_ENCOUNTERS_INDEX = settings.CLAIM_ENCOUNTERS_INDEX
    RELATIONAL_CLAIM_TABLE = "claim"
    RELATIONAL_CLAIM_SERVICE_TABLE = "claim_service"
    RELATIONAL_ENCOUNTER_TABLE = "encounter"
    RELATIONAL_ORGANIZATION_TABLE = "organization"
    RELATIONAL_PATIENT_TABLE = "patient"
    RELATIONAL_PROVIDER_TABLE = "provider"
    RELATIONAL_PAYER_TABLE = "payer"
    RELATIONAL_SERVICE_ADJUSTMENT_TABLE = "service_adjustment"
    RELATIONAL_SERVICE_DIAGNOSIS_TABLE = "service_diagnosis"
    RELATIONAL_SERVICE_COVERAGE_TABLE = "service_coverage"
    RELATIONAL_CLAIM_RECOMMENDATION_TABLE = "claim_recommendation"
    RELATIONAL_SERVICE_RECOMMENDATION_TABLE = "service_recommendation"
    RELATIONAL_CONTRACT_MODIFIER_TABLE = "contract_modifier"
    RELATIONAL_CONTRACT_PROVISION_TABLE = "contract_provision"
    RELATIONAL_CLAIM_MODIFIER_TABLE = "claim_modifier"
    RELATIONAL_CLAIM_PROVISION_TABLE = "claim_provision"
    RELATIONAL_CLAIM_SERVICE_MODIFIER_TABLE = "claim_service_modifier"
    RELATIONAL_CLAIM_SERVICE_PROVISION_TABLE = "claim_service_provision"
    RELATIONAL_CARC_TABLE = "carc"
    RELATIONAL_RARC_TABLE = "rarc"
    _RELATIONAL_ID_NAMESPACE = uuid5(NAMESPACE_URL, "service-ai-claim:relational")

    def __init__(
        self,
        data_client: DataServiceClient | None = None,
        relational_data_client: RelationalDataServiceClient | None = None,
    ):
        """Initialize ClaimsManager."""
        self.index_name = "claims"
        self.data = data_client or DataServiceClient()
        self.relational_data = relational_data_client or RelationalDataServiceClient()
        self.logger = setup_logging()
        self.logger.info("ClaimsManager initialized")

    async def close(self) -> None:
        """Close long-lived external clients owned by this manager."""
        await self.data.close()
        await self.relational_data.close()

    async def _is_relational_db_enabled(self, org_id: str | None = None) -> bool:
        """Return whether PostgreSQL mirroring is enabled for claim writes."""
        kwargs = {}
        if org_id:
            kwargs["organization_id"] = org_id
        return await _ff_client.is_enabled(RELATIONAL_DB_FLAG, default=False, **kwargs)

    async def upsert_claim(self, claim: Claim) -> dict:
        """Persist a new healthcare claim to the data service."""
        payload = claim.model_dump(mode="json", exclude_none=True)
        claim_id = payload.get("id")
        org_id = payload.get("organization_id")
        self.logger.info(f"Locating Claim by {org_id} and {claim_id}")
        curr_time = datetime.now(timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ")

        created = False
        is_relational = await self._is_relational_db_enabled(org_id)
        if is_relational:
            doc_id = await self._get_doc_id_by_org_id_and_claim_id(
                org_id, claim_id, backend="postgres"
            )
            if doc_id:
                self.logger.info(f"Relational row found: {doc_id}")
                payload["updated_at"] = curr_time
            else:
                self.logger.info("Relational row not found, creating new")
                payload["created_at"] = curr_time
                payload["updated_at"] = curr_time
                created = True
            await self._upsert_relational_claim(payload)
        else:
            doc_id = await self._get_doc_id_by_org_id_and_claim_id(
                org_id, claim_id, backend="elastic"
            )
            if doc_id:
                self.logger.info(f"Doc found: {doc_id}")
                payload["updated_at"] = curr_time
                payload["updated_at_dt"] = curr_time
                await self.data.update_document(self.index_name, doc_id, payload)
            else:
                self.logger.info("Doc not found, creating new document")
                payload["created_at"] = curr_time
                payload["created_at_dt"] = curr_time
                payload["updated_at"] = curr_time
                payload["updated_at_dt"] = curr_time
                await self.data.create_document(self.index_name, payload)
                created = True

        # Push writes to child indices
        await self._push_claim_services(payload, curr_time)
        await self._push_claim_encounter(payload, curr_time)

        return {"success": True, "created": created}

    async def _push_claim_services(self, claim_payload: dict, curr_time: str) -> None:
        """Push service-line documents to the claim_services index."""
        try:
            claim_id = claim_payload.get("id")
            org_id = claim_payload.get("organization_id")
            services = claim_payload.get("services") or []

            is_relational = await self._is_relational_db_enabled(org_id)
            if is_relational:
                await self._push_relational_claim_services(claim_payload, curr_time)
                return

            if not services:
                return

            existing_docs = await self._get_es_doc_metadata_by_org_id_and_ids(
                self.CLAIM_SERVICES_INDEX,
                org_id,
                [s.get("id") for s in services if s.get("id")],
            )

            docs_to_create = []
            docs_to_update = []
            for service in services:
                service_id = service.get("id")
                if not service_id:
                    continue
                doc = self._build_claim_service_doc(claim_payload, service, curr_time)
                doc_meta = existing_docs.get(service_id)
                if doc_meta:
                    doc_id = doc_meta["_id"]
                    existing_claim_ids = doc_meta["claim_ids"]
                    if claim_id and claim_id not in existing_claim_ids:
                        existing_claim_ids.append(claim_id)
                    doc["claim_ids"] = existing_claim_ids

                    docs_to_update.append({"_id": doc_id, "body": doc})
                else:
                    doc["claim_ids"] = [claim_id] if claim_id else []
                    docs_to_create.append({"body": doc})

            if docs_to_create:
                bulk_result = await self.data.bulk_create(
                    self.CLAIM_SERVICES_INDEX, docs_to_create
                )
                if bulk_result.get("failed"):
                    self.logger.error(
                        "Bulk create to claim_services had failures.",
                        metadata={
                            "claim_id": claim_id,
                            "organization_id": org_id,
                            "failed": bulk_result["failed"],
                            "errors": bulk_result.get("errors"),
                        },
                    )

            if docs_to_update:
                bulk_update_result = await self.data.bulk_update_documents(
                    self.CLAIM_SERVICES_INDEX, docs_to_update
                )
                if bulk_update_result.get("failed"):
                    self.logger.error(
                        "Bulk update to claim_services had failures.",
                        metadata={
                            "claim_id": claim_id,
                            "organization_id": org_id,
                            "failed": bulk_update_result["failed"],
                            "errors": bulk_update_result.get("errors"),
                        },
                    )

            self.logger.info(
                f"Push claim_services complete for claim {claim_id}: "
                f"created={len(docs_to_create)}, updated={len(docs_to_update)}"
            )
        except Exception:
            claim_id = claim_payload.get("id")
            org_id = claim_payload.get("organization_id")
            service_count = len(claim_payload.get("services") or [])
            self.logger.error(
                "Failed to push claim services for "
                f"claim_id={claim_id}, organization_id={org_id}, "
                f"service_count={service_count}.",
                exc_info=True,
            )

    def _build_claim_service_doc(
        self,
        claim_payload: dict,
        service: dict,
        curr_time: str,
    ) -> dict:
        """Transform raw service-line data into an indexable document."""
        service_id = service.get("id")
        claim_id = claim_payload.get("id")
        org_id = claim_payload.get("organization_id")
        adjustments = service.get("adjustments") or []
        carc_codes = []
        rarc_codes = []
        for adj in adjustments:
            carc = adj.get("carc_code")
            rarc = adj.get("rarc_code")
            if carc:
                carc_codes.append(carc)
            if rarc:
                rarc_codes.append(rarc)

        encounter = claim_payload.get("encounter") or {}
        patient = claim_payload.get("patient") or {}
        patient_subset = {
            k: patient[k]
            for k in ("id", "firstname", "middlename", "lastname", "birthdate", "sex")
            if k in patient
        }
        raw_coverage = service.get("coverage") or {}
        coverage_subset = {
            k: raw_coverage[k]
            for k in (
                "coverage_outcome",
                "coverage_reason",
                "policy_plan_id",
                "confidence",
            )
            if k in raw_coverage
        }
        raw_rec = service.get("recommendation") or {}
        rec_subset: dict[str, Any] = {}
        if raw_rec:
            for k in ("created_at", "confidence_score", "summary"):
                if k in raw_rec:
                    rec_subset[k] = raw_rec[k]
            rec_payment = raw_rec.get("payment")
            if rec_payment:
                rec_subset["payment"] = rec_payment
            enhanced_rec = raw_rec.get("enhanced_recommendation")
            if enhanced_rec:
                rec_subset["enhanced_recommendation"] = enhanced_rec

        doc: dict[str, Any] = {
            "id": service_id,
            "claim_id": claim_id,
            "organization_id": org_id,
            "encounter_id": encounter.get("id", ""),
            "patient": patient_subset,
            "patient_name_full": claim_payload.get("patient_name_full", ""),
            "payer": claim_payload.get("payer") or {},
            "claim_status": claim_payload.get("status", ""),
            "appeal_deadline": claim_payload.get("appeal_deadline"),
            "dates": service.get("dates") or {},
            "payment": service.get("payment") or {},
            "procedure": service.get("procedure") or {},
            "diagnosis": service.get("diagnosis") or [],
            "carc_codes": carc_codes,
            "rarc_codes": rarc_codes,
            # Rich denial-code items for this service (with counts/descriptions and
            # the '(unknown)' sentinel; empty for paid services). The
            # denial_code_items.code keyword subfield backs the service denial-codes
            # filter/search/facet through the generic query builder.
            "denial_code_items": _build_denial_code_items([service]),
            "adjustments": adjustments,
            "coverage": coverage_subset,
            "recommendation": rec_subset,
            "created_at": curr_time,
            "updated_at": curr_time,
        }

        source_modified = claim_payload.get("source_modified_at")
        if source_modified:
            doc["source_modified_at"] = source_modified

        # These claim/service fields are optional (may be absent) but NOT nullable
        # in the claim_services schema. Writing an explicit null — e.g. a
        # contractless claim's contract_id/contract_name, a claim with no computed
        # appeal_status, or a service with no line number — makes the read-side
        # validation drop the whole service line from the services list. Omit them
        # when absent so the document validates (matching source_modified_at above).
        optional_fields = (
            ("contract_id", claim_payload.get("contract_id")),
            ("contract_name", claim_payload.get("contract_name")),
            ("appeal_status", claim_payload.get("appeal_status")),
            ("service_line_number", service.get("service_line_number")),
        )
        for key, value in optional_fields:
            if value is not None:
                doc[key] = value

        return doc

    async def _push_claim_encounter(self, claim_payload: dict, curr_time: str) -> None:
        """Push an encounter document to the claim_encounters index."""
        try:
            claim_id = claim_payload.get("id")
            org_id = claim_payload.get("organization_id")
            encounter = claim_payload.get("encounter")

            is_relational = await self._is_relational_db_enabled(org_id)
            if is_relational:
                if encounter and encounter.get("id"):
                    # For relational, we rely on a separate job or view
                    # to compute 'mixed'.
                    # We still upsert the encounter row here.
                    await self._upsert_relational_encounter(claim_payload)
                    self.logger.info(
                        "Push relational claim_encounters complete for "
                        f"claim {claim_id}."
                    )
                return

            if not encounter or not encounter.get("id"):
                self.logger.debug(
                    "No encounter data on claim; skipping encounter push."
                )
                return

            encounter_id = encounter.get("id")
            search_query = {
                "query": {
                    "bool": {
                        "must": [
                            {"term": {"encounter.id": encounter_id}},
                            {"term": {"organization_id": org_id}},
                        ]
                    }
                },
                "_source": ["id", "appeal_status", "denial_code_items"],
            }
            res = await self.data.search_docs(self.index_name, search_query)
            statuses = set()
            # Collect the other claims' denial codes so the encounter exposes the
            # union across all its claims (matching the encounter-detail read path),
            # not just the most recently pushed claim's snapshot.
            other_denial_code_items: list[list[dict]] = []
            for hit in res.get("hits", {}).get("hits", []):
                source = hit.get("_source", {})
                st = source.get("appeal_status")
                if st:
                    statuses.add(st)
                if source.get("id") != claim_id:
                    items = source.get("denial_code_items")
                    if items:
                        other_denial_code_items.append(items)

            curr_status = claim_payload.get("appeal_status")
            if curr_status:
                statuses.add(curr_status)

            if len(statuses) > 1:
                encounter_appeal_status = "mixed"
            elif len(statuses) == 1:
                encounter_appeal_status = list(statuses)[0]
            else:
                encounter_appeal_status = "created"

            doc = self._build_claim_encounter_doc(
                claim_payload, curr_time, encounter_appeal_status
            )

            # Union this claim's denial codes with the encounter's other claims so
            # the encounter-level denial_code_items (and the denial_code_items.code
            # filter/facet) reflect every claim, summing counts per code.
            encounter_denial_code_items = _merge_denial_code_items(
                [claim_payload.get("denial_code_items") or [], *other_denial_code_items]
            )
            if encounter_denial_code_items:
                doc["denial_code_items"] = encounter_denial_code_items
            else:
                doc.pop("denial_code_items", None)

            existing_docs = await self._get_es_doc_metadata_by_org_id_and_ids(
                self.CLAIM_ENCOUNTERS_INDEX, org_id, [encounter_id]
            )
            doc_meta = existing_docs.get(encounter_id)

            if doc_meta:
                doc_id = doc_meta["_id"]
                existing_claim_ids = doc_meta["claim_ids"]
                if claim_id and claim_id not in existing_claim_ids:
                    existing_claim_ids.append(claim_id)
                doc["claim_ids"] = existing_claim_ids

                await self.data.update_document(
                    self.CLAIM_ENCOUNTERS_INDEX, doc_id, doc
                )
            else:
                doc["claim_ids"] = [claim_id] if claim_id else []
                await self.data.create_document(self.CLAIM_ENCOUNTERS_INDEX, doc)

            self.logger.info(f"Push claim_encounters complete for claim {claim_id}.")
        except Exception:
            claim_id = claim_payload.get("id")
            encounter_id = (claim_payload.get("encounter") or {}).get("id")
            self.logger.error(
                "Failed to push claim encounter for "
                f"claim_id={claim_id}, encounter_id={encounter_id}.",
                exc_info=True,
            )

    def _build_claim_encounter_doc(
        self,
        claim_payload: dict,
        curr_time: str,
        encounter_appeal_status: str | None = None,
    ) -> dict:
        """Build a denormalized claim_encounters document from claim data."""
        encounter = claim_payload.get("encounter") or {}
        claim_id = claim_payload.get("id", "")
        encounter_id = encounter.get("id", "")
        services = claim_payload.get("services") or []

        service_totals: dict[str, float] = {
            "billed_amount": 0.0,
            "allowed_amount": 0.0,
            "paid_amount": 0.0,
            "denied_amount": 0.0,
            "potential_amount": 0.0,
        }
        for svc in services:
            payment = svc.get("payment") or {}
            for key in service_totals:
                service_totals[key] += payment.get(key, 0.0) or 0.0

        claim_totals = claim_payload.get("service_totals")
        if claim_totals:
            service_totals = claim_totals

        doc: dict[str, Any] = {
            "id": encounter_id,
            "claim_id": claim_id,
            "organization_id": claim_payload.get("organization_id", ""),
            "patient": claim_payload.get("patient") or {},
            "patient_name_full": claim_payload.get("patient_name_full", ""),
            "payer": claim_payload.get("payer") or {},
            "provider": claim_payload.get("provider") or {},
            "claim_status": claim_payload.get("status", ""),
            "service_count": len(services),
            "service_totals": service_totals,
            "created_at": curr_time,
            "updated_at": curr_time,
        }
        if encounter.get("checkin"):
            doc["checkin"] = encounter["checkin"]
        if encounter.get("checkout"):
            doc["checkout"] = encounter["checkout"]

        source_modified = claim_payload.get("source_modified_at")
        if source_modified:
            doc["source_modified_at"] = source_modified

        for field in (
            "contract_id",
            "contract_name",
            "appeal_deadline",
            "denied_services_count",
            "denial_code_items",
        ):
            if field in claim_payload:
                doc[field] = claim_payload[field]

        if encounter_appeal_status:
            doc["appeal_status"] = encounter_appeal_status
        elif "appeal_status" in claim_payload:
            doc["appeal_status"] = claim_payload["appeal_status"]

        return doc

    @classmethod
    def _relational_id(cls, table: str, source_id: Any) -> str | None:
        """Return a PostgreSQL-compatible stable UUID for an incoming source ID."""
        if source_id in (None, ""):
            return None
        source = str(source_id)
        try:
            return str(UUID(source))
        except ValueError:
            return str(uuid5(cls._RELATIONAL_ID_NAMESPACE, f"{table}:{source}"))

    @staticmethod
    def _first_present(*values: Any) -> Any:
        """Return the first non-empty value from a list of candidates."""
        for value in values:
            if value not in (None, ""):
                return value
        return None

    @staticmethod
    def _date_part(value: Any) -> Any:
        """Return an ISO date string from an ISO date/datetime string."""
        if isinstance(value, str) and len(value) >= 10:
            return value[:10]
        return value

    @staticmethod
    def _amounts(payment: dict | None) -> dict[str, Any]:
        """Extract relational monetary fields from a payment object."""
        payment = payment or {}
        return {
            "billed_amount": payment.get("billed_amount"),
            "allowed_amount": payment.get("allowed_amount"),
            "paid_amount": payment.get("paid_amount"),
            "denied_amount": payment.get("denied_amount"),
            "potential_amount": payment.get("potential_amount"),
        }

    def _claim_amounts(self, claim_payload: dict) -> dict[str, Any]:
        """Return claim-level payment totals for relational persistence."""
        if claim_payload.get("service_totals"):
            return self._amounts(claim_payload["service_totals"])

        totals = {
            "billed_amount": 0.0,
            "allowed_amount": 0.0,
            "paid_amount": 0.0,
            "denied_amount": 0.0,
            "potential_amount": 0.0,
        }
        for service in claim_payload.get("services") or []:
            payment = service.get("payment") or {}
            for key in totals:
                totals[key] += payment.get(key, 0.0) or 0.0
        return totals

    async def _get_relational_row_by_id(self, table: str, row_id: str) -> dict | None:
        """Fetch a relational row by ID, returning None for 404."""
        try:
            return await self.relational_data.get_row(table, row_id)
        except HTTPStatusError as exc:
            if exc.response.status_code == 404:
                return None
            raise

    async def _ensure_relational_organization(self, org_id: Any) -> str | None:
        """Ensure a PostgreSQL organization row exists for the claim owner."""
        relational_org_id = self._relational_id(
            self.RELATIONAL_ORGANIZATION_TABLE, org_id
        )
        if relational_org_id is None:
            return None
        if await self._get_relational_row_by_id(
            self.RELATIONAL_ORGANIZATION_TABLE, relational_org_id
        ):
            return relational_org_id

        await self.relational_data.upsert_row(
            self.RELATIONAL_ORGANIZATION_TABLE,
            relational_org_id,
            {"name": str(org_id), "status": "active"},
        )
        return relational_org_id

    async def _upsert_relational_encounter(self, claim_payload: dict) -> str | None:
        """Upsert the normalized encounter row for a claim payload."""
        encounter = claim_payload.get("encounter") or {}
        encounter_id = self._relational_id(
            self.RELATIONAL_ENCOUNTER_TABLE, encounter.get("id")
        )
        if encounter_id is None:
            return None
        await self.relational_data.upsert_row(
            self.RELATIONAL_ENCOUNTER_TABLE,
            encounter_id,
            {
                "checkin": encounter.get("checkin"),
                "checkout": encounter.get("checkout"),
            },
        )
        return encounter_id

    async def _upsert_relational_patient(self, claim_payload: dict) -> str | None:
        """Upsert the normalized patient row for a claim payload."""
        patient = claim_payload.get("patient") or {}
        patient_id = self._relational_id(
            self.RELATIONAL_PATIENT_TABLE, patient.get("id")
        )
        if patient_id is None:
            return None
        await self.relational_data.upsert_row(
            self.RELATIONAL_PATIENT_TABLE,
            patient_id,
            {
                "firstname": patient.get("firstname"),
                "middlename": patient.get("middlename"),
                "lastname": patient.get("lastname"),
                "birthdate": patient.get("birthdate"),
                "address": patient.get("address"),
                "city": patient.get("city"),
                "country": patient.get("country"),
                "sex": patient.get("sex"),
            },
        )
        return patient_id

    async def _upsert_relational_provider(self, claim_payload: dict) -> str | None:
        """Upsert the normalized provider row for a claim payload."""
        provider = claim_payload.get("provider") or {}
        npi = provider.get("npi")
        if not npi:
            return None
        provider_id = self._relational_id(
            self.RELATIONAL_PROVIDER_TABLE,
            self._first_present(provider.get("id"), npi),
        )
        await self.relational_data.upsert_row(
            self.RELATIONAL_PROVIDER_TABLE,
            provider_id,
            {
                "npi": npi,
                "firstname": provider.get("firstname"),
                "middlename": provider.get("middlename"),
                "lastname": provider.get("lastname"),
            },
        )
        return provider_id

    async def _upsert_relational_payer(self, claim_payload: dict) -> str | None:
        """Upsert the normalized payer row for a claim payload."""
        payer = claim_payload.get("payer") or {}
        payer_source_id = self._first_present(payer.get("id"), payer.get("name"))
        payer_id = self._relational_id(self.RELATIONAL_PAYER_TABLE, payer_source_id)
        if payer_id is None:
            return None
        await self.relational_data.upsert_row(
            self.RELATIONAL_PAYER_TABLE,
            payer_id,
            {"name": payer.get("name")},
        )
        return payer_id

    async def _upsert_relational_claim_recommendation(
        self, claim_payload: dict, claim_id: str
    ) -> None:
        """Upsert the normalized claim recommendation row when present."""
        recommendation = claim_payload.get("recommendation") or {}
        if not recommendation:
            return
        recommendation_id = self._relational_id(
            self.RELATIONAL_CLAIM_RECOMMENDATION_TABLE, claim_id
        )
        await self.relational_data.upsert_row(
            self.RELATIONAL_CLAIM_RECOMMENDATION_TABLE,
            recommendation_id,
            {
                "claim_id": claim_id,
                "version": recommendation.get("version"),
                "created_at": recommendation.get("created_at"),
                "confidence_score": recommendation.get("confidence_score"),
                "x12_837": recommendation.get("x12_837"),
                "summary": recommendation.get("summary"),
            },
        )

    def _contract_item_id(
        self, table: str, contract_id: str | None, item: dict
    ) -> str | None:
        external_id = item.get("id")
        if not external_id:
            return None
        return self._relational_id(table, f"{contract_id or ''}:{external_id}")

    async def _upsert_relational_contract_associations(
        self,
        *,
        parent_id: str,
        contract_id: str | None,
        items: list[dict] | None,
        reference_table: str,
        association_table: str,
        parent_field: str,
        reference_field: str,
    ) -> None:
        """Replace one parent's contract modifier/provision associations."""
        await self._delete_relational_rows_by_filter(
            association_table,
            [{"field": parent_field, "operator": "eq", "value": parent_id}],
        )

        for item in items or []:
            if not isinstance(item, dict):
                continue
            reference_id = self._contract_item_id(reference_table, contract_id, item)
            if reference_id is None:
                continue
            await self.relational_data.upsert_row(
                reference_table,
                reference_id,
                {
                    "external_id": item.get("id"),
                    "contract_id": contract_id,
                    "name": item.get("name"),
                },
            )

            association_id = self._relational_id(
                association_table, f"{parent_id}:{reference_id}"
            )
            await self.relational_data.upsert_row(
                association_table,
                association_id,
                {
                    parent_field: parent_id,
                    reference_field: reference_id,
                },
            )

    async def _upsert_relational_claim_contract_associations(
        self, claim_payload: dict, claim_id: str
    ) -> None:
        contract_id = claim_payload.get("contract_id")
        if "modifiers" in claim_payload:
            await self._upsert_relational_contract_associations(
                parent_id=claim_id,
                contract_id=contract_id,
                items=claim_payload.get("modifiers"),
                reference_table=self.RELATIONAL_CONTRACT_MODIFIER_TABLE,
                association_table=self.RELATIONAL_CLAIM_MODIFIER_TABLE,
                parent_field="claim_id",
                reference_field="modifier_id",
            )
        if "provisions" in claim_payload:
            await self._upsert_relational_contract_associations(
                parent_id=claim_id,
                contract_id=contract_id,
                items=claim_payload.get("provisions"),
                reference_table=self.RELATIONAL_CONTRACT_PROVISION_TABLE,
                association_table=self.RELATIONAL_CLAIM_PROVISION_TABLE,
                parent_field="claim_id",
                reference_field="provision_id",
            )

    async def _upsert_relational_service_contract_associations(
        self, claim_payload: dict, claim_service_id: str, service: dict
    ) -> None:
        contract_id = self._first_present(
            service.get("contract_id"), claim_payload.get("contract_id")
        )
        if "modifiers" in service:
            await self._upsert_relational_contract_associations(
                parent_id=claim_service_id,
                contract_id=contract_id,
                items=service.get("modifiers"),
                reference_table=self.RELATIONAL_CONTRACT_MODIFIER_TABLE,
                association_table=self.RELATIONAL_CLAIM_SERVICE_MODIFIER_TABLE,
                parent_field="claim_service_id",
                reference_field="modifier_id",
            )
        if "provisions" in service:
            await self._upsert_relational_contract_associations(
                parent_id=claim_service_id,
                contract_id=contract_id,
                items=service.get("provisions"),
                reference_table=self.RELATIONAL_CONTRACT_PROVISION_TABLE,
                association_table=self.RELATIONAL_CLAIM_SERVICE_PROVISION_TABLE,
                parent_field="claim_service_id",
                reference_field="provision_id",
            )

    async def _upsert_relational_claim(self, claim_payload: dict) -> None:
        """Upsert normalized claim data to service-ai-relational-data."""
        claim_id = self._relational_id(
            self.RELATIONAL_CLAIM_TABLE, claim_payload.get("id")
        )
        if claim_id is None:
            raise ValueError("Claim id is required for relational persistence")

        organization_id = await self._ensure_relational_organization(
            claim_payload.get("organization_id")
        )
        encounter_id = await self._upsert_relational_encounter(claim_payload)
        patient_id = await self._upsert_relational_patient(claim_payload)
        provider_id = await self._upsert_relational_provider(claim_payload)
        payer_id = await self._upsert_relational_payer(claim_payload)
        execution_id = self._relational_id(
            "execution", claim_payload.get("execution_id")
        )

        data = {
            "encounter_id": encounter_id,
            "patient_id": patient_id,
            "provider_id": provider_id,
            "payer_id": payer_id,
            "organization_id": organization_id,
            "execution_id": execution_id,
            "status": claim_payload.get("status"),
            "summary": claim_payload.get("summary"),
            "source_claim_guid": claim_payload.get("source_claim_guid"),
            "write_off_ratio": claim_payload.get("write_off_ratio"),
            "accounts_receivable": claim_payload.get("accounts_receivable"),
            "revenue_recollection_rate": claim_payload.get("revenue_recollection_rate"),
            "potential_revenue_rate": claim_payload.get("potential_revenue_rate"),
            "contract_id": claim_payload.get("contract_id"),
            "contract_name": claim_payload.get("contract_name"),
            "appeal_deadline": claim_payload.get("appeal_deadline"),
            "appeal_status": claim_payload.get("appeal_status"),
            "denied_services_count": claim_payload.get("denied_services_count"),
            "services_count": claim_payload.get("services_count"),
            "tags": claim_payload.get("tags"),
            "denial_code_items": claim_payload.get("denial_code_items"),
            "created_at": claim_payload.get("created_at"),
            "updated_at": claim_payload.get("updated_at"),
            "source_created_at": claim_payload.get("source_created_at"),
            "source_modified_at": claim_payload.get("source_modified_at"),
        }
        data.update(self._claim_amounts(claim_payload))

        await self.relational_data.upsert_row(
            self.RELATIONAL_CLAIM_TABLE, claim_id, data
        )
        await self._upsert_relational_claim_recommendation(claim_payload, claim_id)
        await self._upsert_relational_claim_contract_associations(
            claim_payload, claim_id
        )

    async def _delete_relational_rows_by_filter(
        self, table: str, filters: list[dict]
    ) -> None:
        """Delete rows from a relational table using a query-table lookup."""
        page = await self.relational_data.query_table(
            table,
            filters=filters,
            page=1,
            page_size=1000,
            select=["id"],
        )
        for row in page.get("items", []):
            await self.relational_data.delete_row(table, row["id"])

    async def _upsert_relational_code(
        self, table: str, code: str | None, description: str | None = None
    ) -> str | None:
        """Upsert a CARC/RARC code row and return its relational ID."""
        if not code:
            return None
        code_id = self._relational_id(table, code)
        await self.relational_data.upsert_row(
            table,
            code_id,
            {"code": code, "description": description},
        )
        return code_id

    async def _upsert_relational_service_children(
        self, claim_service_id: str, service: dict
    ) -> None:
        """Persist normalized detail rows owned by one claim service row."""
        for index, adjustment in enumerate(service.get("adjustments") or []):
            carc_id = await self._upsert_relational_code(
                self.RELATIONAL_CARC_TABLE,
                adjustment.get("carc_code"),
                adjustment.get("carc_description"),
            )
            rarc_id = await self._upsert_relational_code(
                self.RELATIONAL_RARC_TABLE,
                adjustment.get("rarc_code"),
                adjustment.get("rarc_description"),
            )
            adjustment_id = self._relational_id(
                self.RELATIONAL_SERVICE_ADJUSTMENT_TABLE,
                f"{claim_service_id}:{index}",
            )
            await self.relational_data.upsert_row(
                self.RELATIONAL_SERVICE_ADJUSTMENT_TABLE,
                adjustment_id,
                {
                    "claim_service_id": claim_service_id,
                    "nature": adjustment.get("nature"),
                    "type": adjustment.get("type"),
                    "amount": adjustment.get("amount"),
                    "created_at": adjustment.get("created_at"),
                    "carc_id": carc_id,
                    "rarc_id": rarc_id,
                    "description": adjustment.get("description"),
                },
            )

        for index, diagnosis in enumerate(service.get("diagnosis") or []):
            diagnosis_id = self._relational_id(
                self.RELATIONAL_SERVICE_DIAGNOSIS_TABLE,
                f"{claim_service_id}:{index}",
            )
            await self.relational_data.upsert_row(
                self.RELATIONAL_SERVICE_DIAGNOSIS_TABLE,
                diagnosis_id,
                {
                    "claim_service_id": claim_service_id,
                    "diagnosis_code": self._first_present(
                        diagnosis.get("value"), diagnosis.get("code")
                    ),
                    "pointer_position": diagnosis.get("pointer_position"),
                },
            )

        coverage = service.get("coverage") or {}
        if coverage:
            coverage_id = self._relational_id(
                self.RELATIONAL_SERVICE_COVERAGE_TABLE, claim_service_id
            )
            await self.relational_data.upsert_row(
                self.RELATIONAL_SERVICE_COVERAGE_TABLE,
                coverage_id,
                {
                    "claim_service_id": claim_service_id,
                    "coverage_outcome": coverage.get("coverage_outcome"),
                    "coverage_reason": coverage.get("coverage_reason"),
                    "policy_plan_id": coverage.get("policy_plan_id"),
                    "confidence": coverage.get("confidence"),
                    "cpt_supported": coverage.get("cpt_supported"),
                    "dx_supported_any": coverage.get("dx_supported_any"),
                    "matched_dx_codes": coverage.get("matched_dx_codes"),
                    "policy_icd10_count": coverage.get("policy_icd10_count"),
                    "dx_suggestions": coverage.get("dx_suggestions"),
                },
            )

        recommendation = service.get("recommendation") or {}
        if recommendation:
            recommendation_id = self._relational_id(
                self.RELATIONAL_SERVICE_RECOMMENDATION_TABLE, claim_service_id
            )
            await self.relational_data.upsert_row(
                self.RELATIONAL_SERVICE_RECOMMENDATION_TABLE,
                recommendation_id,
                {
                    "claim_service_id": claim_service_id,
                    "version": recommendation.get("version"),
                    "created_at": recommendation.get("created_at"),
                    "confidence_score": recommendation.get("confidence_score"),
                    "summary": recommendation.get("summary"),
                },
            )

    async def _push_relational_claim_services(
        self, claim_payload: dict, curr_time: str
    ) -> None:
        """Replace normalized claim service rows for a claim."""
        claim_id = self._relational_id(
            self.RELATIONAL_CLAIM_TABLE, claim_payload.get("id")
        )
        if claim_id is None:
            return

        await self._delete_relational_rows_by_filter(
            self.RELATIONAL_CLAIM_SERVICE_TABLE,
            [{"field": "claim_id", "operator": "eq", "value": claim_id}],
        )

        for index, service in enumerate(claim_payload.get("services") or []):
            service_source_id = self._first_present(
                service.get("id"), f"{claim_id}:{index}"
            )
            claim_service_id = self._relational_id(
                self.RELATIONAL_CLAIM_SERVICE_TABLE, service_source_id
            )
            procedure = service.get("procedure") or {}
            dates = service.get("dates") or {}
            data = {
                "claim_id": claim_id,
                "procedure_code": procedure.get("value"),
                "procedure_type": procedure.get("type"),
                "procedure_description": procedure.get("description"),
                "service_from": self._date_part(dates.get("start")),
                "service_to": self._date_part(dates.get("end")),
            }
            data.update(self._amounts(service.get("payment")))
            await self.relational_data.upsert_row(
                self.RELATIONAL_CLAIM_SERVICE_TABLE, claim_service_id, data
            )
            await self._upsert_relational_service_children(claim_service_id, service)
            await self._upsert_relational_service_contract_associations(
                claim_payload, claim_service_id, service
            )

        self.logger.info(
            "Push relational claim_service complete for claim %s at %s.",
            claim_payload.get("id"),
            curr_time,
        )

    async def _get_doc_id_by_org_id_and_claim_id(
        self,
        org_id: str,
        claim_id: str,
        backend: str = "elastic",
    ) -> str | None:
        """Retrieve the document ID for a claim based on org ID and claim ID."""
        if backend in {"postgres", "relational"}:
            relational_claim_id = self._relational_id(
                self.RELATIONAL_CLAIM_TABLE, claim_id
            )
            relational_org_id = self._relational_id(
                self.RELATIONAL_ORGANIZATION_TABLE, org_id
            )
            if not relational_claim_id or not relational_org_id:
                return None
            result = await self.relational_data.query_table(
                self.RELATIONAL_CLAIM_TABLE,
                filters=[
                    {"field": "id", "operator": "eq", "value": relational_claim_id},
                    {
                        "field": "organization_id",
                        "operator": "eq",
                        "value": relational_org_id,
                    },
                ],
                page=1,
                page_size=1,
                select=["id"],
            )
            rows = result.get("items", [])
            if not rows:
                self.logger.warning(
                    "No PostgreSQL document found for "
                    f"org_id={org_id} and claim_id={claim_id}"
                )
                return None
            return rows[0]["id"]

        query = {
            "query": {
                "bool": {
                    "must": [
                        {"term": {"id": claim_id}},
                        {"term": {"organization_id": org_id}},
                    ]
                }
            }
        }

        result = await self.data.search_docs(self.index_name, query)
        result_docs = result.get("hits", {}).get("hits", [])

        if not result_docs:
            self.logger.warning(
                f"No document found for org_id={org_id} and claim_id={claim_id}"
            )
            return None

        doc_id = result_docs[0]["_id"]
        self.logger.debug(f"Found document ID: {doc_id}")
        return doc_id

    async def _get_es_doc_metadata_by_org_id_and_ids(
        self, index_name: str, org_id: str, id_values: list[str]
    ) -> dict[str, dict]:
        """Retrieve document metadata for multiple records based on org ID and IDs."""
        if not id_values:
            return {}
        query = {
            "query": {
                "bool": {
                    "must": [
                        {"terms": {"id": id_values}},
                        {"term": {"organization_id": org_id}},
                    ]
                }
            },
            "_source": ["id", "claim_ids", "claim_id"],
            "size": len(id_values),
        }
        result = await self.data.search_docs(index_name, query)
        result_docs = result.get("hits", {}).get("hits", [])

        metadata = {}
        for doc in result_docs:
            source = doc.get("_source", {})
            if "id" not in source:
                continue
            claim_ids = source.get("claim_ids")
            if not claim_ids:
                old_claim = source.get("claim_id")
                claim_ids = [old_claim] if old_claim else []
            metadata[source["id"]] = {"_id": doc["_id"], "claim_ids": claim_ids}
        return metadata

    async def create_claim_note(
        self, claim_identifier: str, note_request: CreateNoteRequest
    ) -> CreateNoteResponse:
        """Create a new note for a claim via direct SQL execution."""
        try:
            # Get connection configuration from connection service using connection_id
            connection_id = note_request.connection_id

            self.logger.info(
                f"Creating note for claim identifier: {claim_identifier} "
                f"using connection ID: {connection_id}"
            )

            ehr_vendor_id = await self._get_ehr_vendor_id_for_connection(connection_id)
            if ehr_vendor_id in UNSUPPORTED_NOTE_EHR_VENDOR_IDS:
                self.logger.warning(
                    "Claim note creation is not supported for EHR vendor: "
                    f"{ehr_vendor_id}"
                )
                raise HTTPException(
                    status_code=400,
                    detail=(
                        "Claim note creation is not supported for "
                        f"{ehr_vendor_id} connections"
                    ),
                )

            # Fetch connection config from connections service
            connection_config = await self._get_connection_config(connection_id)

            self.logger.debug(
                f"Retrieved connection config for: {connection_config.host}"
            )

            # Get the actual enc_id from the claims table using claim_nbr
            enc_id = await self.get_claim_enc_id(claim_identifier, connection_config)

            if not enc_id:
                self.logger.error(
                    f"Claim with identifier '{claim_identifier}' not found in database"
                )
                raise HTTPException(
                    status_code=404,
                    detail=f"Claim with identifier '{claim_identifier}' not found",
                )

            # Use the note_content directly
            note_content = note_request.note_content

            # Prepare the values for insertion
            values = self._prepare_note_values(enc_id, note_content)

            # Execute the SQL insert
            await self._insert_encounter_note(values, connection_config)

            self.logger.info(
                f"Successfully created note for claim identifier: {claim_identifier}"
            )

            # Return response
            return CreateNoteResponse(
                success=True,
                message="Note created successfully",
            )

        except HTTPException:
            # Re-raise HTTP exceptions as-is
            raise
        except (OperationalError, DBAPIError, pyodbc.Error, ConnectionError) as e:
            # Handle database connection errors specifically
            self.logger.error(
                "Database connection error creating note for "
                f"claim {claim_identifier}: {str(e)}",
                exc_info=True,
            )
            raise HTTPException(
                status_code=503,
                detail="Database connection unavailable. Please try again later.",
            ) from e
        except ValueError as e:
            self.logger.error(
                f"Invalid data format for claim {claim_identifier}: {str(e)}",
                exc_info=True,
            )
            raise HTTPException(status_code=400, detail=str(e)) from e
        except Exception as e:
            self.logger.error(
                "Unexpected error in create_claim_note for "
                f"claim {claim_identifier}: {str(e)}",
                exc_info=True,
            )
            raise HTTPException(status_code=500, detail="Internal server error") from e

    async def _get_ehr_vendor_id_for_connection(self, connection_id: str) -> str | None:
        """Return the organization EHR vendor for a connection, if available."""
        query = {
            "query": {
                "bool": {
                    "must": [
                        {"term": {"connection_id": connection_id}},
                    ]
                }
            },
            "_source": ["ehr_vendor_id"],
            "size": 1,
        }
        response = await self.data.search_docs("organizations", query)
        hits = response.get("hits", {}).get("hits", [])
        if not hits:
            self.logger.info(
                "No organization found for connection ID: %s",
                connection_id,
            )
            return None

        source = hits[0].get("_source", {})
        ehr_vendor_id = source.get("ehr_vendor_id")
        if not isinstance(ehr_vendor_id, str) or not ehr_vendor_id.strip():
            return None
        return ehr_vendor_id.strip().lower()

    async def _get_connection_config(
        self, connection_id: str
    ) -> DatabaseConnectionConfig:
        """Get database connection configuration from connections service."""
        connections_service = ConnectionsServiceClient()
        try:
            connection_data = await connections_service.get_connection(connection_id)

            # Map the connection service response to DatabaseConnectionConfig
            config_data = connection_data["config"]
            return DatabaseConnectionConfig(
                host=config_data["host"],
                port=config_data["port"],
                user=config_data["user"],
                password=config_data["password"],
                database=config_data["database"],
                type=connection_data["type"],
            )

        except HTTPException as he:
            # Re-raise HTTP exceptions from connections service
            self.logger.error(
                f"Failed to get connection config for ID {connection_id}: {he.detail}"
            )
            raise
        except HTTPStatusError as he:
            status_code = he.response.status_code
            detail = self._connection_service_error_detail(he)
            self.logger.error(
                "Connections service returned HTTP %s for connection ID %s: %s",
                status_code,
                connection_id,
                detail,
            )
            raise HTTPException(status_code=status_code, detail=detail) from he
        except Exception as e:
            self.logger.error(
                "Unexpected error getting connection config for ID "
                f"{connection_id}: {str(e)}",
                exc_info=True,
            )
            raise HTTPException(
                status_code=503,
                detail="Connections service unavailable. Please try again later.",
            ) from e
        finally:
            await connections_service.close()

    @staticmethod
    def _connection_service_error_detail(error: HTTPStatusError):
        """Extract a useful error detail from a connections-service response."""
        try:
            payload = error.response.json()
        except ValueError:
            return error.response.text or "Connections service request failed"

        if isinstance(payload, dict) and "detail" in payload:
            return payload["detail"]
        return payload

    async def get_claim_enc_id(
        self, claim_identifier: str, connection_config: DatabaseConnectionConfig
    ) -> str | None:
        """Get the enc_id of a claim from the claims table using claim_nbr."""
        try:
            config_dict = connection_config.model_dump()

            self.logger.info(
                f"Attempting to connect to database: {config_dict['host']}:"
                f"{config_dict['port']}, database: {config_dict['database']}, "
                f"user: {config_dict['user']}"
            )

            async with SQLConnectionProvider(config_dict) as db:
                query_conditions = [
                    {
                        "field": "claim_id_nbr",
                        "condition": "equals",
                        "value": claim_identifier,
                    },
                    {
                        "field": "patient_control_nbr",
                        "condition": "equals",
                        "value": claim_identifier,
                    },
                    {
                        "field": "patient_last_name",
                        "condition": "equals",
                        "value": claim_identifier,
                    },
                ]

                for condition in query_conditions:
                    try:
                        self.logger.info(
                            f"Querying claims table with condition: {condition}"
                        )

                        result = await db.query(
                            from_table="dbo.claims",
                            select_fields=["enc_id"],
                            where=condition,
                            limit=1,
                        )

                        self.logger.debug(f"Query result: {result}")

                        if result and len(result) > 0 and result[0].get("enc_id"):
                            enc_id = str(result[0]["enc_id"])
                            log_msg = f"Found enc_id: {enc_id} for claim identifier"
                            self.logger.info(f"{log_msg}: {claim_identifier}")
                            return enc_id
                        else:
                            self.logger.warning(
                                f"No results found for condition: {condition}"
                            )

                    except Exception as e:
                        self.logger.warning(
                            f"Query failed with condition {condition}: {str(e)}"
                        )
                        continue

                self.logger.warning(
                    f"Claim not found with any identifier: {claim_identifier}"
                )
                return None

        except (OperationalError, DBAPIError, pyodbc.Error, ConnectionError) as e:
            self.logger.error(
                "Database connection error for identifier "
                f"{claim_identifier}: {str(e)}",
                exc_info=True,
            )
            return None
        except Exception as e:
            self.logger.error(
                "Unexpected error getting claim enc_id for identifier "
                f"{claim_identifier}: {str(e)}",
                exc_info=True,
            )
            return None

    def _prepare_note_values(self, enc_id: str, note_content) -> dict:
        """Prepare the values for the note insertion."""
        # Convert string IDs to integers with fallback values
        try:
            created_by = int(note_content.created_by)
        except (ValueError, TypeError):
            created_by = 0  # Default fallback value

        try:
            modified_by = int(note_content.modified_by)
        except (ValueError, TypeError):
            modified_by = 0  # Default fallback value

        try:
            lockout_user_id = (
                int(note_content.lockout_user_id)
                if note_content.lockout_user_id
                else None
            )
        except (ValueError, TypeError):
            lockout_user_id = None

        values = {
            "practice_id": note_content.practice_id,
            "enc_id": enc_id,  # Use the enc_id from the claims table
            "create_timestamp": note_content.create_timestamp,
            "subject": note_content.subject,
            "textdata": note_content.text,
            "description": note_content.description,
            "person_id": note_content.person_id,
            "delete_ind": note_content.delete_ind,
            "created_by": created_by,
            "modified_by": modified_by,
            "modify_timestamp": note_content.modify_timestamp,
            "lockout_user_id": lockout_user_id,
            "lockout_ind": note_content.lockout_ind,
            "create_timestamp_tz": note_content.create_timestamp_tz,
            "modify_timestamp_tz": note_content.modify_timestamp_tz,
        }

        self.logger.debug(f"Prepared note values: {values}")
        return values

    async def _insert_encounter_note(
        self, values: dict, connection_config: DatabaseConnectionConfig
    ) -> Any:
        """Execute insert using SQLConnectionProvider's insert method."""
        config_dict = connection_config.model_dump()

        try:
            async with SQLConnectionProvider(config_dict) as db:
                result = await db.insert(
                    into_table="dbo.encounter_notes", values=values
                )
                self.logger.info(f"Insert result: {result}")
                return result

        except Exception as e:
            # Check if it's an integrity error first
            if hasattr(e, "args") and len(e.args) > 0:
                error_str = str(e.args[0])
                if "2627" in error_str or "PRIMARY KEY constraint" in error_str:
                    self.logger.error(f"Duplicate note found: {str(e)}")
                    raise HTTPException(
                        status_code=409,
                        detail=(
                            "A note with these details already exists. "
                            "Please use a unique timestamp."
                        ),
                    ) from e

            # Then check for connection errors
            if isinstance(e, (OperationalError, DBAPIError, ConnectionError)):
                self.logger.error(f"Database connection error: {str(e)}")
                raise HTTPException(
                    status_code=503, detail="Database connection unavailable"
                ) from e

            # Then check for other pyodbc errors
            if isinstance(e, pyodbc.Error):
                self.logger.error(f"Database error: {str(e)}")
                raise HTTPException(
                    status_code=500, detail="Database operation failed"
                ) from e

            # Default case
            self.logger.error(f"Unexpected error: {str(e)}")
            raise HTTPException(status_code=500, detail="Internal server error") from e
