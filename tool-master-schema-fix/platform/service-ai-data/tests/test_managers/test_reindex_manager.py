"""Tests for ReindexManager."""

import json
from pathlib import Path
from unittest.mock import ANY, AsyncMock, MagicMock, call, patch

import pytest
from elasticsearch import BadRequestError

from app.managers.reindex_manager import ReindexManager


def _mk_mapping_file(tmp_path: Path, index: str, mapping_obj: dict) -> Path:
    mdir = tmp_path / "mappings" / "dynamic"
    mdir.mkdir(parents=True, exist_ok=True)
    p = mdir / f"{index}.json"
    p.write_text(json.dumps(mapping_obj), encoding="utf-8")
    return p


def _mk_es_service() -> MagicMock:
    es = MagicMock()
    es.index_exists = AsyncMock()
    es.get_mapping = AsyncMock()
    es.create_index = AsyncMock()
    es.reindex = AsyncMock()
    es.delete_index = AsyncMock()
    es.resolve_alias = AsyncMock()
    es.update_aliases = AsyncMock()
    es.get_indices_by_pattern = AsyncMock(return_value=[])
    return es


@pytest.fixture
def feature_flag_provider_override():
    """Patch FeatureFlagClient's APIClient to control feature flag evaluation.

    Replaces the APIClient used by library_ai_feature_flags.feature_flags with
    an async-context-manager mock whose .post() returns controlled values.
    """
    patch_targets = []

    def _make_response(value_or_exc):
        """Build a mock HTTP response whose .json() returns {value, reason}."""
        if isinstance(value_or_exc, Exception):
            raise value_or_exc
        mock_resp = MagicMock()
        mock_resp.json.return_value = value_or_exc
        return mock_resp

    def _configure(return_value_or_side_effect):
        """Start a patch and return the underlying AsyncMock for .post()."""
        if isinstance(return_value_or_side_effect, list):
            responses = return_value_or_side_effect
            side_effects = [
                _make_response(r) if not isinstance(r, Exception) else r
                for r in responses
            ]
            mock_post = AsyncMock(side_effect=side_effects)
        elif isinstance(return_value_or_side_effect, Exception):
            mock_post = AsyncMock(side_effect=return_value_or_side_effect)
        else:
            resp = MagicMock()
            resp.json.return_value = return_value_or_side_effect
            mock_post = AsyncMock(return_value=resp)

        # Build a mock APIClient class that acts as an async context manager
        mock_inner = AsyncMock()
        mock_inner.post = mock_post
        mock_ctx = MagicMock()
        mock_ctx.__aenter__ = AsyncMock(return_value=mock_inner)
        mock_ctx.__aexit__ = AsyncMock(return_value=None)
        mock_api_client_cls = MagicMock(return_value=mock_ctx)

        p = patch(
            "library_ai_feature_flags.feature_flags.APIClient", mock_api_client_cls
        )
        p.start()
        patch_targets.append(p)
        return mock_post

    try:
        yield _configure
    finally:
        for p in patch_targets:
            p.stop()


@pytest.mark.asyncio
async def test_run_skips_if_index_does_not_exist(tmp_path):
    """If index does not exist, reindex is skipped."""
    service = MagicMock()
    service.index_exists = AsyncMock(return_value=False)

    reindexer = ReindexManager(
        service, "nonexistent_index", mappings_dir=tmp_path / "mappings"
    )
    await reindexer.run()

    service.get_mapping.assert_not_called()


@pytest.mark.asyncio
async def test_run_skips_if_mappings_identical(tmp_path):
    """If mappings are identical, reindex is skipped."""
    mapping = {"properties": {"id": {"type": "keyword"}}}
    _mk_mapping_file(tmp_path, "books", mapping)

    service = MagicMock()
    service.index_exists = AsyncMock(return_value=True)
    # Simulate ES shape
    service.get_mapping = AsyncMock(return_value={"mappings": mapping})

    reindexer = ReindexManager(service, "books", mappings_dir=tmp_path / "mappings")
    reindexer.logger = MagicMock()

    await reindexer.run()

    service.reindex.assert_not_called()
    service.create_index.assert_not_called()


@pytest.mark.asyncio
async def test_run_executes_reindex_if_mappings_differ(tmp_path):
    """Triggers reindex if mappings differ, and handles all steps."""
    old_mapping = {"properties": {"id": {"type": "keyword"}}}
    new_mapping = {"properties": {"id": {"type": "keyword"}, "extra": {"type": "text"}}}

    _mk_mapping_file(tmp_path, "claims", new_mapping)

    service = MagicMock()
    service.index_exists = AsyncMock(return_value=True)
    # Simulate ES shape without 'mappings' wrapper too — canonicalizer handles it
    service.get_mapping = AsyncMock(return_value=old_mapping)
    service.create_index = AsyncMock()
    service.reindex = AsyncMock(return_value={"created": 100})
    service.delete_index = AsyncMock()
    service.resolve_alias = AsyncMock(return_value=["claims_v20240901_123456"])
    service.update_aliases = AsyncMock()
    service.get_indices_by_pattern = AsyncMock(return_value=[])

    reindexer = ReindexManager(service, "claims", mappings_dir=tmp_path / "mappings")
    reindexer.logger = MagicMock()

    await reindexer.run()

    service.create_index.assert_awaited_once_with(index=ANY, mappings=new_mapping)
    service.reindex.assert_awaited_once()
    service.delete_index.assert_any_await("claims_v20240901_123456")


def test_load_target_mapping_reads_file(tmp_path):
    """Target mapping file is read correctly (raw contents)."""
    sample = {"mappings": {"properties": {"id": {"type": "keyword"}}}}
    _mk_mapping_file(tmp_path, "books", sample)

    service = MagicMock()
    reindexer = ReindexManager(service, "books", mappings_dir=tmp_path / "mappings")

    result = reindexer._load_target_mapping()
    assert result == sample


# ---------------------------
# New tests for dynamic-aware comparison
# ---------------------------


@pytest.mark.asyncio
async def test_dynamic_pruning_skips_reindex_when_extras_allowed(tmp_path):
    """Test that extras are pruned when target allows dynamic fields.

    If target allows dynamic fields (default True) at nodes, extra fields present
    in ES but not in target should be pruned from comparison – no reindex.
    """
    # Target mapping (no explicit dynamic at root => treated as True)
    target = {
        "properties": {
            "known": {"type": "keyword"},
            "obj": {
                "type": "object",
                "dynamic": True,
                "properties": {"a": {"type": "keyword"}},
            },
        }
    }

    # ES mapping has extra fields top-level and inside obj
    current = {
        "mappings": {
            "properties": {
                "known": {"type": "keyword"},
                "extra_top": {"type": "text"},
                "obj": {
                    "type": "object",
                    "properties": {
                        "a": {"type": "keyword"},
                        "b_extra": {"type": "text"},
                    },
                },
            }
        }
    }

    _mk_mapping_file(tmp_path, "dyn", target)

    service = MagicMock()
    service.index_exists = AsyncMock(return_value=True)
    service.get_mapping = AsyncMock(return_value=current)
    service.reindex = AsyncMock()
    service.create_index = AsyncMock()
    service.resolve_alias = AsyncMock(return_value=["dyn_v20240901_000000"])
    service.update_aliases = AsyncMock()
    service.delete_index = AsyncMock()
    service.get_indices_by_pattern = AsyncMock(return_value=[])

    reindexer = ReindexManager(service, "dyn", mappings_dir=tmp_path / "mappings")
    reindexer.logger = MagicMock()

    await reindexer.run()

    # Because extra fields should be pruned from comparison, no reindex should occur
    service.reindex.assert_not_called()
    service.create_index.assert_not_called()


