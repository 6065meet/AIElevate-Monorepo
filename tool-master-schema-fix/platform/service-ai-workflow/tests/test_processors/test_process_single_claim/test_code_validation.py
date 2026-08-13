"""Tests for the code search and validation pipeline components."""

from types import SimpleNamespace
from unittest.mock import AsyncMock

import pytest

import app.pipelines.process_single_claim.processors.code_validation as mod
from app.models.code_validation import PreparedCodeInput


class _FakeAsyncPipeline:
    """Fake AsyncPipeline that records components and connections."""

    def __init__(self) -> None:
        """Initialize the fake pipeline."""
        self.added = []
        self.connections = []

    def add_component(self, name, component):
        """Record a component addition."""
        self.added.append((name, component))

    def connect(self, source, target):
        """Record a pipeline connection."""
        self.connections.append((source, target))

    def inputs(self, *args, **kwargs):
        """Return empty pipeline inputs for SuperComponent initialization."""
        return {}

    def outputs(self, *args, **kwargs):
        """Return empty pipeline outputs for SuperComponent initialization."""
        return {}


@pytest.fixture
def service_line_data():
    """Return sample service line dicts for PrepInputNode."""
    return [
        {
            "diagnosis": [{"value": " I10 "}, {"value": ""}, {"value": None}],
            "procedure": {"value": " 99214 "},
        },
        {
            "diagnosis": [{"value": "E78.2"}, {"value": "I10"}],
            "procedure": {"value": "99214"},
        },
        {
            "diagnosis": None,
            "procedure": None,
        },
    ]


def test_prep_input_run_raises_not_implemented(service_line_data):
    """Raise NotImplementedError for sync run in PrepInputNode."""
    node = mod.PrepInputNode()
    with pytest.raises(NotImplementedError):
        node.run(service_line_data=service_line_data)


@pytest.mark.asyncio
async def test_prep_input_run_async_dedupes_and_strips(service_line_data):
    """Deduplicate and strip DX/CPT codes from service line data."""
    node = mod.PrepInputNode()
    out = await node.run_async(service_line_data=service_line_data)

    assert "codes" in out
    codes = out["codes"]
    assert isinstance(codes, PreparedCodeInput)

    assert set(codes.dx) == {"I10", "E78.2"}
    assert set(codes.cpt) == {"99214"}


@pytest.mark.asyncio
async def test_prep_input_run_async_handles_empty_input():
    """Return empty PreparedCodeInput for empty service line data."""
    node = mod.PrepInputNode()
    out = await node.run_async(service_line_data=[])

    assert out["codes"].dx == []
    assert out["codes"].cpt == []


def test_search_codes_run_raises_not_implemented():
    """Raise NotImplementedError for sync run in SearchCodesNode."""
    node = mod.SearchCodesNode(data_client=SimpleNamespace())
    with pytest.raises(NotImplementedError):
        node.run(codes=PreparedCodeInput(dx=["I10"], cpt=["99214"]))


@pytest.mark.asyncio
async def test_search_codes_run_async_returns_empty_hits_when_no_codes():
    """Return empty hits and avoid searching when dx/cpt are empty."""
    data_client = SimpleNamespace(search_docs=AsyncMock())
    node = mod.SearchCodesNode(data_client=data_client)

    out = await node.run_async(codes=PreparedCodeInput(dx=[], cpt=[]))
    assert out == {"codes_result": {"hits": {"hits": []}}}
    data_client.search_docs.assert_not_awaited()


@pytest.mark.asyncio
async def test_search_codes_run_async_builds_query_for_dx_and_cpt():
    """Build nested ES query and call data_client.search_docs."""
    data_client = SimpleNamespace(
        search_docs=AsyncMock(return_value={"hits": {"hits": []}})
    )
    node = mod.SearchCodesNode(data_client=data_client, index="medical_codes")

    codes = PreparedCodeInput(dx=["I10", "E78.2"], cpt=["99214"])
    out = await node.run_async(codes=codes)

    assert out == {"codes_result": {"hits": {"hits": []}}}
    data_client.search_docs.assert_awaited_once()

    kwargs = data_client.search_docs.call_args.kwargs
    assert kwargs["index"] == "medical_codes"

    query_body = kwargs["query_body"]
    assert query_body["query"]["bool"]["minimum_should_match"] == 1
    shoulds = query_body["query"]["bool"]["should"]
    assert len(shoulds) == 2

    dx_clause = shoulds[0]["nested"]
    assert dx_clause["path"] == "codes"
    dx_must = dx_clause["query"]["bool"]["must"]
    assert {"term": {"codes.type": "ICD10"}} in dx_must
    assert {"terms": {"codes.code": ["I10", "E78.2"]}} in dx_must
    assert dx_clause["inner_hits"]["name"] == "dx"

    cpt_clause = shoulds[1]["nested"]
    assert cpt_clause["path"] == "codes"
    cpt_must = cpt_clause["query"]["bool"]["must"]
    assert {"term": {"codes.type": "CPT4"}} in cpt_must
    assert {"terms": {"codes.code": ["99214"]}} in cpt_must
    assert cpt_clause["inner_hits"]["name"] == "proc"


