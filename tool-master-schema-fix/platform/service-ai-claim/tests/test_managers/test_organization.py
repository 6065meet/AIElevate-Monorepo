"""Tests for organization data cleanup logic in OrganizationsManager."""

from unittest.mock import AsyncMock, MagicMock, patch

import pytest

from app.managers.organizations import OrganizationsManager


@pytest.fixture(autouse=True)
def mock_feature_flags_default(claims_manager):
    """Mock feature flags check to return False by default for these tests."""
    with patch.object(
        claims_manager,
        "_is_relational_db_enabled",
        new_callable=AsyncMock,
        return_value=False,
    ) as mock:
        yield mock


@pytest.fixture
def claims_manager(monkeypatch):
    """Fixture for OrganizationsManager instance."""
    monkeypatch.setattr(
        "app.managers.organizations.settings.EXECUTOR_SERVICE_URL",
        None,
    )
    return OrganizationsManager()


@pytest.mark.asyncio
async def test_delete_organization_data_success(claims_manager):
    """Test successful deletion across all indices."""
    with (
        patch.object(
            claims_manager.data, "delete_by_query", new_callable=AsyncMock
        ) as mock_delete,
        patch.object(
            claims_manager.data, "search_docs", new_callable=AsyncMock
        ) as mock_search,
    ):
        mock_delete.return_value = {"deleted": 5}
        mock_search.return_value = {"hits": {"hits": []}}

        results = await claims_manager.delete_organization_data("org-123")

        assert len(results) == 9
        assert all(res["success"] for res in results.values())
        assert mock_delete.await_count == 9

        from app.managers.organizations import _INDICES_MAPPING

        calls = mock_delete.await_args_list
        called_indices = {call[0][0] for call in calls}
        assert called_indices == set(_INDICES_MAPPING.keys())

        mock_delete.assert_any_await(
            "organizations",
            {"query": {"ids": {"values": ["org-123"]}}},
        )


@pytest.mark.asyncio
async def test_delete_organization_data_with_relational_db(claims_manager):
    """Test successful deletion including relational db."""
    test_org_id = "11111111-1111-1111-1111-111111111111"
    with (
        patch.object(
            claims_manager.data, "delete_by_query", new_callable=AsyncMock
        ) as mock_delete,
        patch.object(
            claims_manager.data, "search_docs", new_callable=AsyncMock
        ) as mock_search,
        patch.object(
            claims_manager, "_is_relational_db_enabled", new_callable=AsyncMock
        ) as mock_is_enabled,
        patch.object(
            claims_manager.relational_data, "query_table", new_callable=AsyncMock
        ) as mock_query,
        patch.object(
            claims_manager.relational_data, "delete_row", new_callable=AsyncMock
        ) as mock_delete_row,
    ):
        mock_delete.return_value = {"deleted": 5}
        mock_search.return_value = {"hits": {"hits": []}}
        mock_is_enabled.return_value = True

        async def mock_query_table(table, *args, **kwargs):
            if table == "claim":
                return {"items": [{"id": "claim-1"}]}
            return {"items": []}

        mock_query.side_effect = mock_query_table

        results = await claims_manager.delete_organization_data(test_org_id)

        assert "relational_db" in results
        assert results["relational_db"]["claims"]["deleted"] == 1
        assert results["relational_db"]["organizations"]["success"] is True

        mock_is_enabled.assert_awaited_once_with(
            test_org_id,
        )
        assert mock_query.await_count == 3
        # delete_row called once for the claim, once for the org
        assert mock_delete_row.await_count == 2
        mock_delete_row.assert_any_await("claim", "claim-1")
        mock_delete_row.assert_any_await("organization", test_org_id)