@pytest.mark.asyncio
async def test_dynamic_strict_triggers_reindex_on_extra_fields(tmp_path):
    """Test that extras are NOT pruned when target disallows dynamic fields.

    If target disallows dynamic fields (dynamic: false/strict), extras present
    in ES should NOT be pruned and should trigger a reindex.
    """
    target = {
        "dynamic": "strict",
        "properties": {
            "known": {"type": "keyword"},
            "obj": {
                "type": "object",
                "dynamic": False,
                "properties": {"a": {"type": "keyword"}},
            },
        },
    }

    current = {
        "mappings": {
            "properties": {
                "known": {"type": "keyword"},
                "extra_top": {"type": "text"},
                "obj": {
                    "type": "object",
                    "properties": {
                        "a": {"type": "keyword"},
                        "b_extra": {"type": "text"},
                    },
                },
            }
        }
    }

    _mk_mapping_file(tmp_path, "dyn_strict", target)

    service = MagicMock()
    service.index_exists = AsyncMock(return_value=True)
    service.get_mapping = AsyncMock(return_value=current)
    service.create_index = AsyncMock()
    service.reindex = AsyncMock(return_value={"created": 50})
    service.resolve_alias = AsyncMock(return_value=["dyn_strict_v20240901_000000"])
    service.update_aliases = AsyncMock()
    service.delete_index = AsyncMock()
    service.get_indices_by_pattern = AsyncMock(return_value=[])

    reindexer = ReindexManager(
        service, "dyn_strict", mappings_dir=tmp_path / "mappings"
    )
    reindexer.logger = MagicMock()

    await reindexer.run()

    service.create_index.assert_awaited_once()
    service.reindex.assert_awaited_once()


@pytest.mark.asyncio
async def test_deletes_non_alias_index_before_alias_update(tmp_path):
    """Test if current name is a non-alias index, it is deleted before alias update.

    If resolve_alias returns [], the current name is an index (not an alias) and
    should be deleted before alias update.
    """
    new_mapping = {"properties": {"id": {"type": "keyword"}, "extra": {"type": "text"}}}
    _mk_mapping_file(tmp_path, "docs", new_mapping)

    service = MagicMock()
    # First existence check: True; Step-3 existence check: True as well
    service.index_exists = AsyncMock(side_effect=[True, True])
    # Force a diff by returning a mapping without 'extra'
    service.get_mapping = AsyncMock(
        return_value={"properties": {"id": {"type": "keyword"}}}
    )
    service.create_index = AsyncMock()
    service.reindex = AsyncMock(return_value={"created": 10})
    service.resolve_alias = AsyncMock(return_value=[])
    service.update_aliases = AsyncMock()
    service.delete_index = AsyncMock()
    service.get_indices_by_pattern = AsyncMock(return_value=[])

    reindexer = ReindexManager(service, "docs", mappings_dir=tmp_path / "mappings")
    reindexer.logger = MagicMock()

    await reindexer.run()

    # Ensure we delete the non-alias index named "docs" before updating alias
    service.delete_index.assert_any_await("docs")
    service.update_aliases.assert_awaited_once()


@pytest.mark.asyncio
async def test_run_skips_if_mappings_identical_incl_dynamic_true_normalization(
    tmp_path,
):
    """Identical mappings (even if one side omits dynamic:true) => no reindex."""
    # Target explicitly has dynamic:true; ES omits it (default true).
    target = {"mappings": {"properties": {"id": {"type": "keyword"}}, "dynamic": True}}
    _mk_mapping_file(tmp_path, "books", target)

    es = _mk_es_service()
    es.index_exists.return_value = True
    # ES shape returns only properties (no dynamic key at root)
    es.get_mapping.return_value = {
        "mappings": {"properties": {"id": {"type": "keyword"}}}
    }

    r = ReindexManager(es, "books", tmp_path / "mappings")
    await r.run()

    es.create_index.assert_not_awaited()
    es.reindex.assert_not_awaited()


@pytest.mark.asyncio
async def test_dynamic_strict_triggers_reindex_on_extras(tmp_path):
    """Extras are NOT ignored when target is strict/false—should reindex."""
    target = {
        "mappings": {
            "dynamic": "strict",
            "properties": {
                "known": {"type": "keyword"},
                "obj": {
                    "type": "object",
                    "dynamic": False,
                    "properties": {"a": {"type": "keyword"}},
                },
            },
        }
    }
    _mk_mapping_file(tmp_path, "strict", target)

    current = {
        "mappings": {
            "properties": {
                "known": {"type": "keyword"},
                "extra_top": {"type": "text"},
                "obj": {
                    "type": "object",
                    "properties": {
                        "a": {"type": "keyword"},
                        "b_extra": {"type": "text"},
                    },
                },
            }
        }
    }

    es = _mk_es_service()
    es.index_exists.return_value = True
    es.get_mapping.return_value = current
    es.resolve_alias.return_value = ["strict_v20240901_000000"]
    es.reindex.return_value = {"created": 75}

    r = ReindexManager(es, "strict", tmp_path / "mappings")
    await r.run()

    # New versioned index created using target mapping
    es.create_index.assert_awaited_once()
    # Ensure hydration_script=None and reasonable dest naming
    args, kwargs = es.reindex.await_args
    assert kwargs["source_index"] == "strict"
    assert kwargs["hydration_script"] is None
    assert kwargs["dest_index"].startswith("main_strict_v")

    # Old index deleted post-alias update
    es.delete_index.assert_any_await("strict_v20240901_000000")


@pytest.mark.asyncio
async def test_create_index_non_rae_cleans_up_and_reraises(tmp_path):
    """On create_index BadRequest (non-RAE), delete the new index and re-raise."""
    target = {
        "mappings": {
            "properties": {"id": {"type": "keyword"}, "extra": {"type": "text"}}
        }
    }
    _mk_mapping_file(tmp_path, "claims", target)

    es = _mk_es_service()
    es.index_exists.return_value = True
    es.get_mapping.return_value = {
        "mappings": {"properties": {"id": {"type": "keyword"}}}
    }

    def bad_request_error():
        return BadRequestError(
            message="parse",
            meta=MagicMock(status=400),
            body={"error": {"type": "parse_exception", "reason": "bad mapping"}},
        )

    es.create_index.side_effect = bad_request_error()

    r = ReindexManager(es, "claims", tmp_path / "mappings")

    with pytest.raises(BadRequestError):
        await r.run()

    # Ensure we tried to clean up the just-attempted new index (prefix assertion)
    # We don't know the exact timestamp suffix, so assert prefix.
    assert any(
        (
            call_args.args
            and isinstance(call_args.args[0], str)
            and call_args.args[0].startswith("main_claims_v")
        )
        or (call_args.kwargs.get("index", "").startswith("main_claims_v"))
        for call_args in es.delete_index.await_args_list
    )


