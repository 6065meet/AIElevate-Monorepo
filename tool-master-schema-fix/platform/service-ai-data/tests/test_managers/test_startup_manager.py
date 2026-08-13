"""Test for startup manager."""

import asyncio
import json
import logging
from pathlib import Path
from unittest.mock import AsyncMock, MagicMock, patch

import pytest
from elastic_transport import ApiResponseMeta
from elasticsearch import BadRequestError

from app.managers.startup_manager import StartupManager, get_resource_root_dir


def bad_request_error(err_type: str, reason: str = "bad"):
    """Build a BadRequestError with a specific error.type."""
    return BadRequestError(
        message=reason,
        meta=MagicMock(status=400),
        body={"error": {"type": err_type, "reason": reason}},
    )


async def _inline_to_thread(func, *args, **kwargs):
    """Execute asyncio.to_thread work inline for deterministic tests."""
    return func(*args, **kwargs)


@pytest.mark.asyncio
async def test_run_calls_setup_and_seed(monkeypatch, tmp_path):
    """run() calls _setup_indices then _seed_data."""
    import app.managers.startup_manager as sm_mod

    monkeypatch.setattr(sm_mod, "set_status_in_progress", AsyncMock(return_value=None))
    monkeypatch.setattr(sm_mod, "set_status_complete", AsyncMock(return_value=None))
    monkeypatch.setattr(sm_mod, "set_status_error", AsyncMock(return_value=None))
    monkeypatch.setattr(sm_mod, "mark_bootstrap_ready", AsyncMock(return_value=None))

    sm = StartupManager(elastic_service=MagicMock(), resources_root=tmp_path)
    calls = []

    async def fake_setup():
        calls.append("setup")

    async def fake_seed():
        calls.append("seed")

    monkeypatch.setattr(sm, "_setup_indices", fake_setup)
    monkeypatch.setattr(sm, "_seed_data", fake_seed)

    await sm.run()
    assert calls == ["setup", "seed"]


@pytest.mark.asyncio
async def test_setup_indices_no_dir(tmp_path):
    """No mappings directory results in no calls."""
    sm = StartupManager(elastic_service=MagicMock(), resources_root=tmp_path)
    sm.data_manager.elastic_service = AsyncMock()
    sm.data_manager.elastic_service.create_index = AsyncMock()

    await sm._setup_indices()
    sm.data_manager.elastic_service.create_index.assert_not_awaited()


@pytest.mark.asyncio
async def test_setup_indices_empty_dir(tmp_path):
    """Empty mappings directory results in no calls."""
    (tmp_path / "mappings").mkdir(parents=True)
    sm = StartupManager(elastic_service=MagicMock(), resources_root=tmp_path)
    sm.data_manager.elastic_service = AsyncMock()
    sm.data_manager.elastic_service.create_index = AsyncMock()

    await sm._setup_indices()
    sm.data_manager.elastic_service.create_index.assert_not_awaited()


@pytest.mark.asyncio
async def test_setup_indices_valid_file_calls_create_index(tmp_path):
    """Creates the index with mappings/settings when it doesn't exist."""
    mappings_dir = tmp_path / "mappings" / "dynamic"
    mappings_dir.mkdir(parents=True)

    content = {
        "mappings": {"properties": {"title": {"type": "keyword"}}},
        "settings": {"number_of_shards": 1},
    }
    (mappings_dir / "books.json").write_text(json.dumps(content), encoding="utf-8")

    sm = StartupManager(elastic_service=MagicMock(), resources_root=tmp_path)

    es = MagicMock()
    es.create_index = AsyncMock(return_value={"ack": True})
    es.update_aliases = AsyncMock(return_value=None)
    # ReindexManager.run will do its own checks; simulate "absent" twice.
    es.index_exists = AsyncMock(side_effect=[False, False])
    es.get_mapping = AsyncMock(return_value=content["mappings"])
    sm.data_manager.elastic_service = es

    await sm._setup_indices()

    es.create_index.assert_awaited_once_with(
        index="main_books",
        mappings=content["mappings"],
        settings_config=content["settings"],
    )
    es.update_aliases.assert_awaited_once_with("books", "main_books")


@pytest.mark.asyncio
async def test_setup_indices_discovers_source_mapping_static_mappings(
    tmp_path,
):
    """Static source mapping definition mappings are discovered and created."""
    mappings_dir = tmp_path / "mappings" / "static"
    mappings_dir.mkdir(parents=True)

    ehr_content = {
        "mappings": {
            "dynamic": False,
            "properties": {
                "ehr_vendor_id": {"type": "keyword"},
                "lookup_methods": {"type": "object", "enabled": True},
            },
        },
        "settings": {"index": {"number_of_shards": "1"}},
    }
    org_content = {
        "mappings": {
            "dynamic": False,
            "properties": {
                "org_id": {"type": "keyword"},
                "field_mappings": {"type": "object", "enabled": True},
            },
        },
        "settings": {"index": {"number_of_shards": "1"}},
    }
    (mappings_dir / "ehr_lookup_definitions.json").write_text(
        json.dumps(ehr_content),
        encoding="utf-8",
    )
    (mappings_dir / "org_field_mappings.json").write_text(
        json.dumps(org_content),
        encoding="utf-8",
    )

    sm = StartupManager(elastic_service=MagicMock(), resources_root=tmp_path)
    es = MagicMock()
    es.create_index = AsyncMock(return_value={"ack": True})
    es.update_aliases = AsyncMock(return_value=None)
    es.index_exists = AsyncMock(side_effect=[False, False, False, False])
    es.get_mapping = AsyncMock(
        side_effect=[ehr_content["mappings"], org_content["mappings"]]
    )
    sm.data_manager.elastic_service = es

    await sm._setup_indices()

    es.create_index.assert_any_await(
        index="main_ehr_lookup_definitions",
        mappings=ehr_content["mappings"],
        settings_config=ehr_content["settings"],
    )
    es.create_index.assert_any_await(
        index="main_org_field_mappings",
        mappings=org_content["mappings"],
        settings_config=org_content["settings"],
    )
    es.update_aliases.assert_any_await(
        "ehr_lookup_definitions",
        "main_ehr_lookup_definitions",
    )
    es.update_aliases.assert_any_await("org_field_mappings", "main_org_field_mappings")