@pytest.mark.asyncio
async def test_delete_organization_data_relational_db_exceptions(claims_manager):
    """Test relational db deletion edge cases."""
    from httpx import HTTPStatusError, Request, Response

    org_uuid = "22222222-2222-2222-2222-222222222222"
    with (
        patch.object(
            claims_manager.data, "delete_by_query", new_callable=AsyncMock
        ) as mock_delete,
        patch.object(
            claims_manager.data, "search_docs", new_callable=AsyncMock
        ) as mock_search,
        patch.object(
            claims_manager, "_is_relational_db_enabled", new_callable=AsyncMock
        ) as mock_is_enabled,
        patch.object(
            claims_manager.relational_data, "query_table", new_callable=AsyncMock
        ) as mock_query,
        patch.object(
            claims_manager.relational_data, "delete_row", new_callable=AsyncMock
        ) as mock_delete_row,
    ):
        mock_delete.return_value = {"deleted": 5}
        mock_search.return_value = {"hits": {"hits": []}}
        mock_is_enabled.return_value = True

        # Test 404 on org delete_row is ignored
        mock_query.return_value = {"items": []}
        mock_delete_row.side_effect = HTTPStatusError(
            message="Not Found",
            request=Request("DELETE", "http://test"),
            response=Response(404, request=Request("DELETE", "http://test")),
        )

        results = await claims_manager.delete_organization_data(org_uuid)
        assert results["relational_db"]["organizations"]["success"] is False

        # Test non-404 HTTPStatusError on org delete_row does not raise
        # but sets success=False
        mock_delete_row.side_effect = HTTPStatusError(
            message="Server Error",
            request=Request("DELETE", "http://test"),
            response=Response(500, request=Request("DELETE", "http://test")),
        )
        results = await claims_manager.delete_organization_data(org_uuid)
        assert results["relational_db"]["organizations"]["success"] is False

        # Test query_table raising exception
        mock_query.side_effect = Exception("Query Failed")
        results = await claims_manager.delete_organization_data(org_uuid)
        assert results["relational_db"]["claim_processing"]["deleted"] == 0

        # Test non-404 error on claim delete_row does not raise
        mock_query.side_effect = None
        mock_query.return_value = {"items": [{"id": "claim-bad"}]}
        mock_delete_row.side_effect = HTTPStatusError(
            message="Server Error",
            request=Request("DELETE", "http://test"),
            response=Response(500, request=Request("DELETE", "http://test")),
        )
        results = await claims_manager.delete_organization_data(org_uuid)
        assert results["relational_db"]["claims"]["deleted"] == 0

        # Test 404 on claim delete_row is silently skipped
        async def mock_query_table_404(table, *args, **kwargs):
            if table == "claim":
                return {"items": [{"id": "claim-gone"}]}
            return {"items": []}
        mock_query.side_effect = mock_query_table_404
        
        mock_delete_row.side_effect = [
            HTTPStatusError(
                message="Not Found",
                request=Request("DELETE", "http://test"),
                response=Response(404, request=Request("DELETE", "http://test")),
            ),
            None,  # org delete succeeds
        ]
        results = await claims_manager.delete_organization_data(org_uuid)
        assert results["relational_db"]["claims"]["deleted"] == 0
        assert results["relational_db"]["organizations"]["success"] is True

        # Test generic exception on org delete_row sets success=False
        mock_delete_row.side_effect = Exception("DB Down")
        results = await claims_manager.delete_organization_data(org_uuid)
        assert results["relational_db"]["organizations"]["success"] is False


@pytest.mark.asyncio
async def test_feature_flag_exception_skips_relational(claims_manager):
    """When is_enabled raises, relational cleanup is skipped gracefully."""
    test_org = "33333333-3333-3333-3333-333333333333"
    with (
        patch.object(
            claims_manager.data, "delete_by_query", new_callable=AsyncMock
        ) as mock_delete,
        patch.object(
            claims_manager.data, "search_docs", new_callable=AsyncMock
        ) as mock_search,
        patch(
            "library_ai_feature_flags.feature_flags.APIClient",
            side_effect=RuntimeError("LD unavailable"),
        ),
    ):
        mock_delete.return_value = {"deleted": 0}
        mock_search.return_value = {"hits": {"hits": []}}

        results = await claims_manager.delete_organization_data(test_org)
        assert "relational_db" not in results


@pytest.mark.asyncio
async def test_non_uuid_org_skips_relational(claims_manager):
    """Non-UUID org IDs skip Postgres cleanup but still clean ES."""
    with (
        patch.object(
            claims_manager.data, "delete_by_query", new_callable=AsyncMock
        ) as mock_delete,
        patch.object(
            claims_manager.data, "search_docs", new_callable=AsyncMock
        ) as mock_search,
        patch.object(
            claims_manager,
            "_is_relational_db_enabled",
            new_callable=AsyncMock,
            return_value=True,
        ),
        patch.object(
            claims_manager.relational_data,
            "query_table",
            new_callable=AsyncMock,
        ) as mock_query,
    ):
        mock_delete.return_value = {"deleted": 0}
        mock_search.return_value = {"hits": {"hits": []}}

        results = await claims_manager.delete_organization_data("not-a-uuid")
        assert "relational_db" not in results
        mock_query.assert_not_awaited()