@pytest.mark.asyncio
async def test_create_index_rae_warns_and_continues(tmp_path):
    """If create_index hits resource_already_exists_exception, continue to reindex."""
    target = {
        "mappings": {
            "properties": {"id": {"type": "keyword"}, "extra": {"type": "text"}}
        }
    }
    _mk_mapping_file(tmp_path, "work", target)

    es = _mk_es_service()
    es.index_exists.return_value = True
    es.get_mapping.return_value = {
        "mappings": {"properties": {"id": {"type": "keyword"}}}
    }
    es.resolve_alias.return_value = ["work_v20240101_010203"]
    es.reindex.return_value = {"created": 25}

    es.create_index.side_effect = BadRequestError(
        message="already exists",
        meta=MagicMock(status=400),
        body={
            "error": {"type": "resource_already_exists_exception", "reason": "exists"}
        },
    )

    r = ReindexManager(es, "work", tmp_path / "mappings")
    await r.run()

    # We attempted reindex even though create hit RAE
    es.reindex.assert_awaited_once()
    # We did NOT try to delete the versioned index on RAE path
    # (we only delete on non-RAE errors)
    assert not any(
        (k := call_args.kwargs.get("index")) and k.startswith("main_work_v")
        for call_args in es.delete_index.await_args_list
    )


# --------------------------
# Targeted helper coverage
# --------------------------


def test_canonicalize_handles_envelopes_and_normalizes_dynamic(tmp_path):
    """_canonicalize_mapping extracts inner mappings, keeps keys, normalizes dynamic."""
    es = _mk_es_service()
    r = ReindexManager(es, "x", tmp_path / "mappings")

    # Envelope shape with dynamic:true and dynamic_templates content
    m = {
        "x": {
            "mappings": {
                "dynamic": True,  # should be omitted
                "properties": {
                    "a": {"type": "keyword"},
                    "obj": {
                        "type": "object",
                        "dynamic": "strict",
                        "properties": {},
                    },  # → False
                },
                "dynamic_templates": [
                    {
                        "kws": {
                            "path_match": "kw.*",
                            "mapping": {"type": "keyword", "dynamic": "true"},  # omit
                        }
                    }
                ],
                "numeric_detection": False,
            }
        }
    }

    out = r._canonicalize_mapping(m)

    # root: dynamic omitted
    assert "dynamic" not in out
    # keep keys
    assert (
        "properties" in out
        and "numeric_detection" in out
        and "dynamic_templates" in out
    )

    # strict normalized to False
    assert out["properties"]["obj"]["dynamic"] is False

    # dynamic_templates inner normalized (no strict, but 'true' should be omitted)
    dts = out["dynamic_templates"]
    assert isinstance(dts, list) and dts
    inner = list(dts[0].values())[0]
    assert "dynamic" not in inner.get("mapping", {})


def test_prune_dynamic_extras_respects_strict_vs_true(tmp_path):
    """_prune_dynamic_extras prunes only where target allows dynamic."""
    es = _mk_es_service()
    r = ReindexManager(es, "x", tmp_path / "mappings")

    current = {
        "properties": {
            "keep": {"type": "keyword"},
            "extra_top": {
                "type": "text"
            },  # should be pruned at root if dynamic allowed
            "obj": {
                "type": "object",
                "properties": {
                    "a": {"type": "keyword"},
                    "b_extra": {"type": "text"},  # should be kept (strict)
                },
            },
        }
    }
    target = {
        "dynamic": True,  # allows pruning at root
        "properties": {
            "keep": {"type": "keyword"},
            "obj": {
                "type": "object",
                "dynamic": False,  # strict: do not prune inside obj
                "properties": {"a": {"type": "keyword"}},
            },
        },
    }

    pruned = r._prune_dynamic_extras(current, target)

    # Root extra removed
    assert "extra_top" not in pruned["properties"]
    # Nested strict: keep b_extra for diff visibility
    assert "b_extra" in pruned["properties"]["obj"]["properties"]


# --------------------------
# Tests for Reprocessing Feature Flag Integration
# --------------------------


@pytest.mark.asyncio
async def test_handle_claim_processing_reset_feature_flag_enabled(
    tmp_path, feature_flag_provider_override
):
    """Test _handle_claim_processing_reset when feature flag is enabled."""
    es = _mk_es_service()
    data_manager = MagicMock()
    data_manager.reset_claim_processing_status = AsyncMock(
        return_value={
            "success": True,
            "updated_count": 41,
            "total_matched": 41,
            "duration_seconds": 0.05,
            "attempts": 1,
            "version_conflicts": 0,
            "timed_out": False,
            "failures": [],
        }
    )

    reindexer = ReindexManager(
        es_service=es,
        index_name="claims",
        mappings_dir=tmp_path / "mappings",
        data_manager=data_manager,
        environment="test",
    )
    reindexer.logger = MagicMock()

    mock_post = feature_flag_provider_override(
        {"value": True, "reason": {"kind": "FALLTHROUGH"}}
    )

    result = await reindexer._handle_claim_processing_reset()

    # Assertions
    assert result["reset_performed"] is True
    assert result["reset_result"]["updated_count"] == 41
    assert result["flag_key"] == "release-plat-ai-7442-reset-claim-processing"
    data_manager.reset_claim_processing_status.assert_awaited_once()
    mock_post.assert_awaited_once()


@pytest.mark.asyncio
async def test_handle_claim_processing_reset_feature_flag_disabled(
    tmp_path, feature_flag_provider_override
):
    """Test _handle_claim_processing_reset when feature flag is disabled."""
    es = _mk_es_service()
    data_manager = MagicMock()
    data_manager.reset_claim_processing_status = AsyncMock()

    reindexer = ReindexManager(
        es_service=es,
        index_name="claims",
        mappings_dir=tmp_path / "mappings",
        data_manager=data_manager,
        environment="test",
    )
    reindexer.logger = MagicMock()

    mock_post = feature_flag_provider_override(
        {"value": False, "reason": {"kind": "FALLTHROUGH"}}
    )

    result = await reindexer._handle_claim_processing_reset()

    # Assertions
    assert result["reset_performed"] is False
    assert result["reason"] == "feature_flag_disabled"
    data_manager.reset_claim_processing_status.assert_not_called()
    mock_post.assert_awaited_once()


@pytest.mark.asyncio
async def test_handle_claim_processing_reset_feature_flag_error(
    tmp_path, feature_flag_provider_override
):
    """Test _handle_claim_processing_reset when feature flag evaluation errors."""
    es = _mk_es_service()
    data_manager = MagicMock()
    data_manager.reset_claim_processing_status = AsyncMock()

    reindexer = ReindexManager(
        es_service=es,
        index_name="claims",
        mappings_dir=tmp_path / "mappings",
        data_manager=data_manager,
        environment="test",
    )
    reindexer.logger = MagicMock()

    reindexer._ff_client.get_variation_detail = AsyncMock(
        side_effect=Exception("Flag evaluation error")
    )

    result = await reindexer._handle_claim_processing_reset()

    # Assertions — get_variation_detail raises, manager catches it and returns defaults
    assert result["reset_performed"] is False
    assert result["reason"] == "feature_flag_disabled"
    data_manager.reset_claim_processing_status.assert_not_called()


@pytest.mark.asyncio
async def test_handle_claim_processing_reset_creates_data_manager_if_none(
    tmp_path, feature_flag_provider_override
):
    """Test _handle_claim_processing_reset creates DataManager if not provided."""
    es = _mk_es_service()

    # Mock DataManager constructor
    with patch("app.managers.reindex_manager.DataManager") as MockDataManager:
        mock_data_manager_instance = MagicMock()
        mock_data_manager_instance.reset_claim_processing_status = AsyncMock(
            return_value={"success": True, "updated_count": 10}
        )
        MockDataManager.return_value = mock_data_manager_instance

        reindexer = ReindexManager(
            es_service=es,
            index_name="claims",
            mappings_dir=tmp_path / "mappings",
            data_manager=None,  # No data manager provided
            environment="test",
        )
        reindexer.logger = MagicMock()

        feature_flag_provider_override(
            {"value": True, "reason": {"kind": "FALLTHROUGH"}}
        )

        result = await reindexer._handle_claim_processing_reset()

    # Assertions
    assert result["reset_performed"] is True
    MockDataManager.assert_called_once_with(es)
    mock_data_manager_instance.reset_claim_processing_status.assert_awaited_once()