@pytest.mark.asyncio
async def test_setup_indices_existing_index_no_create(tmp_path):
    """Does not create when index exists and mappings are unchanged."""
    mappings_dir = tmp_path / "mappings" / "dynamic"
    mappings_dir.mkdir(parents=True)

    content = {
        "mappings": {"properties": {"title": {"type": "keyword"}}},
        "settings": {"number_of_shards": 1},
    }
    (mappings_dir / "books.json").write_text(json.dumps(content), encoding="utf-8")

    sm = StartupManager(elastic_service=MagicMock(), resources_root=tmp_path)

    es = MagicMock()
    es.create_index = AsyncMock()
    es.update_aliases = AsyncMock()
    es.index_exists = AsyncMock(return_value=True)
    es.get_mapping = AsyncMock(return_value=content)
    sm.data_manager.elastic_service = es

    await sm._setup_indices()

    es.create_index.assert_not_awaited()
    es.update_aliases.assert_not_awaited()


@pytest.mark.asyncio
async def test_setup_indices_invalid_json_logs_error(tmp_path, caplog):
    """Invalid JSON in a mapping file logs an error but does not raise an exception."""
    mappings_dir = tmp_path / "mappings" / "dynamic"
    mappings_dir.mkdir(parents=True)
    (mappings_dir / "bad.json").write_text("{not-json", encoding="utf-8")

    sm = StartupManager(elastic_service=MagicMock(), resources_root=tmp_path)

    with caplog.at_level(logging.ERROR):
        await sm._setup_indices()

    assert any(
        "Invalid JSON in 'bad.json'" in record.message for record in caplog.records
    )


@pytest.mark.asyncio
async def test_setup_indices_unknown_keys_logs_warning(tmp_path, caplog):
    """Unknown keys in mapping file are logged as error but not raised."""
    mappings_dir = tmp_path / "mappings" / "dynamic"
    mappings_dir.mkdir(parents=True)
    (mappings_dir / "idx.json").write_text(
        json.dumps({"mappings": {}, "aliases": {}}), encoding="utf-8"
    )

    sm = StartupManager(elastic_service=MagicMock(), resources_root=tmp_path)
    with caplog.at_level(logging.ERROR):
        await sm._setup_indices()

    assert any(
        "Unsupported keys in idx.json" in record.message for record in caplog.records
    )


@pytest.mark.asyncio
async def test_setup_indices_already_exists_is_ignored(tmp_path):
    """resource_already_exists_exception is treated as success and does not raise."""
    mappings_dir = tmp_path / "mappings" / "dynamic"
    mappings_dir.mkdir(parents=True)
    (mappings_dir / "idx.json").write_text(
        json.dumps({"mappings": {}}), encoding="utf-8"
    )

    sm = StartupManager(elastic_service=MagicMock(), resources_root=tmp_path)

    with (
        patch(
            "app.managers.startup_manager.ReindexManager.run", new_callable=AsyncMock
        ) as mock_run,
        patch.object(
            sm.data_manager.elastic_service, "create_index", new_callable=AsyncMock
        ),
    ):
        await sm._setup_indices()
        mock_run.assert_awaited_once()


@pytest.mark.asyncio
async def test_setup_indices_other_bad_request_raises(tmp_path: Path):
    """Non-already-exists BadRequestErrors should be raised."""
    mappings_dir = tmp_path / "mappings" / "dynamic"
    mappings_dir.mkdir(parents=True)
    (mappings_dir / "idx.json").write_text(
        json.dumps({"mappings": {}}), encoding="utf-8"
    )

    sm = StartupManager(elastic_service=MagicMock(), resources_root=tmp_path)
    sm.data_manager.elastic_service = AsyncMock()

    # Ensure STEP 2 runs create_index(...)
    sm.data_manager.elastic_service.index_exists = AsyncMock(return_value=False)

    # (ReindexManager will skip due to index not existing; that's fine)
    sm.data_manager.elastic_service.get_mapping = AsyncMock(return_value={})

    sm.data_manager.elastic_service.create_index = AsyncMock(
        side_effect=bad_request_error("parse_exception", "bad mapping")
    )

    with pytest.raises(BadRequestError) as excinfo:
        await sm._setup_indices()

    # Optional: sanity-check the reason for clarity
    err = (getattr(excinfo.value, "body", {}) or {}).get("error", {}) or {}
    assert err.get("type") == "parse_exception"
    assert "bad mapping" in (err.get("reason") or "")


@pytest.mark.asyncio
async def test_seed_data_no_dir(tmp_path, monkeypatch):
    """No seed_data directory raises an exception with context."""
    sm = StartupManager(elastic_service=MagicMock(), resources_root=tmp_path)
    called = []

    async def fake_upsert(index, path):
        called.append((index, path))

    monkeypatch.setattr(sm, "_ingest_file_to_index", fake_upsert)

    # Should raise an exception when seed_dir doesn't exist
    with pytest.raises(Exception, match="Seed data directory does not exist"):
        await sm._seed_data()

    assert called == []