@pytest.mark.asyncio
async def test_pagination_multiple_pages(claims_manager):
    """Claims query paginates until a partial page is returned."""
    test_org = "44444444-4444-4444-4444-444444444444"
    with (
        patch.object(
            claims_manager.data, "delete_by_query", new_callable=AsyncMock
        ) as mock_delete,
        patch.object(
            claims_manager.data, "search_docs", new_callable=AsyncMock
        ) as mock_search,
        patch.object(
            claims_manager,
            "_is_relational_db_enabled",
            new_callable=AsyncMock,
            return_value=True,
        ),
        patch.object(
            claims_manager.relational_data,
            "query_table",
            new_callable=AsyncMock,
        ) as mock_query,
        patch.object(
            claims_manager.relational_data,
            "delete_row",
            new_callable=AsyncMock,
        ) as _,
    ):
        mock_delete.return_value = {"deleted": 0}
        mock_search.return_value = {"hits": {"hits": []}}

        # Simulate 1000 items on page 1 (full page) then 1 on page 2
        async def mock_query_table(table, *args, **kwargs):
            if table == "claim":
                page = kwargs.get("page", 1)
                if page == 1:
                    return {"items": [{"id": f"c-{i}"} for i in range(1000)]}
                elif page == 2:
                    return {"items": [{"id": "c-last"}]}
            return {"items": []}

        mock_query.side_effect = mock_query_table

        results = await claims_manager.delete_organization_data(test_org)

        # 3 tables, claim has 2 pages (so 2 calls), the rest have 1 page each = 4 calls
        assert mock_query.await_count == 4
        assert results["relational_db"]["claims"]["deleted"] == 1001


def test_is_http_status_with_status_code_attr():
    """_is_http_status matches on error.status_code."""
    from app.managers.organizations import OrganizationsManager

    err = type("FakeError", (Exception,), {"status_code": 404})()
    assert OrganizationsManager._is_http_status(err, 404) is True
    assert OrganizationsManager._is_http_status(err, 500) is False


def test_is_http_status_with_response_attr():
    """_is_http_status matches on error.response.status_code."""
    from app.managers.organizations import OrganizationsManager

    resp = type("FakeResp", (), {"status_code": 500})()
    err = type("FakeError", (Exception,), {"response": resp})()
    assert OrganizationsManager._is_http_status(err, 500) is True
    assert OrganizationsManager._is_http_status(err, 404) is False


def test_is_http_status_plain_exception():
    """_is_http_status returns False for plain exceptions."""
    from app.managers.organizations import OrganizationsManager

    assert OrganizationsManager._is_http_status(Exception("x"), 404) is False


@pytest.mark.asyncio
async def test_remove_org_from_executor_queue(claims_manager):
    """Test executor queue cleanup calls the denied-claims queue endpoint."""
    with (
        patch("app.managers.organizations.settings") as mock_settings,
        patch("app.managers.organizations.APIClient") as mock_client_cls,
    ):
        mock_settings.EXECUTOR_SERVICE_URL = "http://test-executor"
        mock_client = AsyncMock()
        mock_client_cls.return_value.__aenter__.return_value = mock_client
        response = MagicMock()
        response.status_code = 200
        mock_client.delete.return_value = response

        removed = await claims_manager._remove_org_from_executor_queue("org-123")

        assert removed is True
        mock_client.delete.assert_awaited_once_with(
            "/api/v1/executor/denied_claims/queue/org-123",
            params={"force": False},
            raise_for_status=False,
        )


@pytest.mark.asyncio
async def test_remove_org_from_executor_queue_404_is_not_error(claims_manager):
    """Test missing queue entries are treated as already clean."""
    with (
        patch("app.managers.organizations.settings") as mock_settings,
        patch("app.managers.organizations.APIClient") as mock_client_cls,
    ):
        mock_settings.EXECUTOR_SERVICE_URL = "http://test-executor"
        mock_client = AsyncMock()
        mock_client_cls.return_value.__aenter__.return_value = mock_client
        response = MagicMock()
        response.status_code = 404
        mock_client.delete.return_value = response

        removed = await claims_manager._remove_org_from_executor_queue("org-123")

        assert removed is False