@pytest.mark.asyncio
async def test_run_calls_claim_processing_reset_for_claims_index(tmp_path):
    """Test that run() calls _handle_claim_processing_reset for claims index."""
    old_mapping = {"properties": {"id": {"type": "keyword"}}}
    new_mapping = {"properties": {"id": {"type": "keyword"}, "extra": {"type": "text"}}}

    _mk_mapping_file(tmp_path, "claims", new_mapping)

    es = _mk_es_service()
    es.index_exists.return_value = True
    es.get_mapping.return_value = old_mapping
    es.resolve_alias.return_value = ["claims_v20240901_123456"]
    es.reindex.return_value = {"created": 100}

    data_manager = MagicMock()
    data_manager.reset_claim_processing_status = AsyncMock(
        return_value={"success": True, "updated_count": 50}
    )

    reindexer = ReindexManager(
        es_service=es,
        index_name="claims",
        mappings_dir=tmp_path / "mappings",
        data_manager=data_manager,
        environment="test",
    )
    reindexer.logger = MagicMock()

    with patch.object(reindexer, "_handle_claim_processing_reset") as mock_reset:
        mock_reset.return_value = {
            "reset_performed": True,
            "reset_result": {"updated_count": 50},
            "flag_key": "test-flag",
            "flag_reason": {"kind": "FALLTHROUGH"},
        }

        await reindexer.run()

    # Assertions
    mock_reset.assert_awaited_once()
    es.reindex.assert_awaited_once()
    # Verify the final log includes reset info
    reindexer.logger.info.assert_any_call(
        f"Claim processing reset handled: {mock_reset.return_value}"
    )
    # Check for the success log with ANY for the timestamp part
    success_log_found = any(
        "Reindexing completed successfully for claims" in call[0][0]
        and "Documents reindexed: 100" in call[0][0]
        and "Claim processing reset: True" in call[0][0]
        for call in reindexer.logger.info.call_args_list
    )
    assert success_log_found, "Success log with reset info not found"


@pytest.mark.asyncio
async def test_run_does_not_call_claim_processing_reset_for_non_claims_index(tmp_path):
    """Test that run() does NOT call _handle_claim_processing_reset for non-claims."""
    old_mapping = {"properties": {"id": {"type": "keyword"}}}
    new_mapping = {"properties": {"id": {"type": "keyword"}, "extra": {"type": "text"}}}

    _mk_mapping_file(tmp_path, "books", new_mapping)

    es = _mk_es_service()
    es.index_exists.return_value = True
    es.get_mapping.return_value = old_mapping
    es.resolve_alias.return_value = ["books_v20240901_123456"]
    es.reindex.return_value = {"created": 100}

    data_manager = MagicMock()
    data_manager.reset_claim_processing_status = AsyncMock()

    reindexer = ReindexManager(
        es_service=es,
        index_name="books",  # Not "claims"
        mappings_dir=tmp_path / "mappings",
        data_manager=data_manager,
        environment="test",
    )
    reindexer.logger = MagicMock()

    with patch.object(reindexer, "_handle_claim_processing_reset") as mock_reset:
        await reindexer.run()

    # Assertions
    mock_reset.assert_not_called()
    data_manager.reset_claim_processing_status.assert_not_called()
    es.reindex.assert_awaited_once()
    # Check for the success log without reset for non-claims index
    success_log_found = any(
        "Reindexing completed successfully for books" in call[0][0]
        and "Documents reindexed: 100" in call[0][0]
        and "Claim processing reset: False" in call[0][0]
        for call in reindexer.logger.info.call_args_list
    )
    assert success_log_found, "Success log without reset info not found"


@pytest.mark.asyncio
async def test_run_continues_even_if_claim_processing_reset_fails(tmp_path):
    """Test that run() continues even if _handle_claim_processing_reset fails."""
    old_mapping = {"properties": {"id": {"type": "keyword"}}}
    new_mapping = {"properties": {"id": {"type": "keyword"}, "extra": {"type": "text"}}}

    _mk_mapping_file(tmp_path, "claims", new_mapping)

    es = _mk_es_service()
    es.index_exists.return_value = True
    es.get_mapping.return_value = old_mapping
    es.resolve_alias.return_value = ["claims_v20240901_123456"]
    es.reindex.return_value = {"created": 100}

    data_manager = MagicMock()
    data_manager.reset_claim_processing_status = AsyncMock()

    reindexer = ReindexManager(
        es_service=es,
        index_name="claims",
        mappings_dir=tmp_path / "mappings",
        data_manager=data_manager,
        environment="test",
    )
    reindexer.logger = MagicMock()

    with patch.object(reindexer, "_handle_claim_processing_reset") as mock_reset:
        # Mock the method to simulate an exception being caught and handled
        mock_reset.return_value = {
            "reset_performed": False,
            "reason": "error",
            "error": "Reset failed for testing",
        }

        await reindexer.run()

    # Assertions - even though reset failed, reindex should complete
    mock_reset.assert_awaited_once()
    es.reindex.assert_awaited_once()
    es.update_aliases.assert_awaited_once()

    # Check if any error log was called with our expected message
    error_log_found = any(
        "Failed to reset claim_processing status" in call[0][0]
        and "Reset failed for testing" in call[0][0]
        for call in reindexer.logger.error.call_args_list
    )

    # If the error log wasn't found, check if it was logged as info instead
    if not error_log_found:
        info_log_found = any(
            "Claim processing reset handled" in call[0][0]
            and "Reset failed for testing" in call[0][0]
            for call in reindexer.logger.info.call_args_list
        )
        assert (
            info_log_found
        ), "Neither error log nor info log with reset failure was found"
    else:
        assert error_log_found, "Error log with reset failure was not found"


def test_reindex_manager_initialization_with_environment():
    """Test ReindexManager initialization with environment parameter."""
    es = _mk_es_service()

    # Test with default environment
    reindexer1 = ReindexManager(es, "test_index", mappings_dir=Path("/tmp/mappings"))
    assert reindexer1.environment == "dev-env"

    # Test with custom environment
    reindexer2 = ReindexManager(
        es, "test_index", mappings_dir=Path("/tmp/mappings"), environment="production"
    )
    assert reindexer2.environment == "production"

    # Test with data_manager
    data_manager = MagicMock()
    reindexer3 = ReindexManager(
        es,
        "test_index",
        mappings_dir=Path("/tmp/mappings"),
        data_manager=data_manager,
        environment="staging",
    )
    assert reindexer3.data_manager == data_manager
    assert reindexer3.environment == "staging"