def test_code_validator_run_raises_not_implemented():
    """Raise NotImplementedError for sync run in CodeValidatorNode."""
    node = mod.CodeValidatorNode()
    with pytest.raises(NotImplementedError):
        node.run(service_line_data=[], codes_result={})


@pytest.mark.asyncio
async def test_code_validator_run_async_enriches_service_lines_from_inner_hits():
    """Return service lines without attaching metadata (currently disabled)."""
    node = mod.CodeValidatorNode()

    service_lines = [
        {
            "svc_line_id": "01",
            "original_dx_codes": [" I10 ", "  "],
            "original_cpt": " 99214 ",
        },
        {"svc_line_id": "02", "original_dx_codes": ["E78.2"], "original_cpt": "93000"},
        {"svc_line_id": "03", "original_dx_codes": [], "original_cpt": None},
    ]

    codes_result = {
        "hits": {
            "hits": [
                {
                    "_inner_hits": {
                        "dx": {
                            "hits": {
                                "hits": [
                                    {
                                        "_source": {
                                            "code": "I10",
                                            "type": "ICD10",
                                            "description": "HTN",
                                        }
                                    },
                                    {
                                        "_source": {
                                            "code": "I10",
                                            "type": "ICD10",
                                            "description": "SHOULD NOT WIN",
                                        }
                                    },
                                    {
                                        "_source": {
                                            "code": "E78.2",
                                            "type": "ICD-10",
                                            "description": "Lipids",
                                        }
                                    },
                                ]
                            }
                        },
                        "proc": {
                            "hits": {
                                "hits": [
                                    {
                                        "_source": {
                                            "code": "99214",
                                            "type": "CPT4",
                                            "description": "Office",
                                        }
                                    },
                                    {
                                        "_source": {
                                            "code": "93000",
                                            "type": "CPT",
                                            "description": "ECG",
                                        }
                                    },
                                ]
                            }
                        },
                    }
                }
            ]
        }
    }

    out = await node.run_async(
        service_line_data=service_lines, codes_result=codes_result
    )
    enriched = out["enriched_data"]

    assert len(enriched) == 3

    sl1 = enriched[0]
    assert sl1["svc_line_id"] == "01"
    assert "dx_metadata" not in sl1
    assert "cpt_metadata" not in sl1

    sl2 = enriched[1]
    assert sl2["svc_line_id"] == "02"
    assert "dx_metadata" not in sl2
    assert "cpt_metadata" not in sl2

    sl3 = enriched[2]
    assert sl3["svc_line_id"] == "03"
    assert "dx_metadata" not in sl3
    assert "cpt_metadata" not in sl3


@pytest.mark.asyncio
async def test_code_validator_run_async_supports_inner_hits_key_variant():
    """Read inner hits from 'inner_hits' as well as '_inner_hits'."""
    node = mod.CodeValidatorNode()

    service_lines = [
        {"svc_line_id": "01", "original_dx_codes": ["I10"], "original_cpt": "99214"}
    ]
    codes_result = {
        "hits": {
            "hits": [
                {
                    "inner_hits": {
                        "dx": {
                            "hits": {
                                "hits": [
                                    {
                                        "_source": {
                                            "code": "I10",
                                            "type": "ICD10",
                                            "description": "HTN",
                                        }
                                    }
                                ]
                            }
                        },
                        "proc": {
                            "hits": {
                                "hits": [
                                    {
                                        "_source": {
                                            "code": "99214",
                                            "type": "CPT4",
                                            "description": "Office",
                                        }
                                    }
                                ]
                            }
                        },
                    }
                }
            ]
        }
    }

    out = await node.run_async(
        service_line_data=service_lines, codes_result=codes_result
    )
    sl = out["enriched_data"][0]
    assert sl["svc_line_id"] == "01"
    assert "dx_metadata" not in sl
    assert "cpt_metadata" not in sl


def test_code_search_and_validation_pipeline_wires_components(monkeypatch):
    """Wire PrepInputNode, SearchCodesNode, and CodeValidatorNode."""
    fake_pipeline = _FakeAsyncPipeline()
    monkeypatch.setattr(mod, "AsyncPipeline", lambda: fake_pipeline)

    monkeypatch.setattr(mod, "PrepInputNode", lambda: SimpleNamespace())
    monkeypatch.setattr(
        mod, "SearchCodesNode", lambda data_client=None: SimpleNamespace()
    )
    monkeypatch.setattr(mod, "CodeValidatorNode", lambda: SimpleNamespace())

    _pipe = mod.CodeSearchAndValidationPipeline(data_client=SimpleNamespace())

    added_names = [name for name, _ in fake_pipeline.added]
    assert added_names == ["prep_input", "search_codes", "code_validator"]

    assert ("prep_input.codes", "search_codes.codes") in fake_pipeline.connections
    assert (
        "prep_input.service_line_data",
        "code_validator.service_line_data",
    ) in fake_pipeline.connections
    assert (
        "search_codes.codes_result",
        "code_validator.codes_result",
    ) in fake_pipeline.connections