@pytest.mark.asyncio
async def test_seed_data_discovers_top_level_and_subfolders(tmp_path, monkeypatch):
    """Seed discovery collects top-level JSON and subfolder JSON files."""
    seed_dir = tmp_path / "seed_data"
    sub = seed_dir / "patients"
    seed_dir.mkdir(parents=True)
    sub.mkdir(parents=True)

    (seed_dir / "books.json").write_text("[]", encoding="utf-8")
    (sub / "a.json").write_text("[]", encoding="utf-8")

    sm = StartupManager(elastic_service=MagicMock(), resources_root=tmp_path)
    calls = []

    async def fake_upsert(index, path):
        calls.append((index, Path(path).name))

    monkeypatch.setattr(sm, "_ingest_file_to_index", fake_upsert)
    await sm._seed_data()

    assert ("books", "books.json") in calls
    assert ("patients", "a.json") in calls


@pytest.mark.asyncio
async def test_bootstrap_heartbeat_loop_swallows_touch_errors(
    monkeypatch: pytest.MonkeyPatch, tmp_path: Path
) -> None:
    """Heartbeat loop should suppress touch failures and continue until cancelled."""
    import app.managers.startup_manager as sm_mod

    sm = StartupManager(elastic_service=MagicMock(), resources_root=tmp_path)

    touch = AsyncMock(side_effect=RuntimeError("lease write fail"))
    monkeypatch.setattr(sm_mod, "touch_bootstrap_in_progress_lease", touch)
    monkeypatch.setattr(
        sm_mod.settings, "BOOTSTRAP_LOCK_HEARTBEAT_INTERVAL_S", 1, raising=False
    )

    calls = {"n": 0}

    async def _fake_sleep(_interval: float) -> None:
        calls["n"] += 1
        if calls["n"] == 1:
            return
        raise asyncio.CancelledError()

    monkeypatch.setattr(sm_mod.asyncio, "sleep", _fake_sleep)

    with pytest.raises(asyncio.CancelledError):
        await sm._bootstrap_status_heartbeat_loop()
    touch.assert_awaited_once()
    assert calls["n"] == 2


@pytest.mark.asyncio
async def test_seed_data_empty_has_no_jobs(tmp_path, monkeypatch):
    """Empty seed_data directory results in no upsert calls."""
    (tmp_path / "seed_data").mkdir(parents=True)
    sm = StartupManager(elastic_service=MagicMock(), resources_root=tmp_path)
    calls = []

    async def fake_upsert(index, path):
        calls.append((index, Path(path).name))

    monkeypatch.setattr(sm, "_ingest_file_to_index", fake_upsert)
    await sm._seed_data()
    assert calls == []


@pytest.mark.asyncio
async def test_upsert_file_to_index_accepts_docs_object_and_skips_bad(
    monkeypatch, tmp_path
):
    """_upsert_file_to_index reshapes docs, skips missing ids and non-dicts, updates."""
    sm = StartupManager(elastic_service=MagicMock(), resources_root=tmp_path)
    sm.data_manager = MagicMock()
    sm.data_manager.bulk_update_documents = AsyncMock(return_value={"success": 2})
    monkeypatch.setattr(
        sm, "_log_bulk_result", lambda *args, **kwargs: None, raising=False
    )

    payload = {
        "docs": [
            {"id": "1", "a": 1},
            {"id": 2, "b": 2},
            {"noid": True},
            ["not a dict"],
        ]
    }

    async def to_thread(func, *args, **kwargs):
        return func(*args, **kwargs)

    monkeypatch.setattr(sm, "_load_json_file", lambda p: payload)
    monkeypatch.setattr(sm, "logger", MagicMock())
    monkeypatch.setattr("asyncio.to_thread", to_thread)

    await sm._ingest_file_to_index("idx", tmp_path / "file.json")

    sm.data_manager.bulk_update_documents.assert_awaited_once()
    args, kwargs = sm.data_manager.bulk_update_documents.call_args
    assert args[0] == "idx"
    docs = args[1]
    assert docs == [
        {"doc_id": "1", "body": {"a": 1}},
        {"doc_id": "2", "body": {"b": 2}},
    ]


@pytest.mark.asyncio
async def test_upsert_file_to_index_accepts_list_shape(monkeypatch, tmp_path):
    """_upsert_file_to_index accepts a raw list of docs."""
    sm = StartupManager(elastic_service=MagicMock(), resources_root=tmp_path)
    sm.data_manager = MagicMock()
    sm.data_manager.bulk_update_documents = AsyncMock(return_value={"success": 1})
    monkeypatch.setattr(
        sm, "_log_bulk_result", lambda *args, **kwargs: None, raising=False
    )

    payload = [{"id": "x", "v": 1}, {"id": None}, "oops"]

    async def to_thread(func, *args, **kwargs):
        return func(*args, **kwargs)

    monkeypatch.setattr(sm, "_load_json_file", lambda p: payload)
    monkeypatch.setattr("asyncio.to_thread", to_thread)

    await sm._ingest_file_to_index("idx", tmp_path / "f.json")

    args, kwargs = sm.data_manager.bulk_update_documents.call_args
    docs = args[1]
    assert docs == [{"doc_id": "x", "body": {"v": 1}}]


@pytest.mark.asyncio
async def test_upsert_file_to_index_bad_shape_returns_early(monkeypatch, tmp_path):
    """Unexpected payload shapes do not call bulk_update_documents."""
    sm = StartupManager(elastic_service=MagicMock(), resources_root=tmp_path)
    sm.data_manager = MagicMock()
    sm.data_manager.bulk_update_documents = AsyncMock()

    async def to_thread(func, *args, **kwargs):
        return func(*args, **kwargs)

    # Case 1: dict without 'docs'
    monkeypatch.setattr(sm, "_load_json_file", lambda p: {"notdocs": []})
    monkeypatch.setattr("asyncio.to_thread", to_thread)
    await sm._ingest_file_to_index("idx", tmp_path / "a.json")
    sm.data_manager.bulk_update_documents.assert_not_awaited()

    # Case 2: 'docs' not a list
    sm.data_manager.bulk_update_documents.reset_mock()
    monkeypatch.setattr(sm, "_load_json_file", lambda p: {"docs": "not-a-list"})
    await sm._ingest_file_to_index("idx", tmp_path / "b.json")
    sm.data_manager.bulk_update_documents.assert_not_awaited()

    # Case 3: list but no valid docs
    sm.data_manager.bulk_update_documents.reset_mock()
    monkeypatch.setattr(sm, "_load_json_file", lambda p: ["x", None, 3])
    await sm._ingest_file_to_index("idx", tmp_path / "c.json")
    sm.data_manager.bulk_update_documents.assert_not_awaited()