@pytest.mark.asyncio
async def test_remove_org_from_executor_queue_force(claims_manager):
    """Test forced executor cleanup is sent through the queue endpoint."""
    with (
        patch("app.managers.organizations.settings") as mock_settings,
        patch("app.managers.organizations.APIClient") as mock_client_cls,
    ):
        mock_settings.EXECUTOR_SERVICE_URL = "http://test-executor"
        mock_client = AsyncMock()
        mock_client_cls.return_value.__aenter__.return_value = mock_client
        response = MagicMock()
        response.status_code = 200
        mock_client.delete.return_value = response

        removed = await claims_manager._remove_org_from_executor_queue(
            "org-123", force=True
        )

        assert removed is True
        mock_client.delete.assert_awaited_once_with(
            "/api/v1/executor/denied_claims/queue/org-123",
            params={"force": True},
            raise_for_status=False,
        )


@pytest.mark.asyncio
async def test_remove_org_from_executor_queue_failure_raises(claims_manager):
    """Test configured executor cleanup failures are not silently ignored."""
    with (
        patch("app.managers.organizations.settings") as mock_settings,
        patch("app.managers.organizations.APIClient") as mock_client_cls,
    ):
        mock_settings.EXECUTOR_SERVICE_URL = "http://test-executor"
        mock_client = AsyncMock()
        mock_client_cls.return_value.__aenter__.return_value = mock_client
        response = MagicMock()
        response.status_code = 503
        mock_client.delete.return_value = response

        with pytest.raises(RuntimeError, match="unexpected status 503"):
            await claims_manager._remove_org_from_executor_queue("org-123")


@pytest.mark.asyncio
async def test_delete_organization_data_partial_failure(claims_manager):
    """Test cleanup raises if any index delete fails."""
    with (
        patch.object(
            claims_manager.data, "delete_by_query", new_callable=AsyncMock
        ) as mock_delete,
        patch.object(
            claims_manager.data, "search_docs", new_callable=AsyncMock
        ) as mock_search,
    ):

        async def side_effect(index, query):
            if index == "claims":
                raise Exception("index not found")
            return {"deleted": 10}

        mock_delete.side_effect = side_effect
        mock_search.return_value = {"hits": {"hits": []}}

        with pytest.raises(RuntimeError, match="claims"):
            await claims_manager.delete_organization_data("org-123")

        assert mock_delete.await_count == 9


@pytest.mark.asyncio
async def test_delete_organization_data_missing_index_ignored(claims_manager):
    """Test cleanup ignores missing indices (404)."""
    with (
        patch.object(
            claims_manager.data, "delete_by_query", new_callable=AsyncMock
        ) as mock_delete,
        patch.object(
            claims_manager.data, "search_docs", new_callable=AsyncMock
        ) as mock_search,
    ):
        http_error = Exception("Not Found")
        http_error.response = MagicMock()
        http_error.response.status_code = 404

        async def side_effect(index, query):
            if index == "claims":
                raise http_error
            return {"deleted": 10}

        mock_delete.side_effect = side_effect
        mock_search.return_value = {"hits": {"hits": []}}

        results = await claims_manager.delete_organization_data("org-123")

        assert len(results) == 9
        assert results["claims"]["success"] is True
        assert results["claims"]["deleted"] == 0
        assert results["claim_processing"]["success"] is True
        assert results["claim_processing"]["deleted"] == 10
        assert mock_delete.await_count == 9


