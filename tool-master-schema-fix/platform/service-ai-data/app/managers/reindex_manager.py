"""Manager for Reindexing new mapping services."""

import copy
import json
import re
from datetime import datetime, timezone
from pathlib import Path

from deepdiff import DeepDiff
from elasticsearch import BadRequestError
from library_ai_feature_flags import FeatureFlagClient
from library_ai_logging.logging_config import setup_logging

from app.core.config import settings
from app.managers.data_manager import DataManager
from app.services.elastic_service import ElasticService

# Defaults that Elasticsearch applies implicitly for date fields
_DEFAULT_DATE_FORMATS = {
    "strict_date_optional_time||epoch_millis",
    "date_optional_time",  # legacy alias still seen in some clusters
}


class ReindexManager:
    """Handles reindexing an index when mappings have changed."""

    def __init__(
        self,
        es_service: ElasticService,
        index_name: str,
        mappings_dir: Path | None = None,
        data_manager: DataManager = None,
        environment: str = "dev-env",
    ):
        """Initialize the ReindexManager with the given resources root."""
        self.es = es_service
        self.logger = setup_logging()
        self.index_name = index_name
        self.data_manager = data_manager
        self.environment = environment
        self._ff_client = FeatureFlagClient(
            base_url=settings.FEATURE_FLAG_SERVICE_URL,
            service_name=settings.SERVICE_NAME,
            environment=environment,
        )

        # Search for mapping file in both dynamic and static folders
        base_mappings_dir = (
            mappings_dir
            or Path(__file__).resolve().parents[1] / "resources" / "mappings"
        )

        # Try dynamic folder first, then static folder
        dynamic_file = base_mappings_dir / "dynamic" / f"{index_name}.json"
        static_file = base_mappings_dir / "static" / f"{index_name}.json"

        if dynamic_file.exists():
            self.mapping_file = dynamic_file
        elif static_file.exists():
            self.mapping_file = static_file
        else:
            # Fallback to old behavior for backwards compatibility
            self.mapping_file = base_mappings_dir / f"{index_name}.json"

    async def run(self) -> None:
        """Run the reindexing tasks with optional claim_processing reset."""
        nuke_result = await self._handle_claims_nuke()
        self.logger.info(f"Nuking applicable indices handled: {nuke_result}")
        exists = await self.es.index_exists(self.index_name)
        if not exists:
            self.logger.info(
                f"Index '{self.index_name}' does not exist. Skipping reindex."
            )
            return

        self.logger.info(f"Getting mapping for {self.index_name}")
        full_mapping = await self.es.get_mapping(self.index_name)

        # Prepare mappings in a comparable, normalized shape
        current_canon = self._canonicalize_mapping(full_mapping)
        target_raw = self._load_target_mapping()
        target_canon = self._canonicalize_mapping(target_raw)

        # Prune dynamic-only extras from the *current* (live) mapping
        current_pruned = self._prune_dynamic_extras(current_canon, target_canon)

        self.logger.info(
            f"Checking differences in mappings from {self.index_name} "
            f"elastic index compared to {self.index_name} mappings file."
        )

        diff = DeepDiff(current_pruned, target_canon, ignore_order=True)

        added_fields = []
        if "dictionary_item_added" in diff:
            for item in diff["dictionary_item_added"]:
                m = re.search(r"root\['properties'\]\['([^']+)'\]", str(item))
                if m:
                    added_fields.append(m.group(1))

        self.logger.info(f"Mapping differences for {self.index_name}: {diff}")
        self.logger.info(
            f"current_mapping (pruned) for {self.index_name}: {current_pruned}"
        )
        self.logger.info(f"target_mapping for {self.index_name}: {target_canon}")

        if not diff:
            self.logger.info(
                f"Mappings are the same, no changes needed for {self.index_name}"
            )
            return

        self.logger.info(
            f"Mapping differences detected for {self.index_name}: {list(diff.keys())}"
        )
        timestamp = datetime.now(timezone.utc).strftime("%Y%m%d_%H%M%S")
        new_index = f"main_{self.index_name}_v{timestamp}"

        self.logger.info(f"Creating {new_index} index")
        try:
            await self.es.create_index(index=new_index, mappings=target_canon)
            self.logger.info(f"Created {new_index} index")
        except BadRequestError as e:
            err_type = (getattr(e, "body", {}) or {}).get("error", {}).get("type")
            if err_type == "resource_already_exists_exception":
                self.logger.warning(
                    f"Index '{new_index}' already exists. Skipping creation."
                )
            else:
                self.logger.info(f"Reindex failed, deleting {new_index} from Elastic")
                await self.es.delete_index(new_index)  # positional arg is fine
                raise e

        # Step 2: Reindex data (no hydration rules used anymore)
        self.logger.info(
            f"Reindexing {self.index_name} -> {new_index} (no hydration script)"
        )
        reindex_result = await self.es.reindex(
            source_index=self.index_name,
            dest_index=new_index,
            hydration_script=None,
        )
        self.logger.info(
            f"Reindex completed: {reindex_result.get('created', 0)} documents created"
        )

        # Step 3: Handle claim_processing reset for claims index reindexing
        reset_result = None
        if self.index_name in ("claims", "claim_encounters", "claim_services"):
            reset_result = await self._handle_claim_processing_reset(added_fields)
            self.logger.info(f"Claim processing reset handled: {reset_result}")

        # Capture old indices BEFORE updating the alias
        old_indices = await self.es.resolve_alias(self.index_name)
        self.logger.info(
            f"Resolved alias '{self.index_name}' to indices: {old_indices}"
        )

        # Step 4: Delete the original index if it's not an alias yet
        if not old_indices and await self.es.index_exists(self.index_name):
            self.logger.warning(
                f"'{self.index_name}' is an index, not an alias — "
                "deleting it before alias update"
            )
            await self.es.delete_index(self.index_name)

        # Step 5: Update the alias to point to the new versioned index
        self.logger.info(
            f"Updating alias '{self.index_name}' to point to '{new_index}'"
        )
        await self.es.update_aliases(self.index_name, new_index)
        self.logger.info(
            f"Alias '{self.index_name}' successfully updated to '{new_index}'"
        )

        # Step 6: Delete any older versioned indices (if applicable)
        for old_index in old_indices:
            if old_index != new_index:
                self.logger.info(f"Deleting old index: {old_index}")
                await self.es.delete_index(old_index)

        # Step 7: Delete any other old versioned indices that match the pattern
        versioned_pattern = f"main_{self.index_name}_v*"
        all_versioned_indices = await self.es.get_indices_by_pattern(versioned_pattern)

        for versioned_index in all_versioned_indices:
            if versioned_index != new_index and versioned_index != self.index_name:
                self.logger.info(f"Deleting old versioned index: {versioned_index}")
                try:
                    await self.es.delete_index(versioned_index)
                except Exception as e:
                    self.logger.warning(
                        f"Failed to delete index {versioned_index}: {e}"
                    )

        # Final summary log
        reset_performed = (
            reset_result.get("reset_performed", False) if reset_result else False
        )
        self.logger.info(
            f"Reindexing completed successfully for {self.index_name}. "
            f"New index: {new_index}, "
            f"Documents reindexed: {reindex_result.get('created', 0)}, "
            f"Claim processing reset: {reset_performed}"
        )

    # -----------------------
    # Helpers
    # -----------------------

    def _load_target_mapping(self) -> dict:
        """Load the target mapping JSON (raw)."""
        if not self.mapping_file.exists():
            raise FileNotFoundError(f"Mapping file not found: {self.mapping_file}")
        with open(self.mapping_file, encoding="utf-8") as f:
            return json.load(f)

    # ---- Canonicalization pipeline ----

    def _canonicalize_mapping(self, mapping: dict) -> dict:
        """Convert any ES mapping shape into a stable comparison form.

        1) Extract inner 'mappings' dict if present (including per-index envelope).
        2) Keep only relevant keys.
        3) Ensure 'properties' is present.
        4) Normalize 'dynamic' flags (default-true omitted; false/strict → False).
        """
        inner = self._extract_mappings_dict(mapping)
        filtered = self._filter_relevant_keys(inner)
        if "properties" not in filtered:
            filtered["properties"] = {}
        return self._normalize_dynamic_flags(filtered)

    def _extract_mappings_dict(self, m: dict) -> dict:
        """Handle different mapping shapes.

        - {'mappings': {...}}
        - {'index': {'mappings': {...}}}
        - already-inner.
        """
        if not isinstance(m, dict) or not m:
            return {}
        # Envelope: {<index>: {'mappings': {...}}}
        if (
            len(m) == 1
            and isinstance(next(iter(m.values())), dict)
            and "mappings" in next(iter(m.values()))
        ):
            m = next(iter(m.values()))["mappings"]
        # Standard: {'mappings': {...}}
        if "mappings" in m and isinstance(m["mappings"], dict):
            m = m["mappings"]
        return m if isinstance(m, dict) else {}

    def _filter_relevant_keys(self, m: dict) -> dict:
        """Keep only mapping keys we compare."""
        keep = {
            "properties",
            "dynamic",
            "dynamic_templates",
            "date_detection",
            "numeric_detection",
            "runtime",
            "_meta",
        }
        return {k: v for k, v in m.items() if k in keep}

    def _normalize_dynamic_flags(self, root: dict) -> dict:
        stack = [root]
        while stack:
            node = stack.pop()

            # normalize node.dynamic
            if "dynamic" in node:
                d = node["dynamic"]
                if isinstance(d, str):
                    dl = d.lower()
                    if dl == "true":
                        node.pop("dynamic", None)
                    elif dl in ("false", "strict"):
                        node["dynamic"] = False
                    else:
                        node.pop("dynamic", None)
                elif d is True:
                    node.pop("dynamic", None)
                elif d is False:
                    node["dynamic"] = False

            # NEW: normalize "type": "object" (it's the default; omit to avoid noise)
            if node.get("type") == "object":
                node.pop("type", None)

            # NEW: normalize default date format (treat explicit default == omission)
            if node.get("type") == "date":
                fmt = node.get("format")
                if isinstance(fmt, str) and fmt.strip() in _DEFAULT_DATE_FORMATS:
                    node.pop("format", None)

            # walk children under 'properties'
            props = node.get("properties")
            if isinstance(props, dict):
                for v in props.values():
                    if isinstance(v, dict):
                        stack.append(v)

            # walk dynamic_templates and their inner 'mapping'
            dts = node.get("dynamic_templates")
            if isinstance(dts, list):
                for tmpl in dts:
                    if isinstance(tmpl, dict):
                        for inner in tmpl.values():
                            if isinstance(inner, dict):
                                stack.append(inner)
                                mp = inner.get("mapping")
                                if isinstance(mp, dict):
                                    stack.append(mp)
        return root

    # ---- Dynamic pruning + diff helpers ----

    def _is_dynamic_allowed(self, node: dict) -> bool:
        """Return True if dynamic fields are allowed at this node (default True)."""
        val = node.get("dynamic", True)
        if isinstance(val, str):
            v = val.lower()
            if v in ("false", "strict"):
                return False
            if v == "true":
                return True
            return True  # unknown → treat like default True
        return bool(val)

    def _prune_dynamic_extras(self, current: dict, target: dict) -> dict:
        """Prune dynamic-only extras from current mapping.

        Recursively drop properties from `current` that are not in `target`
        only where `target` allows dynamic fields. Where target is strict/false,
        do not prune so that diffs are visible.
        """
        cur = copy.deepcopy(current)

        cur_props = cur.get("properties", {})
        tgt_props = target.get("properties", {})

        if not isinstance(cur_props, dict) or not isinstance(tgt_props, dict):
            return cur

        if self._is_dynamic_allowed(target):
            for field in list(cur_props.keys()):
                if field not in tgt_props:
                    del cur_props[field]

        # Recurse into shared properties
        for field in set(cur_props.keys()).intersection(tgt_props.keys()):
            cur_field = cur_props.get(field, {})
            tgt_field = tgt_props.get(field, {})

            if (
                isinstance(cur_field, dict)
                and isinstance(tgt_field, dict)
                and (
                    "properties" in cur_field
                    or "properties" in tgt_field
                    or tgt_field.get("type") in ("object", "nested")
                )
            ):
                cur_props[field] = self._prune_dynamic_extras(cur_field, tgt_field)

        # After pruning, optionally drop empty 'properties' when target didn't have it
        if (
            self._is_dynamic_allowed(target)
            and (not cur_props)
            and "properties" not in target
        ):
            # avoid creating a noise diff: {} vs missing
            cur.pop("properties", None)
            return cur

        # Put the (possibly) pruned properties back
        cur["properties"] = cur_props
        return cur

    async def _handle_claim_processing_reset(
        self, added_fields: list[str] | None = None
    ) -> dict:
        """Handle resetting claim_processing status if feature flag is enabled.

        Returns:
            dict: Result of the reset operation or skip status

        """
        try:
            # claims keeps the original flag; encounters/services get their own
            # UPDATE: Use the single reset-claim-processing flag for all related indices
            flag_key = "release-plat-ai-7442-reset-claim-processing"
            is_enabled = False
            flag_reason = {}
            try:
                result = await self._ff_client.get_variation_detail(
                    flag_key,
                    default=False,
                    feature_area="claims-reprocessing",
                )
                is_enabled = result.get("value", False) is True
                flag_reason = result.get("reason", {})
            except Exception as ff_err:
                self.logger.warning(
                    f"Feature flag evaluation failed: {ff_err}"
                )

            self.logger.info(
                f"Feature flag evaluation: key='{flag_key}', enabled={is_enabled}, "
                f"reason={flag_reason.get('kind', 'UNKNOWN')}"
            )

            if is_enabled:
                self.logger.info(
                    f"Feature flag '{flag_key}' is ENABLED. "
                    "Proceeding with claim_processing status reset."
                )

                if not self.data_manager:
                    self.data_manager = DataManager(self.es)

                if added_fields:
                    # claim_encounters/claim_services link to claim_processing
                    # via claim_id rather than source_claim_guid.
                    use_claim_id_reset = self.index_name in (
                        "claim_encounters",
                        "claim_services",
                    )

                    reset_action = (
                        "reset_claim_processing_status_for_drift_by_claim_id"
                        if use_claim_id_reset
                        else "reset_claim_processing_status_for_drift"
                    )
                    self.logger.warning(
                        f"SCHEMA DRIFT DETECTED in index '{self.index_name}'. "
                        f"Missing fields: {added_fields}. "
                        f"Reset type: selective,action: {reset_action}."
                    )

                    self.logger.warning(
                        "SCHEMA_DRIFT_DETECTED",
                        metadata={
                            "event_type": "schema_drift_detected",
                            "index": self.index_name,
                            "drift_fields": added_fields,
                            "drift_field_count": len(added_fields),
                            "reset_type": "selective",
                            "action": reset_action,
                        },
                    )

                    if use_claim_id_reset:
                        reset_result = await (
                            self.data_manager.reset_claim_processing_status_for_drift_by_claim_id(
                                self.index_name, added_fields
                            )
                        )
                    else:
                        reset_result = await (
                            self.data_manager.reset_claim_processing_status_for_drift(
                                added_fields
                            )
                        )
                else:
                    self.logger.info(
                        "No explicit schema drift detected or full reset requested. "
                        "Performing full reset.",
                        metadata={
                            "event_type": "schema_full_reset",
                            "index": self.index_name,
                            "reset_type": "full",
                        },
                    )
                    reset_result = (
                        await self.data_manager.reset_claim_processing_status()
                    )

                updated_count = reset_result.get(
                    "updated", reset_result.get("updated_count", 0)
                )
                self.logger.warning(
                    f"SCHEMA DRIFT RESET COMPLETE for index '{self.index_name}'. "
                    f"Reset type: {'selective' if added_fields else 'full'}, "
                    f"updated claim_processing documents: {updated_count}."
                )
                self.logger.warning(
                    "SCHEMA_DRIFT_RESET_COMPLETE",
                    metadata={
                        "event_type": "schema_drift_reset_complete",
                        "index": self.index_name,
                        "reset_type": "selective" if added_fields else "full",
                        "drift_fields": added_fields if added_fields else [],
                        "updated_claim_processing_count": updated_count,
                    },
                )
                return {
                    "reset_performed": True,
                    "reset_result": reset_result,
                    "flag_key": flag_key,
                    "flag_reason": flag_reason,
                }
            else:
                self.logger.info(
                    f"Feature flag '{flag_key}' is DISABLED. "
                    "Skipping claim_processing status reset."
                )
                return {
                    "reset_performed": False,
                    "reason": "feature_flag_disabled",
                    "flag_key": flag_key,
                    "flag_reason": flag_reason,
                }

        except Exception as e:
            self.logger.error(f"Failed to reset claim_processing status: {str(e)}")
            return {"reset_performed": False, "reason": "error", "error": str(e)}

    async def _handle_claims_nuke(self) -> dict:
        """Handle nuking claims index if feature flag is enabled.

        Returns:
            dict: Result of the reset operation or skip status

        """
        try:
            flag_key = "release-plat-ai-10081-nuke-claims"
            is_enabled = False
            flag_reason = {}
            try:
                result = await self._ff_client.get_variation_detail(
                    flag_key,
                    default=False,
                    feature_area="claims-nuke",
                )
                is_enabled = result.get("value", False) is True
                flag_reason = result.get("reason", {})
            except Exception as ff_err:
                self.logger.warning(
                    f"Feature flag evaluation failed: {ff_err}"
                )

            self.logger.info(
                f"Feature flag evaluation: key='{flag_key}', enabled={is_enabled}, "
                f"reason={flag_reason.get('kind', 'UNKNOWN')}"
            )

            if is_enabled:
                self.logger.info(
                    f"""Feature flag '{flag_key}' is ENABLED. 
                    Proceeding with nuking target indices."""
                )

                if not self.data_manager:
                    self.data_manager = DataManager(self.es)

                indices_to_nuke = [
                    "claims",
                    "claim_processing",
                    "master_schema",
                    "workflow_executions",
                ]
                all_results = {}

                for idx in indices_to_nuke:
                    try:
                        result = await self.data_manager.delete_all_documents(idx)
                        self.logger.info(
                            f"{idx} nuke completed successfully: "
                            f"deleted {result.get('updated_count', 0)} documents"
                        )
                        all_results[idx] = result
                    except Exception as e:
                        self.logger.error(
                            f"Error deleting documents from index '{idx}': {str(e)}",
                            exc_info=True,
                        )
                        all_results[idx] = {"error": str(e)}

                return {
                    "nuke_performed": True,
                    "reset_results": all_results,
                    "flag_key": flag_key,
                    "flag_reason": flag_reason,
                }
            else:
                self.logger.info(
                    f"Feature flag '{flag_key}' is DISABLED. Skipping document nukes."
                )
                return {
                    "nuke_performed": False,
                    "reason": "feature_flag_disabled",
                    "flag_key": flag_key,
                    "flag_reason": flag_reason,
                }

        except Exception as e:
            self.logger.error(f"Failed to nuke claims status: {str(e)}")
            return {"nuke_performed": False, "reason": "error", "error": str(e)}