@pytest.mark.asyncio
async def test_upsert_file_to_index_read_error_is_logged_and_returns(
    monkeypatch, tmp_path
):
    """Read errors are logged and do not raise."""
    sm = StartupManager(elastic_service=MagicMock(), resources_root=tmp_path)
    sm.data_manager = MagicMock()
    sm.data_manager.bulk_update_documents = AsyncMock()
    monkeypatch.setattr(sm, "logger", MagicMock())

    async def to_thread(func, *args, **kwargs):
        raise RuntimeError("read failure")

    monkeypatch.setattr("asyncio.to_thread", to_thread)

    await sm._ingest_file_to_index("idx", tmp_path / "bad.json")
    sm.data_manager.bulk_update_documents.assert_not_awaited()
    sm.logger.error.assert_called()


@pytest.mark.asyncio
async def test_upsert_file_to_index_bulk_bad_request_is_logged(monkeypatch, tmp_path):
    """BadRequestError during bulk upsert is logged and does not raise."""
    sm = StartupManager(elastic_service=MagicMock(), resources_root=tmp_path)
    sm.data_manager = MagicMock()
    sm.data_manager.bulk_update_documents = AsyncMock(
        side_effect=bad_request_error("parse_exception", "bad docs")
    )
    monkeypatch.setattr(
        sm, "_log_bulk_result", lambda *args, **kwargs: None, raising=False
    )
    monkeypatch.setattr(sm, "logger", MagicMock())

    payload = [{"id": "1", "a": 1}]

    async def to_thread(func, *args, **kwargs):
        return func(*args, **kwargs)

    monkeypatch.setattr(sm, "_load_json_file", lambda p: payload)
    monkeypatch.setattr("asyncio.to_thread", to_thread)

    await sm._ingest_file_to_index("idx", tmp_path / "f.json")
    sm.logger.error.assert_called()


@pytest.mark.asyncio
async def test_upsert_file_to_index_bulk_generic_error_is_logged(monkeypatch, tmp_path):
    """Generic exceptions during bulk upsert are logged and do not raise."""
    sm = StartupManager(elastic_service=MagicMock(), resources_root=tmp_path)
    sm.data_manager = MagicMock()
    sm.data_manager.bulk_update_documents = AsyncMock(side_effect=RuntimeError("boom"))
    monkeypatch.setattr(
        sm, "_log_bulk_result", lambda *args, **kwargs: None, raising=False
    )
    monkeypatch.setattr(sm, "logger", MagicMock())

    payload = [{"id": "1", "a": 1}]

    async def to_thread(func, *args, **kwargs):
        return func(*args, **kwargs)

    monkeypatch.setattr(sm, "_load_json_file", lambda p: payload)
    monkeypatch.setattr("asyncio.to_thread", to_thread)

    await sm._ingest_file_to_index("idx", tmp_path / "f.json")
    sm.logger.error.assert_called()


@pytest.mark.asyncio
async def test_ingest_file_create_only_calls_bulk_create(monkeypatch, tmp_path):
    """Insert-only indices build create actions and send them to ES bulk."""
    sm = StartupManager(elastic_service=MagicMock(), resources_root=tmp_path)
    sm.data_manager = MagicMock()
    sm.data_manager._build_bulk_actions = MagicMock(return_value=["actions"])
    sm.data_manager.elastic_service = MagicMock()
    sm.data_manager.elastic_service.bulk = AsyncMock(return_value={"items": []})
    sm.data_manager.elastic_service.client = MagicMock()
    sm.data_manager.elastic_service.client.indices = MagicMock()
    sm.data_manager.elastic_service.client.indices.refresh = AsyncMock()
    sm.data_manager._summarize_bulk = MagicMock(
        return_value={"created": 1, "failed": 0, "errors": []}
    )

    # Ensure settings indicates insert-only for 'idx'
    import app.managers.startup_manager as sm_mod

    monkeypatch.setattr(
        sm_mod.settings, "BOOTSTRAP_INSERT_ONLY_INDICES", ["idx"], raising=False
    )

    payload = [{"id": "1", "a": 1}]

    monkeypatch.setattr(sm, "_load_json_file", lambda p: payload)
    monkeypatch.setattr("asyncio.to_thread", _inline_to_thread)

    await sm._ingest_file_to_index("idx", tmp_path / "f.json")

    sm.data_manager._build_bulk_actions.assert_called_once_with(
        op="create",
        index="idx",
        items=[{"doc_id": "1", "body": {"a": 1}}],
    )
    sm.data_manager.elastic_service.bulk.assert_awaited_once_with(
        ["actions"], refresh=False
    )
    sm.data_manager.elastic_service.client.indices.refresh.assert_awaited_once_with(
        index="idx"
    )