@pytest.mark.asyncio
async def test_delete_organization_data_with_active_executions(claims_manager):
    """Test cleanup force-stops active executions and polls until they stop."""
    with (
        patch("app.managers.organizations.settings") as mock_settings,
        patch.object(
            claims_manager.data, "delete_by_query", new_callable=AsyncMock
        ) as mock_delete,
        patch.object(
            claims_manager.data, "search_docs", new_callable=AsyncMock
        ) as mock_search,
        patch("app.managers.organizations.APIClient") as mock_client_cls,
        patch("app.managers.organizations.asyncio.sleep", new_callable=AsyncMock),
    ):
        mock_settings.EXECUTOR_SERVICE_URL = "http://test-executor"
        mock_delete.return_value = {"deleted": 1}
        mock_search.return_value = {
            "hits": {
                "hits": [
                    {"_id": "exec-1", "_source": {"status": "running"}},
                ]
            }
        }

        mock_client = AsyncMock()
        mock_client_cls.return_value.__aenter__.return_value = mock_client

        queue_resp = MagicMock()
        queue_resp.status_code = 404
        mock_client.delete.return_value = queue_resp

        poll_resp = MagicMock()
        poll_resp.status_code = 200
        poll_resp.json.return_value = {"status": "interrupted"}
        mock_client.get.return_value = poll_resp

        results = await claims_manager.delete_organization_data("org-123")

        assert len(results) == 9
        assert mock_client.post.await_count == 1
        assert mock_client.get.await_count == 1
        assert mock_delete.await_count == 9

        mock_client.post.assert_awaited_once_with(
            "/api/v1/executions/interrupt",
            data={
                "execution_id": "exec-1",
                "requester": "service-ai-claim",
                "reason": "Organization cleanup for org-123",
                "force": True,
            },
            raise_for_status=True,
        )

        search_query = mock_search.await_args.args[1]
        must_clauses = search_query["query"]["bool"]["must"]
        assert {"term": {"organization_id.keyword": "org-123"}} in must_clauses
        active_status_clause = next(
            clause for clause in must_clauses if "terms" in clause
        )
        assert active_status_clause["terms"]["status"] == [
            "interrupt_requested",
            "queued",
            "running",
            "started",
        ]
        assert search_query["sort"] == [{"start_time": {"order": "desc"}}]
        assert search_query["size"] == 100
        assert search_query["_source"] == ["_id", "status"]


@pytest.mark.asyncio
async def test_delete_organization_data_interrupt_exception(claims_manager):
    """Test cleanup continues even when force interrupt fails."""
    with (
        patch("app.managers.organizations.settings") as mock_settings,
        patch.object(
            claims_manager.data, "delete_by_query", new_callable=AsyncMock
        ) as mock_delete,
        patch.object(
            claims_manager.data, "search_docs", new_callable=AsyncMock
        ) as mock_search,
        patch("app.managers.organizations.APIClient") as mock_client_cls,
        patch("app.managers.organizations.asyncio.sleep", new_callable=AsyncMock),
    ):
        mock_settings.EXECUTOR_SERVICE_URL = "http://test-executor"
        mock_search.return_value = {
            "hits": {"hits": [{"_id": "exec-1", "_source": {"status": "running"}}]}
        }

        mock_client = AsyncMock()
        mock_client_cls.return_value.__aenter__.return_value = mock_client
        queue_resp = MagicMock()
        queue_resp.status_code = 404
        mock_client.delete.return_value = queue_resp
        poll_resp = MagicMock()
        poll_resp.status_code = 200
        poll_resp.json.return_value = {"status": "interrupted"}
        mock_client.get.return_value = poll_resp
        mock_client.post.side_effect = Exception("Network error")

        results = await claims_manager.delete_organization_data("org-123")

        assert len(results) == 9
        assert mock_delete.await_count == 9


@pytest.mark.asyncio
async def test_cleanup_continues_on_interrupt_poll_timeout(claims_manager):
    """Test cleanup continues when execution polling times out."""
    with (
        patch("app.managers.organizations.settings") as mock_settings,
        patch.object(
            claims_manager.data, "delete_by_query", new_callable=AsyncMock
        ) as mock_delete,
        patch.object(
            claims_manager.data, "search_docs", new_callable=AsyncMock
        ) as mock_search,
        patch("app.managers.organizations.APIClient") as mock_client_cls,
        patch(
            "app.managers.organizations.OrganizationsManager._wait_for_executions_to_stop",
            new_callable=AsyncMock,
            side_effect=RuntimeError("Timed out waiting for executions to stop"),
        ),
    ):
        mock_settings.EXECUTOR_SERVICE_URL = "http://test-executor"
        mock_delete.return_value = {"deleted": 1}
        mock_search.return_value = {
            "hits": {"hits": [{"_id": "exec-1", "_source": {"status": "running"}}]}
        }

        mock_client = AsyncMock()
        mock_client_cls.return_value.__aenter__.return_value = mock_client
        queue_resp = MagicMock()
        queue_resp.status_code = 404
        mock_client.delete.return_value = queue_resp

        results = await claims_manager.delete_organization_data("org-123")

        assert len(results) == 9
        assert mock_delete.await_count == 9