@pytest.mark.asyncio
async def test_run_complete_flow_with_claim_processing_reset(
    tmp_path, feature_flag_provider_override
):
    """Test complete reindexing flow for claims index with reset."""
    old_mapping = {"properties": {"id": {"type": "keyword"}}}
    new_mapping = {
        "properties": {"id": {"type": "keyword"}, "new_field": {"type": "text"}}
    }

    _mk_mapping_file(tmp_path, "claims", new_mapping)

    es = _mk_es_service()
    es.index_exists.return_value = True
    es.get_mapping.return_value = old_mapping
    es.resolve_alias.return_value = ["claims_v20240101_000000"]
    es.reindex.return_value = {"created": 2500}

    data_manager = MagicMock()
    data_manager.reset_claim_processing_status = AsyncMock()
    data_manager.reset_claim_processing_status_for_drift = AsyncMock(
        return_value={
            "success": True,
            "updated_count": 41,
            "total_matched": 41,
            "duration_seconds": 0.05,
            "attempts": 1,
            "version_conflicts": 0,
            "timed_out": False,
            "failures": [],
        }
    )

    reindexer = ReindexManager(
        es_service=es,
        index_name="claims",
        mappings_dir=tmp_path / "mappings",
        data_manager=data_manager,
        environment="production",
    )
    reindexer.logger = MagicMock()

    # The fixture returns the mock for APIClient.post;
    # two calls are made: nuke-claims and reset-claim-processing
    mock_post = feature_flag_provider_override(
        [
            {"value": False, "reason": {"kind": "FALLTHROUGH"}},  # nuke-claims
            {"value": True, "reason": {"kind": "FALLTHROUGH"}},  # reset-claim-status
        ]
    )

    await reindexer.run()

    # Assertions for complete flow
    es.create_index.assert_awaited_once()
    es.reindex.assert_awaited_once()
    es.update_aliases.assert_awaited_once()
    es.delete_index.assert_any_await("claims_v20240101_000000")
    data_manager.reset_claim_processing_status_for_drift.assert_awaited_once_with(["new_field"])
    data_manager.reset_claim_processing_status.assert_not_awaited()

    # Verify APIClient.post was called twice (once per flag)
    assert mock_post.await_count == 2


@pytest.mark.asyncio
async def test_run_complete_flow_with_claim_service_reset_via_claim_id(
    tmp_path, feature_flag_provider_override
):
    """Test claim_services drift reset dispatches to claim_id-based reset."""
    old_mapping = {"properties": {"id": {"type": "keyword"}}}
    new_mapping = {
        "properties": {"id": {"type": "keyword"}, "new_field": {"type": "text"}}
    }

    _mk_mapping_file(tmp_path, "claim_services", new_mapping)

    es = _mk_es_service()
    es.index_exists.return_value = True
    es.get_mapping.return_value = old_mapping
    es.resolve_alias.return_value = ["claim_services_v20240101_000000"]
    es.reindex.return_value = {"created": 900}

    data_manager = MagicMock()
    data_manager.reset_claim_processing_status = AsyncMock()
    data_manager.reset_claim_processing_status_for_drift = AsyncMock()
    data_manager.reset_claim_processing_status_for_drift_by_claim_id = AsyncMock(
        return_value={
            "success": True,
            "updated": 12,
            "total_source_docs_missing_fields": 12,
            "total_matched_processing": 12,
            "duration_seconds": 0.05,
            "version_conflicts": 0,
            "failures": [],
        }
    )

    reindexer = ReindexManager(
        es_service=es,
        index_name="claim_services",
        mappings_dir=tmp_path / "mappings",
        data_manager=data_manager,
        environment="production",
    )
    reindexer.logger = MagicMock()

    # The fixture patches APIClient.post; two calls are made: nuke-claims
    # and reset-claim-processing.
    mock_post = feature_flag_provider_override(
        [
            {"value": False, "reason": {"kind": "FALLTHROUGH"}},  # nuke-claims
            {"value": True, "reason": {"kind": "FALLTHROUGH"}},  # reset-service-status
        ]
    )

    await reindexer.run()

    es.create_index.assert_awaited_once()
    es.reindex.assert_awaited_once()
    es.update_aliases.assert_awaited_once()
    es.delete_index.assert_any_await("claim_services_v20240101_000000")
    mock_post.assert_awaited()
    data_manager.reset_claim_processing_status_for_drift_by_claim_id.assert_awaited_once_with(
        "claim_services", ["new_field"]
    )
    data_manager.reset_claim_processing_status_for_drift.assert_not_awaited()
    data_manager.reset_claim_processing_status.assert_not_awaited()


@pytest.mark.asyncio
async def test_run_claim_service_reset_detects_stagging_drift_field(
    tmp_path, feature_flag_provider_override
):
    """Drift detection names the new 'stagging' field and dispatches reset.

    Mirrors real drift: the live ES mapping lacks 'stagging', while the mapping
    file (with 'stagging') is the target, so DeepDiff yields ['stagging'].
    """
    live_mapping = {"properties": {"id": {"type": "keyword"}}}
    target_mapping = {
        "properties": {
            "id": {"type": "keyword"},
            "stagging": {"type": "keyword"},
        }
    }

    _mk_mapping_file(tmp_path, "claim_services", target_mapping)

    es = _mk_es_service()
    es.index_exists.return_value = True
    es.get_mapping.return_value = live_mapping
    es.resolve_alias.return_value = ["claim_services_v20240101_000000"]
    es.reindex.return_value = {"created": 1}

    data_manager = MagicMock()
    data_manager.reset_claim_processing_status = AsyncMock()
    data_manager.reset_claim_processing_status_for_drift = AsyncMock()
    data_manager.reset_claim_processing_status_for_drift_by_claim_id = AsyncMock(
        return_value={
            "success": True,
            "updated": 3,
            "total_source_docs_missing_fields": 3,
            "total_matched_processing": 3,
            "duration_seconds": 0.05,
            "version_conflicts": 0,
            "failures": [],
        }
    )

    reindexer = ReindexManager(
        es_service=es,
        index_name="claim_services",
        mappings_dir=tmp_path / "mappings",
        data_manager=data_manager,
        environment="production",
    )
    reindexer.logger = MagicMock()

    # The fixture patches APIClient.post; two calls are made: nuke-claims
    # and reset-claim-processing.
    mock_post = feature_flag_provider_override(
        [
            {"value": False, "reason": {"kind": "FALLTHROUGH"}},  # nuke-claims
            {"value": True, "reason": {"kind": "FALLTHROUGH"}},  # reset-service-status
        ]
    )

    await reindexer.run()

    mock_post.assert_awaited()
    data_manager.reset_claim_processing_status_for_drift_by_claim_id.assert_awaited_once_with(
        "claim_services", ["stagging"]
    )
    data_manager.reset_claim_processing_status_for_drift.assert_not_awaited()
    data_manager.reset_claim_processing_status.assert_not_awaited()