@pytest.mark.asyncio
async def test_ingest_file_create_only_ignores_already_exists(monkeypatch, tmp_path):
    """Already-existing create errors are logged as non-fatal and do not raise."""
    sm = StartupManager(elastic_service=MagicMock(), resources_root=tmp_path)
    sm.data_manager = MagicMock()
    sm.data_manager._build_bulk_actions = MagicMock(return_value=["actions"])
    sm.data_manager.elastic_service = MagicMock()
    sm.data_manager.elastic_service.bulk = AsyncMock(return_value={"items": []})
    sm.data_manager.elastic_service.client = MagicMock()
    sm.data_manager.elastic_service.client.indices = MagicMock()
    sm.data_manager.elastic_service.client.indices.refresh = AsyncMock()
    sm.data_manager._summarize_bulk = MagicMock(
        return_value={
            "created": 0,
            "failed": 1,
            "errors": [
                {
                    "_id": "1",
                    "error": "resource_already_exists_exception",
                    "message": "already exists",
                }
            ],
        }
    )

    # Ensure settings indicates insert-only for 'idx'
    import app.managers.startup_manager as sm_mod

    monkeypatch.setattr(
        sm_mod.settings, "BOOTSTRAP_INSERT_ONLY_INDICES", ["idx"], raising=False
    )

    payload = [{"id": "1", "a": 1}]

    monkeypatch.setattr(sm, "_load_json_file", lambda p: payload)
    monkeypatch.setattr(sm, "logger", MagicMock())
    monkeypatch.setattr("asyncio.to_thread", _inline_to_thread)

    await sm._ingest_file_to_index("idx", tmp_path / "f.json")

    sm.data_manager.elastic_service.bulk.assert_awaited_once_with(
        ["actions"], refresh=False
    )
    sm.data_manager.elastic_service.client.indices.refresh.assert_awaited_once_with(
        index="idx"
    )
    assert sm.logger.info.called


@pytest.mark.asyncio
async def test_ingest_file_upsert_splits_large_payload_into_chunks(
    monkeypatch, tmp_path
):
    """Upsert path should process large seed payloads in smaller batches."""
    sm = StartupManager(elastic_service=MagicMock(), resources_root=tmp_path)
    sm.data_manager = MagicMock()
    sm.data_manager.bulk_update_documents = AsyncMock(return_value={"success": 1})
    sm.data_manager.elastic_service = MagicMock()
    sm.data_manager.elastic_service.client = MagicMock()
    sm.data_manager.elastic_service.client.indices = MagicMock()
    sm.data_manager.elastic_service.client.indices.refresh = AsyncMock()

    monkeypatch.setattr(sm, "_INGEST_BULK_CHUNK_SIZE", 2)
    monkeypatch.setattr("asyncio.to_thread", _inline_to_thread)
    monkeypatch.setattr(
        sm,
        "_load_json_file",
        lambda p: [
            {"id": "1", "a": 1},
            {"id": "2", "a": 2},
            {"id": "3", "a": 3},
            {"id": "4", "a": 4},
            {"id": "5", "a": 5},
        ],
    )

    await sm._ingest_file_to_index("idx", tmp_path / "chunked.json")

    assert sm.data_manager.bulk_update_documents.await_count == 3
    chunk_docs = [
        call.args[1] for call in sm.data_manager.bulk_update_documents.await_args_list
    ]
    assert chunk_docs == [
        [
            {"doc_id": "1", "body": {"a": 1}},
            {"doc_id": "2", "body": {"a": 2}},
        ],
        [
            {"doc_id": "3", "body": {"a": 3}},
            {"doc_id": "4", "body": {"a": 4}},
        ],
        [
            {"doc_id": "5", "body": {"a": 5}},
        ],
    ]
    sm.data_manager.elastic_service.client.indices.refresh.assert_awaited_once_with(
        index="idx"
    )


@pytest.mark.asyncio
async def test_upsert_partial_failure_triggers_refresh(monkeypatch, tmp_path):
    """A later chunk failure should still refresh prior successful upserts."""
    sm = StartupManager(elastic_service=MagicMock(), resources_root=tmp_path)
    sm.data_manager = MagicMock()
    sm.data_manager.bulk_update_documents = AsyncMock(
        side_effect=[{"success": 1}, RuntimeError("chunk boom")]
    )
    sm.data_manager.elastic_service = MagicMock()
    sm.data_manager.elastic_service.client = MagicMock()
    sm.data_manager.elastic_service.client.indices = MagicMock()
    sm.data_manager.elastic_service.client.indices.refresh = AsyncMock()

    monkeypatch.setattr(sm, "_INGEST_BULK_CHUNK_SIZE", 1)
    monkeypatch.setattr("asyncio.to_thread", _inline_to_thread)
    monkeypatch.setattr(
        sm,
        "_load_json_file",
        lambda p: [{"id": "1", "a": 1}, {"id": "2", "a": 2}],
    )

    await sm._ingest_file_to_index("idx", tmp_path / "partial.json")

    assert sm.data_manager.bulk_update_documents.await_count == 2
    sm.data_manager.elastic_service.client.indices.refresh.assert_awaited_once_with(
        index="idx"
    )


@pytest.mark.asyncio
async def test_upsert_partial_failure_logs_refresh_error(monkeypatch, tmp_path):
    """Refresh failures after partial success should be logged, not raised."""
    sm = StartupManager(elastic_service=MagicMock(), resources_root=tmp_path)
    sm.data_manager = MagicMock()
    sm.data_manager.bulk_update_documents = AsyncMock(
        side_effect=[{"success": 1}, RuntimeError("chunk boom")]
    )
    sm.data_manager.elastic_service = MagicMock()
    sm.data_manager.elastic_service.client = MagicMock()
    sm.data_manager.elastic_service.client.indices = MagicMock()
    sm.data_manager.elastic_service.client.indices.refresh = AsyncMock(
        side_effect=RuntimeError("refresh boom")
    )

    monkeypatch.setattr(sm, "_INGEST_BULK_CHUNK_SIZE", 1)
    monkeypatch.setattr("asyncio.to_thread", _inline_to_thread)
    monkeypatch.setattr(sm, "logger", MagicMock())
    monkeypatch.setattr(
        sm,
        "_load_json_file",
        lambda p: [{"id": "1", "a": 1}, {"id": "2", "a": 2}],
    )

    await sm._ingest_file_to_index("idx", tmp_path / "refresh-fail.json")

    sm.data_manager.elastic_service.client.indices.refresh.assert_awaited_once_with(
        index="idx"
    )
    sm.logger.error.assert_called()


