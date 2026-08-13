"""Manages Handling of Workflows."""

import asyncio
from collections.abc import Awaitable, Iterable
from typing import Any, Literal

import yaml
from httpx import HTTPError
from library_ai_data_client.data_service_client import DataServiceClient
from library_ai_dify_client.dify_service_client import DifyServiceClient
from library_ai_logging.logging_config import setup_logging  # type: ignore
from pydantic import ValidationError

from app.core.config import settings
from app.helpers.workflows import (
    detect_required,
    extract_nodes_ref,
    headers_has_placeholder,
    parse_and_validate_yaml,
    reduce_node_results,
    replace_in_headers,
    unique_nonempty,
    write_nodes,
)
from app.models.workflows import (
    WorkflowCreateRequest,
    WorkflowListResponse,
    WorkflowResponse,
)

PLACEHOLDER = "{PLACEHOLDER_ACCESS_KEY}"


class WorkflowManager:
    """Manages Interactions with Dify Workflows."""

    def __init__(self):
        """Initialize WorkflowManager."""
        self.index_name = "workflows"
        self.client = DifyServiceClient()
        self.data = DataServiceClient()
        self.logger = setup_logging()
        self.logger.info("WorkflowManager initialized")

    async def _gather_with_semaphore(self, coros: Iterable[Awaitable], limit: int = 20):
        sem = asyncio.Semaphore(limit)

        async def run(coro: Awaitable):
            async with sem:
                return await coro

        return await asyncio.gather(*(run(c) for c in coros))

    async def _process_node(
        self, idx: int, node: dict[str, Any]
    ) -> tuple[int, dict[str, Any], bool, int, list[str]]:
        """Process a single node of a Dify DSL.

        Returns: (idx, updated_node, found_required, replaced_count)
        """
        data = node.get("data") or {}
        variables = data.get("variables")
        found_required = detect_required(variables)

        headers = data.get("headers")
        if not headers_has_placeholder(headers):
            return idx, node, found_required, 0

        desc = (data.get("desc") or "") if isinstance(data.get("desc"), str) else ""
        try:
            api_key = await self._get_api_key_from_description(desc)
        except Exception as e:
            self.logger.exception(
                "Failed to obtain API key for node[%d] desc=%r: %s", idx, desc, e
            )
            self.logger.warn(
                f"node[{idx}]: placeholder present but API key fetch failed; placeholder left intact"  # noqa
            )
            return idx, node, found_required, 0

        new_headers = replace_in_headers(headers, api_key)
        replaced = int(new_headers != headers)

        if replaced:
            new_node = dict(node)
            new_data = dict(data)
            new_data["headers"] = new_headers
            new_node["data"] = new_data
            return idx, new_node, found_required, 1

        return idx, node, found_required, 0

    async def import_workflow(
        self, workflow: WorkflowCreateRequest
    ) -> WorkflowResponse:
        """Import a workflow using the Dify API and index it in the data service.

        Concurrency notes:
        - Nodes are processed concurrently (I/O-bound) with a semaphore.
        - Results are reassembled by original index to preserve DSL order.
        - Shared counters/flags are reduced deterministically after gather().
        """
        self.logger.info("Importing workflow via Dify API")

        # Build payload while keeping interval/max_retries for our datastore only
        dify_payload = {
            k: v
            for k, v in workflow.items()
            if k not in {"interval", "max_retries", "terminate_after"} and v is not None
        }

        # Parse & normalize
        dsl = parse_and_validate_yaml(dify_payload.get("yaml_content"))
        nodes, path = extract_nodes_ref(dsl)

        # Concurrency: process nodes and preserve order
        coros = (self._process_node(i, n) for i, n in enumerate(nodes))
        results = await self._gather_with_semaphore(coros, limit=20)
        ordered_nodes, has_required, replacements = reduce_node_results(results)
        # In place mutation of dsl is more performant than deep_copying
        # and returning a replaced dsl. If dsl is ever used outside this
        # function, it should be deep_copied instead.
        write_nodes(dsl, path, ordered_nodes)

        if replacements:
            dify_payload["yaml_content"] = yaml.safe_dump(dsl, sort_keys=False)
            self.logger.info(
                "Replaced %d placeholder(s) in node headers.", replacements
            )
        else:
            self.logger.info("No placeholders found in node headers; no changes made.")

        workflow_name = (dsl.get("app") or {}).get("name", "")
        self.logger.info(f"Workflow name found in DSL: {workflow_name}")

        # Delete any existing workflows with the same name (idempotency)
        workflow_ids = await self.get_workflow_ids_by_name(workflow_name)
        if workflow_ids:
            self.logger.info(
                f"Found existing workflow {workflow_name} with IDs {workflow_ids}, deleting them."  # noqa
            )
            await self.delete_workflow_by_app_name(workflow_name)

        # Authorization
        is_workflow_authorized = workflow_name in settings.AUTHORIZED_WORKFLOWS
        self.logger.info(
            f"Workflow '{workflow_name}' authorized: {is_workflow_authorized}"
        )

        # Import & publish
        app_id, app_name, api_key = await self._import_and_publish_workflow(
            dify_payload
        )

        # Tag + persist
        await self._assign_main_tag(app_id)
        self.logger.info(f"Assigned 'main' tag to app {app_id}")

        workflow_doc = {
            "app_id": app_id,
            "app_name": app_name,
            "api_key": api_key,
            # Active only if authorized AND there are no required variables
            "active": is_workflow_authorized and not has_required,
            "interval": workflow["interval"],
            "max_retries": workflow["max_retries"],
            "last_run_time": None,
            "last_workflow_run_id": None,
            "terminate_after": workflow["terminate_after"],
        }

        res = await self.data.create_document(self.index_name, workflow_doc)
        return WorkflowResponse(doc_id=res["doc_id"], **workflow_doc)

    async def toggle_workflow_status(
        self, doc_id: str, is_active: bool
    ) -> WorkflowResponse:
        """Toggle the `active` status of a workflow using document_id directly."""
        try:
            existing_doc = await self.data.get_doc_properties(self.index_name, doc_id)
        except Exception as e:
            self.logger.warning(f"Workflow with doc_id {doc_id} not found.")
            raise ValueError(f"Workflow not found: {doc_id}") from e

        current_status = existing_doc["properties"].get("active")
        if current_status == is_active:
            self.logger.info(
                f"Workflow {doc_id} already in desired state: active={is_active}"
            )
        else:
            self.logger.info(f"Updating workflow {doc_id} status to active={is_active}")
            updated_body = existing_doc["properties"]
            updated_body["active"] = is_active
            await self.data.update_document(self.index_name, doc_id, updated_body)

        return WorkflowResponse(
            **existing_doc["properties"] | {"doc_id": doc_id, "active": is_active}
        )

    async def _import_and_publish_workflow(self, dify_payload: dict) -> str:
        """Import and publish a workflow."""
        response = await self.client.import_app(dify_payload)
        import_id = response["id"]
        confirmed = (
            response
            if response.get("status", "").startswith("completed")
            else await self._confirm_import_with_backoff(import_id)
        )

        app_id = confirmed["app_id"]
        await self.client.publish_workflow(
            app_id, {"marked_name": "", "marked_comment": ""}
        )
        app = await self.client.get_app(app_id)
        create_key_resp = await self.client.create_api_key(app_id)
        return app_id, app.get("name"), create_key_resp.get("token")

    async def _confirm_import_with_backoff(self, import_id: str) -> dict:
        """Retry confirmation if pending, with backoff."""
        # Initial wait before first confirm attempt, avoid race conditions
        await asyncio.sleep(2)
        for attempt in range(3):
            confirmed = await self.client.confirm_import(import_id)
            if confirmed.get("status") != "pending":
                return confirmed
            self.logger.info(
                f"Import still pending (attempt {attempt + 1}), backing off..."
            )
            await asyncio.sleep(2**attempt)

        raise TimeoutError("Workflow confirmation did not complete in time")

    async def get_workflow(self, doc_id: str) -> WorkflowResponse:
        """Fetch a specific workflow document by ID from the data service."""
        raw_doc = await self.data.get_doc_properties(self.index_name, doc_id)
        return WorkflowResponse(doc_id=doc_id, **raw_doc["properties"])

    async def get_workflow_ids_by_name(self, name: str) -> list[str]:
        """Return a list of workflow document IDs whose app_name matches `name`."""
        query = {"query": {"term": {"app_name.keyword": {"value": name}}}}
        try:
            raw_doc = await self.data.search_docs(self.index_name, query)
            self.logger.debug(f"Search results for {name}: {raw_doc}")
        except Exception as e:
            self.logger.exception(f"Search failed for {name}: {e}")
            return []

        self.logger.info(
            f"Search completed for {name}, \
            found {raw_doc['hits']['total']['value']} hits"
        )
        hits = raw_doc.get("hits", {}).get("hits", [])
        if not isinstance(hits, list):
            self.logger.warning(
                f"Unexpected search response format for {name}: {raw_doc}"
            )
            return []

        ids = unique_nonempty(
            h.get("_source", {}).get("app_id") for h in hits if isinstance(h, dict)
        )

        if ids:
            self.logger.debug(f"Found {len(ids)} workflow ids for {name}")
        else:
            self.logger.debug(f"No workflows found with name: {name}")

        return ids

    async def delete_workflow_by_app_name(self, app_name: str) -> bool:
        """Delete workflow documents from the datastore by app_name via delete-by-query.

        Args:
            app_name (str): The workflow app_name to delete.

        Returns:
            bool: True if at least one workflow document was deleted; False if none.

        """
        try:
            query = {"query": {"term": {"app_name.keyword": {"value": app_name}}}}

            self.logger.info(
                f"Deleting workflow(s) by app_name via delete-by-query: {app_name}"
            )
            result = await self.data.delete_by_query(
                self.index_name, query, refresh=True
            )

            deleted = result.get("deleted", 0)
            failures = result.get("failures", []) or []
            timed_out = result.get("timed_out", False)

            if failures:
                self.logger.warning(
                    f"Delete-by-query reported failures for app_name {app_name}: {failures}"  # noqa
                )
            if timed_out:
                self.logger.warning(
                    f"Delete-by-query timed out for app_name {app_name}"
                )

            if deleted > 0:
                self.logger.info(
                    f"Successfully deleted {deleted} workflow document(s) for app_name {app_name}"  # noqa
                )
                return True

            self.logger.info(
                f"No workflow found in datastore with app_name: {app_name}"
            )
            return False

        except Exception as e:
            self.logger.error(f"Failed to delete workflow by app_name {app_name}: {e}")
            raise

    async def get_all_workflows(self, size) -> WorkflowListResponse:
        """Fetch all workflows documents and construct the SystemWorkflowsResponse."""
        raw_response = await self.data.get_all_docs(self.index_name, size)
        raw_docs = raw_response.get("docs", [])

        parsed_workflows: list[WorkflowResponse] = []

        for doc in raw_docs:
            doc_id = doc["id"]
            doc_properties = await self.data.get_doc_properties(self.index_name, doc_id)
            try:
                workflow_data = {**doc_properties["properties"], "doc_id": doc_id}
                parsed_workflows.append(WorkflowResponse(**workflow_data))
            except ValidationError as ve:
                self.logger.warning(f"Failed to parse workflow document {doc_id}: {ve}")

        return WorkflowListResponse(workflows=parsed_workflows)

    async def _get_api_key_from_description(self, desc: str) -> str:
        """Extract API key by finding app with matching description."""
        try:
            # Get all apps from Dify
            apps_response = await self.client.get_apps()

            # Find app with matching description
            matching_app = next(
                (
                    app
                    for app in apps_response.get("data", [])
                    if app.get("description") == desc
                ),
                None,
            )
            if not matching_app:
                raise ValueError(f"No app found with description: {desc}")

            # Get API keys for the app
            api_keys_response = await self.client.get_api_keys(matching_app["id"])
            api_keys = api_keys_response.get("data", [])

            if not api_keys:
                # Create new API key if none exist
                create_response = await self.client.create_api_key(matching_app["id"])
                api_key = create_response.get("token")
            else:
                # Use first existing API key
                api_key = api_keys[0].get("token")

            if not api_key:
                raise ValueError(f"Failed to get API key for app: {matching_app['id']}")

            return api_key

        except Exception as e:
            self.logger.error(f"Failed to get API key from description: {e}")
            raise ValueError(
                f"Could not extract API key from description: {desc}"
            ) from e

    async def _assign_main_tag(self, app_id: str) -> dict:
        """Assign the 'main' tag to a workflow app.

        This function:
        1. Retrieves all existing tags
        2. Finds the tag named 'main', creates it if it doesn't exist
        3. Assigns the 'main' tag to the specified app_id
        """
        try:
            self.logger.info(f"Starting assign_main_tag for app_id: {app_id}")

            # Step 1: Retrieve all existing tags
            existing_tags = await self.client.get_tags()
            self.logger.info(f"Retrieved {len(existing_tags)} existing tags")

            # Step 2: Find the tag named "main"
            main_tag = next((t for t in existing_tags if t.get("name") == "main"), None)

            # Step 3: Create the "main" tag if it doesn't exist
            if main_tag is None:
                self.logger.info("Tag 'main' not found, creating it")
                create_response = await self.client.create_tag("main")
                main_tag_id = create_response.get("id")
                if not main_tag_id:
                    raise ValueError("Failed to create 'main' tag - no ID returned")
                self.logger.info(f"Created 'main' tag with ID: {main_tag_id}")
            else:
                main_tag_id = main_tag.get("id")
                if not main_tag_id:
                    raise ValueError("Found 'main' tag but it has no ID")
                self.logger.info(f"Found existing 'main' tag with ID: {main_tag_id}")

            # Step 4: Assign the "main" tag to the app
            self.logger.info(f"Assigning 'main' tag ({main_tag_id}) to app {app_id}")
            assignment_response = await self.client.add_tag_to_app(app_id, main_tag_id)

            self.logger.info(f"Successfully assigned 'main' tag to app {app_id}")
            return assignment_response

        except Exception as e:
            self.logger.error(f"Failed to assign 'main' tag to app {app_id}: {e}")
            raise

    async def _delete_all_apps_by_tag_id(self, tag_id: str) -> dict:
        """Delete all Dify apps bound to a specific tag ID."""
        page = 1
        limit = 100
        deleted_app_ids: list[str] = []
        not_found_app_ids: list[str] = []
        errors: list[dict] = []

        self.logger.info(f"Deleting all apps with tag ID: {tag_id}")

        while True:
            # Pull one page of apps having this tag
            apps_page = await self.client.get_apps(
                page=page, limit=limit, tag_ids=[tag_id]
            )
            data = apps_page.get("data", []) or []
            self.logger.info(f"Retrieved {len(data)} apps with tag ID: {tag_id}")
            self.logger.debug(f"Apps data: {data}")

            if not data:
                break

            for app in data:
                app_id = app.get("id")

                try:
                    await self.client.delete_app(app_id)
                except HTTPError as e:
                    if getattr(e, "response", None) and e.response.status_code == 404:
                        self.logger.warning(f"App not found in Dify: {app_id}")
                        not_found_app_ids.append(app_id)
                    else:
                        errors.append({"app_id": app_id, "error": str(e)})

                deleted_app_ids.append(app_id)

            # Paginate until has_more is False
            if not apps_page.get("has_more", False):
                break
            page += 1

        return {
            "tag_id": tag_id,
            "deleted_count": len(deleted_app_ids),
            "deleted_app_ids": deleted_app_ids,
            "not_found_app_ids": not_found_app_ids,
            "errors": errors,
        }

    async def delete_all_apps_by_tag_name(self, tag_name: str) -> dict:
        """Find tag by name (type='app') and delegate to delete_all_apps_by_tag_id."""
        tag = await self.client.get_tag_by_name(tag_name)
        if not tag or not tag.get("id"):
            raise ValueError(f"Tag not found: {tag_name}")
        return await self._delete_all_apps_by_tag_id(tag["id"])

    async def is_workflow_running(self, app_id: str, workflow_run_id: str) -> bool:
        """Check if there are any running workflows for a specific app."""
        response = await self.client.get_workflow_status(app_id, workflow_run_id)
        return response.get("status") == "running"

    async def deactivate_all_workflows(self) -> int:
        """Deactivate all workflows by setting `active` to False via update-by-query.

        Returns:
            int: The number of workflows deactivated (updated).

        """
        body = {
            "query": {"term": {"active": {"value": True}}},
            "script": {"source": "ctx._source.active = false;", "lang": "painless"},
        }

        try:
            self.logger.info("Deactivating all active workflows via update-by-query")
            result = await self.data.update_by_query(
                self.index_name, body, refresh=True
            )

            updated = int(result.get("updated") or 0)
            failures = result.get("failures") or []
            timed_out = bool(result.get("timed_out"))

            if failures:
                self.logger.warning(
                    f"update-by-query reported {len(failures)} failure(s): {failures}"
                )
            if timed_out:
                self.logger.warning(
                    "update-by-query timed out while deactivating workflows"
                )

            self.logger.info(f"Deactivated {updated} workflow(s)")
            return updated

        except Exception as e:
            self.logger.error(f"Failed to deactivate all workflows: {e}")
            raise
        return None

    async def delete_all_workflows(self) -> int:
        """Delete all workflows via delete-by-query.

        Returns:
            int: The number of workflows deleted.

        """
        body = {"query": {"match_all": {}}}

        try:
            self.logger.info("Deleting all workflows via delete-by-query")
            result = await self.data.delete_by_query(
                self.index_name, body, refresh=True
            )

            deleted = int(result.get("deleted") or 0)
            failures = result.get("failures") or []
            timed_out = bool(result.get("timed_out"))

            if failures:
                self.logger.warning(
                    f"delete-by-query reported {len(failures)} failure(s): {failures}"
                )
            if timed_out:
                self.logger.warning(
                    "delete-by-query timed out while deleting workflows"
                )

            self.logger.info(f"Deleted {deleted} workflow(s)")
            return deleted

        except Exception as e:
            self.logger.error(f"Failed to delete all workflows: {e}")
            raise
        return None

    async def get_latest_claim(
        self, by: Literal["updated", "created"] = "updated"
    ) -> dict | None:
        """Return the most recent claim by the given timestamp field.

        Args:
            by: "updated" -> uses updated_at, "created" -> uses created_at

        Returns:
            The claim's _source dict or None if no results.

        """
        field = "updated_at" if by == "updated" else "created_at"
        query = {
            "size": 1,
            "sort": [{field: {"order": "desc"}}],
        }
        result = await self.data.search_docs("claims", query)
        hits = result.get("hits", {}).get("hits", [])

        if not hits:
            self.logger.info(f"No claims found when retrieving latest {by} claim")
            return None

        return hits[0]["_source"]