@pytest.mark.asyncio
async def test_run_claim_encounter_reset_detects_stagging_drift_field(
    tmp_path, feature_flag_provider_override
):
    """Test claim_encounters drift reset dispatches to claim_id-based reset.

    Mirrors real drift: the live ES mapping lacks 'stagging', while the mapping
    file (with 'stagging') is the target, so DeepDiff yields ['stagging'].
    """
    live_mapping = {"properties": {"id": {"type": "keyword"}}}
    target_mapping = {
        "properties": {
            "id": {"type": "keyword"},
            "stagging": {"type": "keyword"},
        }
    }

    _mk_mapping_file(tmp_path, "claim_encounters", target_mapping)

    es = _mk_es_service()
    es.index_exists.return_value = True
    es.get_mapping.return_value = live_mapping
    es.resolve_alias.return_value = ["claim_encounters_v20240101_000000"]
    es.reindex.return_value = {"created": 1}

    data_manager = MagicMock()
    data_manager.reset_claim_processing_status = AsyncMock()
    data_manager.reset_claim_processing_status_for_drift = AsyncMock()
    data_manager.reset_claim_processing_status_for_drift_by_claim_id = AsyncMock(
        return_value={
            "success": True,
            "updated": 3,
            "total_source_docs_missing_fields": 3,
            "total_matched_processing": 3,
            "duration_seconds": 0.05,
            "version_conflicts": 0,
            "failures": [],
        }
    )

    reindexer = ReindexManager(
        es_service=es,
        index_name="claim_encounters",
        mappings_dir=tmp_path / "mappings",
        data_manager=data_manager,
        environment="production",
    )
    reindexer.logger = MagicMock()

    # The fixture patches APIClient.post; two calls are made: nuke-claims
    # and reset-claim-processing.
    mock_post = feature_flag_provider_override(
        [
            {"value": False, "reason": {"kind": "FALLTHROUGH"}},  # nuke-claims
            {"value": True, "reason": {"kind": "FALLTHROUGH"}},  # reset-status
        ]
    )

    await reindexer.run()

    mock_post.assert_awaited()
    data_manager.reset_claim_processing_status_for_drift_by_claim_id.assert_awaited_once_with(
        "claim_encounters", ["stagging"]
    )
    data_manager.reset_claim_processing_status_for_drift.assert_not_awaited()
    data_manager.reset_claim_processing_status.assert_not_awaited()


@pytest.mark.asyncio
async def test_mapping_file_not_found_error(tmp_path):
    """Test that FileNotFoundError is raised when mapping file doesn't exist."""
    es = _mk_es_service()
    es.index_exists.return_value = True

    # Don't create the mapping file
    reindexer = ReindexManager(es, "nonexistent_mapping", tmp_path / "mappings")

    with pytest.raises(FileNotFoundError):
        await reindexer.run()


def test_extract_mappings_dict_various_shapes(tmp_path):
    """Test _extract_mappings_dict with various Elasticsearch mapping shapes."""
    es = _mk_es_service()
    reindexer = ReindexManager(es, "test", tmp_path / "mappings")

    # Test envelope shape
    envelope_mapping = {
        "index_name": {"mappings": {"properties": {"field": {"type": "text"}}}}
    }
    result = reindexer._extract_mappings_dict(envelope_mapping)
    assert result == {"properties": {"field": {"type": "text"}}}

    # Test standard shape
    standard_mapping = {"mappings": {"properties": {"field": {"type": "text"}}}}
    result = reindexer._extract_mappings_dict(standard_mapping)
    assert result == {"properties": {"field": {"type": "text"}}}

    # Test already inner shape
    inner_mapping = {"properties": {"field": {"type": "text"}}}
    result = reindexer._extract_mappings_dict(inner_mapping)
    assert result == {"properties": {"field": {"type": "text"}}}

    # Test empty dict
    result = reindexer._extract_mappings_dict({})
    assert result == {}

    # Test None
    result = reindexer._extract_mappings_dict(None)
    assert result == {}


def test_filter_relevant_keys(tmp_path):
    """Test _filter_relevant_keys keeps only relevant mapping keys."""
    es = _mk_es_service()
    reindexer = ReindexManager(es, "test", tmp_path / "mappings")

    mapping = {
        "properties": {"field": {"type": "text"}},
        "dynamic": True,
        "dynamic_templates": [],
        "date_detection": True,
        "numeric_detection": False,
        "runtime": {},
        "should_be_removed": "this_should_be_filtered_out",
    }

    result = reindexer._filter_relevant_keys(mapping)

    # Check that relevant keys are kept
    assert "properties" in result
    assert "dynamic" in result
    assert "dynamic_templates" in result
    assert "date_detection" in result
    assert "numeric_detection" in result
    assert "runtime" in result

    # Check that irrelevant keys are removed
    assert "should_be_removed" not in result


def test_is_dynamic_allowed(tmp_path):
    """Test _is_dynamic_allowed correctly interprets dynamic values."""
    es = _mk_es_service()
    reindexer = ReindexManager(es, "test", tmp_path / "mappings")

    # Test various dynamic values
    assert reindexer._is_dynamic_allowed({"dynamic": True}) is True
    assert reindexer._is_dynamic_allowed({"dynamic": "true"}) is True
    assert reindexer._is_dynamic_allowed({"dynamic": "TRUE"}) is True
    assert reindexer._is_dynamic_allowed({"dynamic": False}) is False
    assert reindexer._is_dynamic_allowed({"dynamic": "false"}) is False
    assert reindexer._is_dynamic_allowed({"dynamic": "strict"}) is False
    # unknown defaults to True
    assert reindexer._is_dynamic_allowed({"dynamic": "invalid"}) is True
    assert reindexer._is_dynamic_allowed({}) is True  # default when missing


def test_normalize_dynamic_flags_comprehensive(tmp_path):
    """Test _normalize_dynamic_flags with comprehensive examples."""
    es = _mk_es_service()
    reindexer = ReindexManager(es, "test", tmp_path / "mappings")

    # Test complex mapping with nested structures
    mapping = {
        "dynamic": True,  # Should be removed (default true)
        "properties": {
            "field1": {"type": "text"},
            "nested_object": {
                "type": "object",
                "dynamic": "strict",  # Should become False
                "properties": {
                    "nested_field": {"type": "keyword"},
                    "deep_nested": {
                        "type": "object",
                        "dynamic": False,  # Should stay False
                        "properties": {"deep_field": {"type": "text"}},
                    },
                },
            },
            "another_object": {
                "type": "object",  # type should be removed (default)
                "dynamic": "true",  # Should be removed (default true)
                "properties": {
                    "field": {
                        "type": "date",
                        # format should be removed (default)
                        "format": "strict_date_optional_time||epoch_millis",
                    }
                },
            },
        },
        "dynamic_templates": [
            {
                "template1": {
                    "path_match": "*.keyword",
                    "mapping": {
                        "type": "keyword",
                        "dynamic": "true",  # Should be removed
                    },
                }
            }
        ],
    }

    result = reindexer._normalize_dynamic_flags(mapping)

    # Check root dynamic removed
    assert "dynamic" not in result

    # Check nested strict becomes False
    assert result["properties"]["nested_object"]["dynamic"] is False

    # Check nested false stays False - now with proper nesting
    nested_props = result["properties"]["nested_object"]["properties"]
    assert "deep_nested" in nested_props
    assert nested_props["deep_nested"]["dynamic"] is False

    # Check object type removed (default)
    assert "type" not in result["properties"]["another_object"]

    # Check dynamic true removed in nested object
    assert "dynamic" not in result["properties"]["another_object"]

    # Check date format removed (default)
    another_props = result["properties"]["another_object"]["properties"]
    assert "format" not in another_props["field"]

    # Check dynamic templates normalization
    template_mapping = result["dynamic_templates"][0]["template1"]["mapping"]
    assert "dynamic" not in template_mapping


def test_prune_dynamic_extras_edge_cases(tmp_path):
    """Test _prune_dynamic_extras with edge cases."""
    es = _mk_es_service()
    reindexer = ReindexManager(es, "test", tmp_path / "mappings")

    # Test with non-dict properties
    current = {"properties": "not_a_dict"}
    target = {"properties": {"field": {"type": "text"}}}
    result = reindexer._prune_dynamic_extras(current, target)
    assert result == current  # Should return unchanged

    # Test with empty properties
    current = {"properties": {}}
    target = {"properties": {}}
    result = reindexer._prune_dynamic_extras(current, target)
    assert result == current

    # Test pruning when target allows dynamic and current has extras
    current = {
        "properties": {
            "common": {"type": "text"},
            "extra1": {"type": "keyword"},
            "extra2": {"type": "integer"},
        }
    }
    target = {"dynamic": True, "properties": {"common": {"type": "text"}}}
    result = reindexer._prune_dynamic_extras(current, target)
    assert "common" in result["properties"]
    assert "extra1" not in result["properties"]
    assert "extra2" not in result["properties"]

    # Test no pruning when target is strict
    current = {"properties": {"common": {"type": "text"}, "extra": {"type": "keyword"}}}
    target = {"dynamic": "strict", "properties": {"common": {"type": "text"}}}
    result = reindexer._prune_dynamic_extras(current, target)
    assert "common" in result["properties"]
    assert "extra" in result["properties"]  # Should be kept due to strict