def test_load_json_file_reads_content(tmp_path):
    """_load_json_file reads JSON from disk."""
    path = tmp_path / "x.json"
    data = {"a": 1}
    path.write_text(json.dumps(data), encoding="utf-8")

    sm = StartupManager(elastic_service=MagicMock(), resources_root=tmp_path)
    out = sm._load_json_file(path)
    assert out == data


@pytest.mark.asyncio
async def test_setup_indices_calls_reindex(tmp_path, monkeypatch):
    """Verifies that ReindexManager.run() is called during setup_indices."""
    mappings_dir = tmp_path / "mappings" / "dynamic"
    mappings_dir.mkdir(parents=True)
    (mappings_dir / "books.json").write_text(
        json.dumps({"mappings": {}}), encoding="utf-8"
    )

    sm = StartupManager(elastic_service=MagicMock(), resources_root=tmp_path)

    sm.data_manager.elastic_service = AsyncMock()
    sm.data_manager.elastic_service.create_index = AsyncMock(return_value={"ack": True})

    called = []

    class DummyReindexManager:
        def __init__(
            self, es_service, index_name, mappings_dir, data_manager, environment
        ):
            called.append(index_name)

        async def run(self):
            called.append("ran")

    monkeypatch.setattr(
        "app.managers.startup_manager.ReindexManager", DummyReindexManager
    )

    # Mock settings to provide environment
    mock_settings = MagicMock()
    mock_settings.ENVIRONMENT = "test"
    monkeypatch.setattr("app.managers.startup_manager.settings", mock_settings)

    await sm._setup_indices()

    assert "books" in called
    assert "ran" in called


def _make_already_exists_error(index_name: str) -> BadRequestError:
    return BadRequestError(
        message="Index already exists",
        meta=ApiResponseMeta(
            status=400, headers={}, http_version="1.1", duration=0.1, node="test-node"
        ),
        body={
            "error": {
                "type": "resource_already_exists_exception",
                "reason": f"index [{index_name}/123] already exists",
            },
            "status": 400,
        },
    )


@pytest.mark.asyncio
async def test_setup_indices_reindex_skips_create_and_alias_versioned(
    tmp_path, monkeypatch
):
    """If reindex happens, StartupManager must not create main_{index}."""
    mappings_dir = tmp_path / "mappings" / "dynamic"
    mappings_dir.mkdir(parents=True)
    (mappings_dir / "books.json").write_text(
        json.dumps({"mappings": {}}), encoding="utf-8"
    )

    sm = StartupManager(elastic_service=MagicMock(), resources_root=tmp_path)

    es = MagicMock()
    es.create_index = AsyncMock()
    es.update_aliases = AsyncMock()
    es.index_exists = AsyncMock(return_value=True)  # alias/logical exists after reindex
    sm.data_manager.elastic_service = es

    class DummyReindexManager:
        def __init__(
            self, es_service, index_name, mappings_dir, data_manager, environment
        ):
            self.es = es_service
            self.index_name = index_name

        async def run(self):
            new_idx = "main_books_v20250101_010203"
            await self.es.create_index(index=new_idx, mappings={}, settings_config=None)
            await self.es.update_aliases(self.index_name, new_idx)

    monkeypatch.setattr(
        "app.managers.startup_manager.ReindexManager", DummyReindexManager
    )

    # Mock settings to provide environment
    mock_settings = MagicMock()
    mock_settings.ENVIRONMENT = "test"
    monkeypatch.setattr("app.managers.startup_manager.settings", mock_settings)

    await sm._setup_indices()

    created_indices = [
        call.kwargs.get("index") for call in es.create_index.await_args_list
    ]
    assert "main_books" not in created_indices
    assert any(name and name.startswith("main_books_v") for name in created_indices)

    assert es.update_aliases.await_count == 1
    args, kwargs = es.update_aliases.await_args
    assert args[0] == "books"
    assert args[1].startswith("main_books_v")


@pytest.mark.asyncio
async def test_seed_data_logs_success_on_completion(tmp_path, monkeypatch, caplog):
    """Successful seed processing logs an info message."""
    # Arrange: create a couple of seed files that upsert successfully
    seed_dir = tmp_path / "seed_data"
    sub = seed_dir / "patients"
    seed_dir.mkdir(parents=True)
    sub.mkdir(parents=True)
    (seed_dir / "books.json").write_text("[]", encoding="utf-8")
    (sub / "p1.json").write_text("[]", encoding="utf-8")

    sm = StartupManager(elastic_service=MagicMock(), resources_root=tmp_path)

    calls = []

    async def fake_upsert(index, path):
        calls.append((index, Path(path).name))

    monkeypatch.setattr(sm, "_ingest_file_to_index", fake_upsert)

    with caplog.at_level(logging.INFO):
        await sm._seed_data()

    # Assert: both files processed…
    assert ("books", "books.json") in calls
    assert ("patients", "p1.json") in calls
    # …and success log emitted
    assert any("All seed documents processed." in rec.message for rec in caplog.records)