@pytest.mark.asyncio
async def test_wait_for_executions_stops_when_not_running(claims_manager):
    """Test polling exits once execution status is not active."""
    mock_client = AsyncMock()

    resp = MagicMock()
    resp.status_code = 200
    resp.json.return_value = {"status": "interrupted"}
    mock_client.get.return_value = resp

    with patch("app.managers.organizations.asyncio.sleep", new_callable=AsyncMock):
        await claims_manager._wait_for_executions_to_stop(
            ["exec-1"],
            mock_client,
            poll_interval=0.1,
            max_wait=5.0,
        )

    mock_client.get.assert_called_once()


@pytest.mark.asyncio
async def test_wait_for_executions_times_out(claims_manager):
    """Test polling eventually times out if execution stays active."""
    mock_client = AsyncMock()

    resp = MagicMock()
    resp.status_code = 200
    resp.json.return_value = {"status": "interrupt_requested"}
    mock_client.get.return_value = resp

    with (
        patch("app.managers.organizations.asyncio.sleep", new_callable=AsyncMock),
        pytest.raises(RuntimeError, match="Timed out waiting for executions to stop"),
    ):
        await claims_manager._wait_for_executions_to_stop(
            ["exec-1"],
            mock_client,
            poll_interval=1.0,
            max_wait=2.0,
        )

    assert mock_client.get.call_count >= 1


@pytest.mark.asyncio
async def test_wait_for_executions_retries_on_poll_failure(claims_manager):
    """Test that failed poll keeps execution in remaining set for retry."""
    mock_client = AsyncMock()

    error_resp = Exception("Network error")
    success_resp = MagicMock()
    success_resp.status_code = 200
    success_resp.json.return_value = {"status": "interrupted"}

    mock_client.get.side_effect = [error_resp, success_resp]

    with patch("app.managers.organizations.asyncio.sleep", new_callable=AsyncMock):
        await claims_manager._wait_for_executions_to_stop(
            ["exec-1"],
            mock_client,
            poll_interval=0.1,
            max_wait=5.0,
        )

    assert mock_client.get.call_count == 2


@pytest.mark.asyncio
async def test_delete_organization_no_running_executions(claims_manager):
    """Test deletion proceeds directly when no active executions exist."""
    with (
        patch("app.managers.organizations.settings") as mock_settings,
        patch.object(
            claims_manager.data, "delete_by_query", new_callable=AsyncMock
        ) as mock_delete,
        patch.object(
            claims_manager.data, "search_docs", new_callable=AsyncMock
        ) as mock_search,
        patch("app.managers.organizations.APIClient") as mock_client_cls,
    ):
        mock_settings.EXECUTOR_SERVICE_URL = "http://test-executor"
        mock_delete.return_value = {"deleted": 3}
        mock_search.return_value = {"hits": {"hits": []}}

        mock_client = AsyncMock()
        mock_client_cls.return_value.__aenter__.return_value = mock_client
        queue_resp = MagicMock()
        queue_resp.status_code = 404
        mock_client.delete.return_value = queue_resp

        results = await claims_manager.delete_organization_data("org-456")

        mock_client.post.assert_not_called()
        mock_client.get.assert_not_called()
        assert len(results) == 9
        assert all(res["success"] for res in results.values())

        search_query = mock_search.await_args.args[1]
        must_clauses = search_query["query"]["bool"]["must"]
        assert any("terms" in clause for clause in must_clauses)
        assert search_query["sort"] == [{"start_time": {"order": "desc"}}]
        assert search_query["size"] == 100


@pytest.mark.asyncio
async def test_organization_manager_is_relational_db_enabled():
    """Directly test _is_relational_db_enabled to cover its implementation."""
    from app.managers.organizations import OrganizationsManager, _ff_client

    manager = OrganizationsManager()
    with patch.object(
        _ff_client, "is_enabled", new_callable=AsyncMock
    ) as mock_is_enabled:
        mock_is_enabled.return_value = True

        res = await manager._is_relational_db_enabled("org-123")
        assert res is True
        mock_is_enabled.assert_called_with(
            "release-ai-9530-relational-db", default=False, organization_id="org-123"
        )