def test_reindex_manager_with_default_mappings_dir():
    """Test ReindexManager initialization with default mappings directory."""
    es = _mk_es_service()

    # This should not raise an error even if the default path doesn't exist
    # The actual file access happens in _load_target_mapping which is tested separately
    reindexer = ReindexManager(es, "test_index")

    assert reindexer.index_name == "test_index"
    assert reindexer.environment == "dev-env"
    assert reindexer.data_manager is None


@pytest.mark.asyncio
async def test_run_handles_all_steps_successfully(tmp_path):
    """Test the complete run method with all steps executed successfully."""
    old_mapping = {"properties": {"id": {"type": "keyword"}}}
    new_mapping = {
        "properties": {"id": {"type": "keyword"}, "new_field": {"type": "text"}}
    }

    _mk_mapping_file(tmp_path, "test_index", new_mapping)

    es = _mk_es_service()
    es.index_exists.return_value = True
    es.get_mapping.return_value = old_mapping
    es.resolve_alias.return_value = ["test_index_v20240101_000000"]
    es.reindex.return_value = {"created": 500}

    reindexer = ReindexManager(
        es_service=es,
        index_name="test_index",
        mappings_dir=tmp_path / "mappings",
        environment="test",
    )
    reindexer.logger = MagicMock()

    await reindexer.run()

    # Verify all steps were called
    es.index_exists.assert_awaited_once_with("test_index")
    es.get_mapping.assert_awaited_once_with("test_index")
    es.create_index.assert_awaited_once()
    es.reindex.assert_awaited_once()
    es.resolve_alias.assert_awaited_once_with("test_index")
    es.update_aliases.assert_awaited_once()
    es.delete_index.assert_any_await("test_index_v20240101_000000")

    # Check for the success log for non-claims index
    success_log_found = any(
        "Reindexing completed successfully for test_index" in call[0][0]
        and "Documents reindexed: 500" in call[0][0]
        and "Claim processing reset: False" in call[0][0]
        for call in reindexer.logger.info.call_args_list
    )
    assert success_log_found, "Success log without reset info not found"


@pytest.mark.asyncio
async def test_run_deletes_old_versioned_indices_by_pattern(tmp_path):
    """Test that run() deletes old versioned indices found by pattern."""
    old_mapping = {"properties": {"id": {"type": "keyword"}}}
    new_mapping = {"properties": {"id": {"type": "keyword"}, "extra": {"type": "text"}}}

    _mk_mapping_file(tmp_path, "docs", new_mapping)

    service = MagicMock()
    service.index_exists = AsyncMock(return_value=True)
    service.get_mapping = AsyncMock(return_value=old_mapping)
    service.create_index = AsyncMock()
    service.reindex = AsyncMock(return_value={"created": 10})
    service.resolve_alias = AsyncMock(return_value=["docs_v20240901_123456"])
    service.update_aliases = AsyncMock()
    service.delete_index = AsyncMock()

    # Mock get_indices_by_pattern to return old versioned indices
    service.get_indices_by_pattern = AsyncMock(
        return_value=[
            "main_docs_v20250101_000000",  # old version 1
            # old version 2 (new index - should NOT be deleted)
            "main_docs_v20250102_000000",
            "main_docs_v20250103_000000",  # old version 3
            "docs",  # alias name (should NOT be deleted)
        ]
    )

    reindexer = ReindexManager(service, "docs", mappings_dir=tmp_path / "mappings")
    reindexer.logger = MagicMock()

    # Mock timestamp to match our expected new index name
    with patch("app.managers.reindex_manager.datetime") as mock_datetime:
        mock_now = MagicMock()
        mock_now.strftime.return_value = "20250102_000000"
        mock_datetime.now.return_value = mock_now

        await reindexer.run()

    # Verify the new index creation with expected name
    expected_new_index = "main_docs_v20250102_000000"
    service.create_index.assert_awaited_once_with(
        index=expected_new_index, mappings=ANY
    )

    # Verify deletions:
    # 1. Old alias-resolved index
    service.delete_index.assert_any_await("docs_v20240901_123456")

    # 2. Old versioned indices by pattern
    service.delete_index.assert_any_await("main_docs_v20250101_000000")
    service.delete_index.assert_any_await("main_docs_v20250103_000000")

    # Should NOT delete the new index or the alias name
    delete_calls = [
        call_args.args[0] if call_args.args else call_args.kwargs.get("index")
        for call_args in service.delete_index.await_args_list
    ]
    assert expected_new_index not in delete_calls
    assert "docs" not in delete_calls

    # Verify get_indices_by_pattern was called correctly
    service.get_indices_by_pattern.assert_awaited_once_with("main_docs_v*")


@pytest.mark.asyncio
async def test_run_handles_exception_when_deleting_versioned_index(tmp_path):
    """Test that run() logs warning but continues when delete_index fails."""
    old_mapping = {"properties": {"id": {"type": "keyword"}}}
    new_mapping = {"properties": {"id": {"type": "keyword"}, "extra": {"type": "text"}}}

    _mk_mapping_file(tmp_path, "docs", new_mapping)

    service = MagicMock()
    service.index_exists = AsyncMock(return_value=True)
    service.get_mapping = AsyncMock(return_value=old_mapping)
    service.create_index = AsyncMock()
    service.reindex = AsyncMock(return_value={"created": 10})
    service.resolve_alias = AsyncMock(return_value=["docs_v20240901_123456"])
    service.update_aliases = AsyncMock()

    # Mock delete_index to raise exception for one index
    service.delete_index = AsyncMock(
        side_effect=[
            None,  # First call succeeds
            Exception("Permission denied"),  # Second call fails
            None,  # Third call succeeds
        ]
    )

    # Mock get_indices_by_pattern to return versioned indices
    service.get_indices_by_pattern = AsyncMock(
        return_value=[
            "main_docs_v20250101_000000",  # This one will fail
            "main_docs_v20250102_000000",  # This one will succeed
        ]
    )

    reindexer = ReindexManager(service, "docs", mappings_dir=tmp_path / "mappings")
    reindexer.logger = MagicMock()

    # Mock timestamp for new index
    with patch("app.managers.reindex_manager.datetime") as mock_datetime:
        mock_now = MagicMock()
        mock_now.strftime.return_value = "20250103_000000"
        mock_datetime.now.return_value = mock_now

        await reindexer.run()

    # Verify that despite the exception, the process continued
    service.update_aliases.assert_awaited_once()

    # Verify warning was logged for the failed deletion
    warning_log_found = False
    for call_record in reindexer.logger.warning.call_args_list:
        if (
            call_record.args
            and "Failed to delete index" in call_record.args[0]
            and "main_docs_v20250101_000000" in call_record.args[0]
        ):
            warning_log_found = True
            break

    assert warning_log_found
    assert service.delete_index.await_count == 3