@pytest.mark.asyncio
async def test_seed_data_logs_error_and_raises_on_upsert_failure(
    tmp_path, monkeypatch, caplog
):
    """If _upsert_file_to_index raises, the error is logged and re-raised."""
    # Arrange: create seed_data with two files so we can prove it stops after failure
    seed_dir = tmp_path / "seed_data"
    seed_dir.mkdir(parents=True)
    (seed_dir / "alpha.json").write_text("[]", encoding="utf-8")
    (seed_dir / "beta.json").write_text("[]", encoding="utf-8")

    sm = StartupManager(elastic_service=MagicMock(), resources_root=tmp_path)

    calls = []

    async def fake_upsert(index, path):
        calls.append(Path(path).name)
        # Fail on the first file to hit the except path
        raise RuntimeError("boom")

    monkeypatch.setattr(sm, "_ingest_file_to_index", fake_upsert)

    with caplog.at_level(logging.ERROR), pytest.raises(RuntimeError, match="boom"):
        await sm._seed_data()

    # Assert: error was logged with file name, and only the first file attempted
    assert any(
        "Failed to process seed file" in rec.message and "alpha.json" in rec.message
        for rec in caplog.records
    )
    assert calls == ["alpha.json"]  # did not proceed to beta.json

    # Also ensure we did NOT log the success message
    assert not any(
        "All seed documents processed." in rec.message for rec in caplog.records
    )


@pytest.mark.asyncio
async def test_run_sets_status_complete_and_marks_ready_on_success(
    monkeypatch, tmp_path, caplog
):
    """run() sets in_progress -> complete and marks ready on success."""
    # Patch status functions on the module
    import app.managers.startup_manager as sm_mod

    calls = []

    def _in_progress():
        calls.append("in_progress")

    def _complete():
        calls.append("complete")

    marked = {"ready": 0}

    def _mark_ready():
        marked["ready"] += 1
        calls.append("mark_ready")

    monkeypatch.setattr(
        sm_mod, "set_status_in_progress", AsyncMock(side_effect=_in_progress)
    )
    monkeypatch.setattr(sm_mod, "set_status_complete", AsyncMock(side_effect=_complete))
    monkeypatch.setattr(
        sm_mod, "mark_bootstrap_ready", AsyncMock(side_effect=_mark_ready)
    )
    # If set_status_error were called, we'd notice by raising
    monkeypatch.setattr(
        sm_mod,
        "set_status_error",
        AsyncMock(
            side_effect=lambda *_: (_ for _ in ()).throw(
                AssertionError("set_status_error should not be called")
            )
        ),
    )

    sm = StartupManager(elastic_service=MagicMock(), resources_root=tmp_path)

    # Make setup + seed succeed
    monkeypatch.setattr(sm, "_setup_indices", AsyncMock(return_value=None))
    monkeypatch.setattr(sm, "_seed_data", AsyncMock(return_value=None))

    with caplog.at_level(logging.DEBUG):
        await sm.run()

    # Order: in_progress first, then complete, then mark_ready
    assert calls[:1] == ["in_progress"]
    assert "complete" in calls
    assert "mark_ready" in calls
    assert calls.index("complete") < calls.index("mark_ready")
    assert marked["ready"] == 1


@pytest.mark.asyncio
async def test_run_sets_status_error_and_re_raises(monkeypatch, tmp_path, caplog):
    """run() sets error status with message and re-raises on failure."""
    import app.managers.startup_manager as sm_mod

    seen = {"in_progress": 0, "complete": 0, "mark_ready": 0, "error_msgs": []}

    monkeypatch.setattr(
        sm_mod,
        "set_status_in_progress",
        AsyncMock(
            side_effect=lambda: seen.__setitem__("in_progress", seen["in_progress"] + 1)
        ),
    )
    monkeypatch.setattr(
        sm_mod,
        "set_status_complete",
        AsyncMock(
            side_effect=lambda: seen.__setitem__("complete", seen["complete"] + 1)
        ),
    )
    monkeypatch.setattr(
        sm_mod,
        "mark_bootstrap_ready",
        AsyncMock(
            side_effect=lambda: seen.__setitem__("mark_ready", seen["mark_ready"] + 1)
        ),
    )
    monkeypatch.setattr(
        sm_mod,
        "set_status_error",
        AsyncMock(side_effect=lambda msg: seen["error_msgs"].append(msg)),
    )

    sm = StartupManager(elastic_service=MagicMock(), resources_root=tmp_path)
    # Fail during setup
    monkeypatch.setattr(
        sm, "_setup_indices", AsyncMock(side_effect=RuntimeError("boom"))
    )
    monkeypatch.setattr(sm, "_seed_data", AsyncMock(return_value=None))

    with caplog.at_level(logging.ERROR), pytest.raises(RuntimeError, match="boom"):
        await sm.run()

    assert seen["in_progress"] == 1
    assert seen["complete"] == 0
    assert seen["mark_ready"] == 0
    assert any(msg.startswith("RuntimeError: boom") for msg in seen["error_msgs"])
    assert any(
        "Bootstrap failed: RuntimeError: boom" in r.message for r in caplog.records
    )


@pytest.mark.asyncio
async def test_run_calls_apply_defaults_after_seed(monkeypatch, tmp_path):
    """run() calls _setup_indices -> _seed_data -> _apply_defaults_to_all_indices."""
    import app.managers.startup_manager as sm_mod

    monkeypatch.setattr(sm_mod, "set_status_in_progress", AsyncMock(return_value=None))
    monkeypatch.setattr(sm_mod, "set_status_complete", AsyncMock(return_value=None))
    monkeypatch.setattr(sm_mod, "set_status_error", AsyncMock(return_value=None))
    monkeypatch.setattr(sm_mod, "mark_bootstrap_ready", AsyncMock(return_value=None))

    sm = StartupManager(elastic_service=MagicMock(), resources_root=tmp_path)

    calls = []
    monkeypatch.setattr(
        sm, "_setup_indices", AsyncMock(side_effect=lambda: calls.append("setup"))
    )
    monkeypatch.setattr(
        sm, "_seed_data", AsyncMock(side_effect=lambda: calls.append("seed"))
    )
    monkeypatch.setattr(
        sm,
        "_apply_defaults_to_all_indices",
        AsyncMock(side_effect=lambda: calls.append("defaults")),
    )

    await sm.run()
    assert calls == ["setup", "seed", "defaults"]


@pytest.mark.asyncio
async def test_apply_defaults_to_all_indices_skips_when_no_mappings_dir(
    tmp_path, monkeypatch
):
    """No mappings dir => no defaults hydration calls."""
    # Do NOT create tmp_path / "mappings"
    sm = StartupManager(elastic_service=MagicMock(), resources_root=tmp_path)
    sm.data_manager.apply_schema_defaults = AsyncMock()

    await sm._apply_defaults_to_all_indices()
    sm.data_manager.apply_schema_defaults.assert_not_awaited()


@pytest.mark.asyncio
async def test_apply_defaults_to_all_indices_skips_when_empty(tmp_path, monkeypatch):
    """Empty mappings dir => no defaults hydration calls."""
    (tmp_path / "mappings").mkdir(parents=True)
    sm = StartupManager(elastic_service=MagicMock(), resources_root=tmp_path)
    sm.data_manager.apply_schema_defaults = AsyncMock()

    await sm._apply_defaults_to_all_indices()
    sm.data_manager.apply_schema_defaults.assert_not_awaited()


@pytest.mark.asyncio
async def test_apply_defaults_to_all_indices_invokes_for_each_mapping(
    tmp_path, monkeypatch
):
    """One call per mapping file; index alias is file stem."""
    mappings_dir = tmp_path / "mappings" / "dynamic"
    mappings_dir.mkdir(parents=True)

    # contents don't matter; presence of *.json triggers iteration
    (mappings_dir / "books.json").write_text(
        json.dumps({"mappings": {}}), encoding="utf-8"
    )
    (mappings_dir / "claims.json").write_text(
        json.dumps({"mappings": {}}), encoding="utf-8"
    )

    sm = StartupManager(elastic_service=MagicMock(), resources_root=tmp_path)
    sm.data_manager.apply_schema_defaults = AsyncMock(
        return_value={"updated": 0, "total": 0}
    )

    await sm._apply_defaults_to_all_indices()

    called_indices = [
        c.kwargs["index"] if c.kwargs else c.args[0]
        for c in sm.data_manager.apply_schema_defaults.await_args_list
    ]
    assert set(called_indices) == {"books", "claims"}


@pytest.mark.asyncio
async def test_apply_defaults_to_all_indices_logs_error_and_continues(
    tmp_path, monkeypatch, caplog
):
    """If one index hydration fails, it logs error but continues with the rest."""
    mappings_dir = tmp_path / "mappings" / "dynamic"
    mappings_dir.mkdir(parents=True)
    (mappings_dir / "first.json").write_text(
        json.dumps({"mappings": {}}), encoding="utf-8"
    )
    (mappings_dir / "second.json").write_text(
        json.dumps({"mappings": {}}), encoding="utf-8"
    )

    sm = StartupManager(elastic_service=MagicMock(), resources_root=tmp_path)

    async def _apply(index: str):
        if index == "first":
            raise RuntimeError("boom")
        return {"updated": 1, "total": 1}

    sm.data_manager.apply_schema_defaults = AsyncMock(side_effect=_apply)

    with caplog.at_level(logging.ERROR):
        await sm._apply_defaults_to_all_indices()

    # second still called despite first raising
    indices_called = [
        c.kwargs["index"] if c.kwargs else c.args[0]
        for c in sm.data_manager.apply_schema_defaults.await_args_list
    ]
    assert set(indices_called) == {"first", "second"}

    assert any(
        "Failed applying defaults for 'first'" in rec.message for rec in caplog.records
    )


class TestGetResourceRootDir:
    """Test get_resource_root_dir function for both branches."""

    def test_returns_default_app_resources_when_bootstrap_seed_dir_not_set(
        self, monkeypatch
    ):
        """When BOOTSTRAP_SEED_DIR is None/empty, returns app/resources."""
        import app.managers.startup_manager as sm_mod

        # Ensure BOOTSTRAP_SEED_DIR is falsy
        monkeypatch.setattr(sm_mod.settings, "BOOTSTRAP_SEED_DIR", None)

        result = get_resource_root_dir()

        # Should end with app/resources
        assert result.name == "resources"
        assert result.parent.name == "app"
        assert result.exists()  # Should be a real directory in the project

    def test_returns_default_app_resources_when_bootstrap_seed_dir_empty_string(
        self, monkeypatch
    ):
        """When BOOTSTRAP_SEED_DIR is empty string, returns app/resources."""
        import app.managers.startup_manager as sm_mod

        monkeypatch.setattr(sm_mod.settings, "BOOTSTRAP_SEED_DIR", "")

        result = get_resource_root_dir()

        assert result.name == "resources"
        assert result.parent.name == "app"

    def test_returns_custom_path_when_bootstrap_seed_dir_set(self, monkeypatch):
        """When BOOTSTRAP_SEED_DIR is set, returns custom path from root."""
        import app.managers.startup_manager as sm_mod

        # Use a relative path like what's in .env
        custom_path = "custom/seed/location"
        monkeypatch.setattr(sm_mod.settings, "BOOTSTRAP_SEED_DIR", custom_path)

        result = get_resource_root_dir()

        # Should contain the custom path components (check using parts)
        assert result.parts[-3:] == ("custom", "seed", "location")
        # Should be absolute path
        assert result.is_absolute()

    def test_custom_path_resolves_from_service_root(self, monkeypatch):
        """Verify custom path is resolved from service root directory."""
        import app.managers.startup_manager as sm_mod

        # Set a path that goes up and then into a sibling directory
        custom_path = "../sibling-project/data"
        monkeypatch.setattr(sm_mod.settings, "BOOTSTRAP_SEED_DIR", custom_path)

        result = get_resource_root_dir()

        # Result should be an absolute path
        assert result.is_absolute()
        # Should contain the final component
        assert result.name == "data"
        assert result.parent.name == "sibling-project"