@pytest.mark.asyncio
async def test_run_skips_deleting_current_and_new_indices(tmp_path):
    """Test that run() skips deleting current and new indices."""
    old_mapping = {"properties": {"id": {"type": "keyword"}}}
    new_mapping = {"properties": {"id": {"type": "keyword"}, "extra": {"type": "text"}}}

    _mk_mapping_file(tmp_path, "test", new_mapping)

    service = MagicMock()
    service.index_exists = AsyncMock(return_value=True)
    service.get_mapping = AsyncMock(return_value=old_mapping)
    service.create_index = AsyncMock()
    service.reindex = AsyncMock(return_value={"created": 5})
    service.resolve_alias = AsyncMock(return_value=[])
    service.update_aliases = AsyncMock()
    service.delete_index = AsyncMock()

    # Mock get_indices_by_pattern
    service.get_indices_by_pattern = AsyncMock(
        return_value=[
            "test",  # Current index name
            "main_test_v20250101_000000",  # New index
            "main_test_v20250102_000000",  # Old version
        ]
    )

    reindexer = ReindexManager(service, "test", mappings_dir=tmp_path / "mappings")
    reindexer.logger = MagicMock()

    # Mock timestamp for new index
    with patch("app.managers.reindex_manager.datetime") as mock_datetime:
        mock_now = MagicMock()
        mock_now.strftime.return_value = "20250101_000000"
        mock_datetime.now.return_value = mock_now

        await reindexer.run()

    # Verify deletions
    delete_calls = []
    for call_record in service.delete_index.await_args_list:
        if call_record.args:
            delete_calls.append(call_record.args[0])
        elif "index" in call_record.kwargs:
            delete_calls.append(call_record.kwargs["index"])

    # Should delete the non-alias index
    assert "test" in delete_calls

    # Should delete old versioned index
    assert "main_test_v20250102_000000" in delete_calls

    # Should NOT delete the new index in versioned cleanup
    assert delete_calls.count("main_test_v20250101_000000") == 0


@pytest.mark.asyncio
async def test_run_with_multiple_old_indices_resolved_from_alias(tmp_path):
    """Test that run() handles multiple old indices from alias."""
    old_mapping = {"properties": {"id": {"type": "keyword"}}}
    new_mapping = {"properties": {"id": {"type": "keyword"}, "extra": {"type": "text"}}}

    _mk_mapping_file(tmp_path, "multi", new_mapping)

    service = MagicMock()
    service.index_exists = AsyncMock(return_value=True)
    service.get_mapping = AsyncMock(return_value=old_mapping)
    service.create_index = AsyncMock()
    service.reindex = AsyncMock(return_value={"created": 20})

    # Multiple indices resolved from alias
    service.resolve_alias = AsyncMock(
        return_value=[
            "multi_v20240101_000000",
            "multi_v20240102_000000",
            "multi_v20240103_000000",
        ]
    )

    service.update_aliases = AsyncMock()
    service.delete_index = AsyncMock()
    service.get_indices_by_pattern = AsyncMock(return_value=[])

    reindexer = ReindexManager(service, "multi", mappings_dir=tmp_path / "mappings")
    reindexer.logger = MagicMock()

    await reindexer.run()

    # Verify all old indices from alias are deleted
    service.delete_index.assert_any_await("multi_v20240101_000000")
    service.delete_index.assert_any_await("multi_v20240102_000000")
    service.delete_index.assert_any_await("multi_v20240103_000000")

    # Should be called 3 times for the old indices
    assert service.delete_index.await_count == 3


@pytest.mark.asyncio
async def test_handle_claims_nuke_feature_flag_enabled(
    tmp_path, feature_flag_provider_override
):
    """Test _handle_claims_nuke when feature flag is enabled."""
    es = _mk_es_service()
    data_manager = MagicMock()
    data_manager.delete_all_documents = AsyncMock(return_value={"deleted": 123})

    reindexer = ReindexManager(
        es_service=es,
        index_name="claims",
        mappings_dir=tmp_path / "mappings",
        data_manager=data_manager,
        environment="test",
    )
    reindexer.logger = MagicMock()

    mock_post = feature_flag_provider_override(
        {"value": True, "reason": {"kind": "FALLTHROUGH"}}
    )

    result = await reindexer._handle_claims_nuke()

    assert result["nuke_performed"] is True
    assert result["reset_results"]["claims"]["deleted"] == 123
    assert result["flag_key"] == "release-plat-ai-10081-nuke-claims"
    data_manager.delete_all_documents.assert_any_await("claims")
    mock_post.assert_awaited_once()


@pytest.mark.asyncio
async def test_handle_claims_nuke_feature_flag_disabled(
    tmp_path, feature_flag_provider_override
):
    """Test _handle_claims_nuke when feature flag is disabled."""
    es = _mk_es_service()
    data_manager = MagicMock()
    data_manager.delete_all_documents = AsyncMock()

    reindexer = ReindexManager(
        es_service=es,
        index_name="claims",
        mappings_dir=tmp_path / "mappings",
        data_manager=data_manager,
        environment="test",
    )
    reindexer.logger = MagicMock()

    feature_flag_provider_override(
        {"value": False, "reason": {"kind": "FALLTHROUGH"}}
    )

    result = await reindexer._handle_claims_nuke()

    assert result["nuke_performed"] is False
    assert result["reason"] == "feature_flag_disabled"
    data_manager.delete_all_documents.assert_not_called()


@pytest.mark.asyncio
async def test_handle_claims_nuke_feature_flag_error(
    tmp_path, feature_flag_provider_override
):
    """Test _handle_claims_nuke when feature flag evaluation errors."""
    es = _mk_es_service()
    data_manager = MagicMock()
    data_manager.delete_all_documents = AsyncMock()

    reindexer = ReindexManager(
        es_service=es,
        index_name="claims",
        mappings_dir=tmp_path / "mappings",
        data_manager=data_manager,
        environment="test",
    )
    reindexer.logger = MagicMock()

    reindexer._ff_client.get_variation_detail = AsyncMock(
        side_effect=Exception("Flag failure")
    )

    result = await reindexer._handle_claims_nuke()

    assert result["nuke_performed"] is False
    assert result["reason"] == "feature_flag_disabled"
    data_manager.delete_all_documents.assert_not_called()


@pytest.mark.asyncio
async def test_handle_claims_nuke_creates_data_manager_if_none(
    tmp_path, feature_flag_provider_override
):
    """Test _handle_claims_nuke creates DataManager if not provided."""
    es = _mk_es_service()

    with patch("app.managers.reindex_manager.DataManager") as MockDataManager:
        mock_dm = MagicMock()
        mock_dm.delete_all_documents = AsyncMock(return_value={"deleted": 99})
        MockDataManager.return_value = mock_dm

        reindexer = ReindexManager(
            es_service=es,
            index_name="claims",
            mappings_dir=tmp_path / "mappings",
            data_manager=None,
            environment="test",
        )
        reindexer.logger = MagicMock()

        feature_flag_provider_override(
            {"value": True, "reason": {"kind": "FALLTHROUGH"}}
        )

        result = await reindexer._handle_claims_nuke()

    assert result["nuke_performed"] is True
    MockDataManager.assert_called_once_with(es)

    # Validate all indices were processed
    expected_calls = [
        call("claims"),
        call("claim_processing"),
        call("master_schema"),
        call("workflow_executions"),
    ]
    mock_dm.delete_all_documents.assert_has_awaits(expected_calls, any_order=False)
