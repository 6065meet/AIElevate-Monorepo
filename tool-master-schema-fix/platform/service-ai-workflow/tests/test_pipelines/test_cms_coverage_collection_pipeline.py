"""Tests for CMS MCD download corpus parsing."""

import csv
from datetime import UTC, datetime, timedelta
from pathlib import Path
from unittest.mock import AsyncMock, patch

import pytest

from app.models.cms_coverage_collection import CMSCoverageCollectionResult
from app.pipelines.cms_coverage_collection.components.build_corpus import (
    BuildCMSCoverageCorpusComponent,
    _build_corpus_from_csv,
)
from app.pipelines.cms_coverage_collection.corpus_metadata import (
    CMS_COVERAGE_SCHEMA_REVISION,
    CMS_ELAPSED_TIME_RERUN_REASON,
    CMS_MISSING_ACTIVE_DOCUMENTS_RERUN_REASON,
    CMS_MISSING_COMPLETED_BUILD_RERUN_REASON,
    CMS_SCHEMA_REVISION_RERUN_REASON,
    get_collection_rerun_reason,
    get_rerun_reason,
    resolve_stale_builds,
    write_collection_complete,
    write_collection_start,
)
from app.pipelines.cms_coverage_collection.gateways.index_corpus import (
    CMSCoverageCorpusReader,
    CMSCoverageCorpusWriter,
)
from app.pipelines.cms_coverage_collection.models import (
    CMSArticleCodeLookup,
    CMSCollectionStats,
    CMSLocalCoverageArticle,
)
from app.pipelines.cms_coverage_collection.pipeline import CMSCoverageCollectionPipeline


def _write_csv(path: Path, fieldnames: list[str], rows: list[dict[str, str]]) -> None:
    with path.open("w", newline="", encoding="utf-8") as file_obj:
        writer = csv.DictWriter(file_obj, fieldnames=fieldnames)
        writer.writeheader()
        writer.writerows(rows)


def _write_minimal_cms_exports(root: Path) -> tuple[Path, Path, Path]:
    article_dir = root / "article"
    lcd_dir = root / "lcd"
    ncd_dir = root / "ncd"
    article_dir.mkdir()
    lcd_dir.mkdir()
    ncd_dir.mkdir()

    _write_csv(
        article_dir / "state_lookup.csv",
        ["state_id", "state_abbrev"],
        [{"state_id": "51", "state_abbrev": "TX"}],
    )
    _write_csv(
        article_dir / "contractor_jurisdiction.csv",
        ["contractor_id", "contractor_type_id", "contractor_version", "state_id"],
        [
            {
                "contractor_id": "C1",
                "contractor_type_id": "1",
                "contractor_version": "1",
                "state_id": "51",
            }
        ],
    )
    _write_csv(
        article_dir / "article.csv",
        [
            "article_id",
            "article_version",
            "display_id",
            "title",
            "status",
            "article_eff_date",
            "article_end_date",
            "date_retired",
            "article_rev_end_date",
            "description",
            "other_comments",
            "add_icd10_info",
            "cms_cov_policy",
            "keywords",
        ],
        [
            {
                "article_id": "56602",
                "article_version": "39",
                "display_id": "A56602",
                "title": "Billing and Coding Article",
                "status": "A",
                "article_eff_date": "2024-01-01",
                "article_end_date": "",
                "date_retired": "",
                "article_rev_end_date": "",
                "description": "Article description",
                "other_comments": "",
                "add_icd10_info": "ICD info",
                "cms_cov_policy": "Coverage policy",
                "keywords": "cardiac",
            },
            {
                "article_id": "99999",
                "article_version": "1",
                "display_id": "A99999",
                "title": "Proposed Article",
                "status": "P",
                "article_eff_date": "2024-01-01",
                "article_end_date": "",
                "date_retired": "",
                "article_rev_end_date": "",
                "description": "Should not index",
                "other_comments": "",
                "add_icd10_info": "",
                "cms_cov_policy": "",
                "keywords": "",
            },
        ],
    )
    _write_csv(
        article_dir / "article_x_contractor.csv",
        [
            "article_id",
            "article_version",
            "contractor_id",
            "contractor_type_id",
            "contractor_version",
        ],
        [
            {
                "article_id": "56602",
                "article_version": "39",
                "contractor_id": "C1",
                "contractor_type_id": "1",
                "contractor_version": "1",
            }
        ],
    )
    _write_csv(
        article_dir / "article_x_hcpc_code.csv",
        ["article_id", "article_version", "hcpc_code_id"],
        [{"article_id": "56602", "article_version": "39", "hcpc_code_id": "93284"}],
    )
    _write_csv(
        article_dir / "article_x_icd10_covered.csv",
        ["article_id", "article_version", "icd10_code_id"],
        [{"article_id": "56602", "article_version": "39", "icd10_code_id": "Z45.02"}],
    )
    _write_csv(
        article_dir / "article_x_icd10_noncovered.csv",
        ["article_id", "article_version", "icd10_code_id"],
        [{"article_id": "56602", "article_version": "39", "icd10_code_id": "Z99.0"}],
    )
    _write_csv(
        article_dir / "article_related_documents.csv",
        [
            "article_id",
            "article_version",
            "r_lcd_id",
            "r_lcd_version",
            "r_article_id",
            "r_article_version",
        ],
        [
            {
                "article_id": "56602",
                "article_version": "39",
                "r_lcd_id": "L34833",
                "r_lcd_version": "94",
                "r_article_id": "",
                "r_article_version": "",
            }
        ],
    )
    _write_csv(
        article_dir / "article_related_ncd_documents.csv",
        ["article_id", "article_version", "r_ncd_id", "r_ncd_version"],
        [
            {
                "article_id": "56602",
                "article_version": "39",
                "r_ncd_id": "160.18",
                "r_ncd_version": "1",
            }
        ],
    )

    _write_csv(
        lcd_dir / "lcd.csv",
        [
            "lcd_id",
            "lcd_version",
            "display_id",
            "determination_number",
            "title",
            "status",
            "rev_eff_date",
            "orig_det_eff_date",
            "rev_end_date",
            "ent_det_end_date",
            "date_retired",
            "indication",
            "diagnoses_support",
            "diagnoses_dont_support",
            "coding_guidelines",
            "doc_reqs",
            "util_guide",
            "associated_info",
            "add_icd10_info",
            "summary_of_evidence",
            "analysis_of_evidence",
            "bibliography",
            "cms_cov_policy",
            "keywords",
        ],
        [
            {
                "lcd_id": "34833",
                "lcd_version": "94",
                "display_id": "L34833",
                "determination_number": "",
                "title": "Cardiac LCD",
                "status": "A",
                "rev_eff_date": "2024-01-01",
                "orig_det_eff_date": "",
                "rev_end_date": "",
                "ent_det_end_date": "",
                "date_retired": "",
                "indication": "LCD indication",
                "diagnoses_support": "Supported diagnoses",
                "diagnoses_dont_support": "",
                "coding_guidelines": "Coding guidance",
                "doc_reqs": "",
                "util_guide": "",
                "associated_info": "",
                "add_icd10_info": "",
                "summary_of_evidence": "",
                "analysis_of_evidence": "",
                "bibliography": "",
                "cms_cov_policy": "",
                "keywords": "",
            }
        ],
    )
    _write_csv(
        lcd_dir / "lcd_related_ncd_documents.csv",
        ["lcd_id", "lcd_version", "r_ncd_id", "r_ncd_version"],
        [
            {
                "lcd_id": "34833",
                "lcd_version": "94",
                "r_ncd_id": "220.2",
                "r_ncd_version": "2",
            }
        ],
    )

    _write_csv(
        ncd_dir / "ncd_trkg.csv",
        [
            "NCD_id",
            "NCD_vrsn_num",
            "NCD_mnl_sect",
            "NCD_mnl_sect_title",
            "NCD_efctv_dt",
            "NCD_trmntn_dt",
            "itm_srvc_desc",
            "indctn_lmtn",
            "xref_txt",
            "othr_txt",
            "rev_hstry",
            "ncd_keyword",
        ],
        [
            {
                "NCD_id": "160.18",
                "NCD_vrsn_num": "1",
                "NCD_mnl_sect": "160.18",
                "NCD_mnl_sect_title": "Implantable Defibrillators",
                "NCD_efctv_dt": "2024-01-01",
                "NCD_trmntn_dt": "",
                "itm_srvc_desc": "NCD service",
                "indctn_lmtn": "NCD indications",
                "xref_txt": "",
                "othr_txt": "",
                "rev_hstry": "",
                "ncd_keyword": "",
            },
            {
                "NCD_id": "220.2",
                "NCD_vrsn_num": "2",
                "NCD_mnl_sect": "220.2",
                "NCD_mnl_sect_title": "Second NCD",
                "NCD_efctv_dt": "2024-01-01",
                "NCD_trmntn_dt": "",
                "itm_srvc_desc": "Second NCD service",
                "indctn_lmtn": "Second NCD indications",
                "xref_txt": "",
                "othr_txt": "",
                "rev_hstry": "",
                "ncd_keyword": "",
            },
        ],
    )
    return article_dir, lcd_dir, ncd_dir


@pytest.mark.parametrize("state_filter", [{"TX"}, {"51"}])
def test_cms_mcd_csv_parser_builds_claim_time_corpus(tmp_path, state_filter):
    """Parser should retain article, code, diagnosis, LCD, and NCD links."""
    article_dir, lcd_dir, ncd_dir = _write_minimal_cms_exports(tmp_path)

    corpus = _build_corpus_from_csv(
        article_dir=article_dir,
        lcd_dir=lcd_dir,
        ncd_dir=ncd_dir,
        state_filters=state_filter,
    )

    assert len(corpus.local_articles) == 1
    assert corpus.local_articles[0].state_id == "51"
    assert corpus.local_articles[0].state_abbrev == "TX"

    assert len(corpus.code_lookup) == 1
    code_lookup = corpus.code_lookup[0]
    assert code_lookup.article_id == "56602"
    assert code_lookup.state_abbrevs == ["TX"]
    assert code_lookup.hcpcs_codes == ["93284"]
    assert code_lookup.covered_icd10_codes == ["Z45.02"]
    assert code_lookup.noncovered_icd10_codes == ["Z99.0"]
    assert code_lookup.related_local_documents == [
        {"r_lcd_id": "34833", "r_lcd_version": "94"}
    ]
    assert code_lookup.related_ncd_documents == [
        {"r_ncd_id": "160.18", "r_ncd_version": "1"}
    ]

    documents = {
        (doc.document_type, doc.document_id, doc.document_version): doc
        for doc in corpus.documents
    }
    assert ("article", "56602", "39") in documents
    assert ("lcd", "34833", "94") in documents
    assert ("ncd", "160.18", "1") in documents
    assert ("ncd", "220.2", "2") in documents
    assert documents[("lcd", "34833", "94")].related_ncd_documents == [
        {"r_ncd_id": "220.2", "r_ncd_version": "2"}
    ]


@pytest.mark.asyncio
async def test_cms_writer_writes_entities_and_chunks_bulk_calls():
    """Writer should stamp run metadata and chunk bulk writes."""
    data_client = AsyncMock()
    data_client.bulk_update_documents.return_value = {"failed": 0}
    writer = CMSCoverageCorpusWriter(data_client=data_client)
    writer._BULK_SIZE = 1

    await writer.write_code_lookup(
        code_lookup=[
            CMSArticleCodeLookup(article_id="A1", article_version="1"),
            CMSArticleCodeLookup(article_id="A2", article_version="2"),
        ],
        run_id="run1",
    )

    assert data_client.bulk_update_documents.await_count == 2
    first_call = data_client.bulk_update_documents.await_args_list[0]
    assert first_call.kwargs["index"] == "cms_article_code_lookup"
    first_doc = first_call.kwargs["documents"][0]
    assert first_doc["_id"] == "run1-A1::1"
    assert first_doc["body"]["article_key"] == "A1::1"
    assert first_doc["body"]["run_id"] == "run1"
    assert first_doc["body"]["is_active"] is False


@pytest.mark.asyncio
async def test_cms_writer_reports_bulk_failures_and_ignores_missing_cleanup():
    """Writer should fail on bulk errors and ignore missing-index cleanup."""
    data_client = AsyncMock()
    data_client.bulk_update_documents.return_value = {
        "failed": 1,
        "errors": [{"id": "bad"}],
    }
    writer = CMSCoverageCorpusWriter(data_client=data_client)

    with pytest.raises(RuntimeError, match="Bulk write reported"):
        await writer.write_articles(
            articles=[CMSLocalCoverageArticle(article_id="A1")],
            run_id="run1",
        )

    data_client.delete_by_query.side_effect = RuntimeError("Index not found")
    await writer.cleanup_run(run_id="run1")
    assert data_client.delete_by_query.await_count == 3


@pytest.mark.asyncio
async def test_cms_writer_validates_indices_and_activates_paginated_docs():
    """Writer should validate required indices and page through activation updates."""
    data_client = AsyncMock()
    writer = CMSCoverageCorpusWriter(data_client=data_client)
    writer._PAGE_SIZE = 1
    data_client.search_docs.side_effect = [
        {"hits": {"hits": []}},
        {"hits": {"hits": []}},
        {"hits": {"hits": []}},
        {
            "hits": {
                "hits": [
                    {
                        "_id": "old",
                        "_source": {"is_active": True},
                        "sort": ["old"],
                    }
                ]
            }
        },
        {"hits": {"hits": []}},
    ]
    data_client.bulk_update_documents.return_value = {"failed": 0}

    await writer.validate_target_indices()
    await writer._set_documents_active(
        index_name=writer.ARTICLES_INDEX,
        query={"query": {"match_all": {}}},
        is_active=False,
    )

    update_call = data_client.bulk_update_documents.await_args
    assert update_call.kwargs["documents"][0]["_id"] == "old"
    assert update_call.kwargs["documents"][0]["body"]["is_active"] is False


@pytest.mark.asyncio
async def test_cms_writer_validate_raises_for_missing_index():
    """Missing CMS corpus indices should produce a clear runtime error."""
    data_client = AsyncMock()
    data_client.search_docs.side_effect = RuntimeError("404 Not Found")
    writer = CMSCoverageCorpusWriter(data_client=data_client)

    with pytest.raises(RuntimeError, match="target index"):
        await writer.validate_target_indices()


@pytest.mark.asyncio
async def test_cms_reader_filters_code_rows_and_hydrates_documents_by_date():
    """Reader should query active rows and drop out-of-date documents."""
    data_client = AsyncMock()
    data_client.search_docs.side_effect = [
        {
            "hits": {
                "hits": [
                    {
                        "_source": {
                            "article_id": "A1",
                            "article_version": "1",
                            "effective_start": "2024-01-01",
                            "effective_end": None,
                        }
                    },
                    {
                        "_source": {
                            "article_id": "A2",
                            "article_version": "1",
                            "effective_start": "2025-01-01",
                            "effective_end": None,
                        }
                    },
                ]
            }
        },
        {
            "hits": {
                "hits": [
                    {
                        "_source": {
                            "document_key": "lcd::34833::94",
                            "document_type": "lcd",
                            "document_id": "34833",
                            "document_version": "94",
                            "run_id": "run1",
                            "is_active": True,
                            "effective_start": "2024-01-01",
                            "effective_end": None,
                            "title": "LCD",
                            "related_ncd_documents": [{"r_ncd_id": "220.2"}],
                        }
                    },
                    {
                        "_source": {
                            "document_key": "ncd::999::1",
                            "document_type": "ncd",
                            "document_id": "999",
                            "document_version": "1",
                            "effective_start": "2025-01-01",
                            "effective_end": None,
                        }
                    },
                ]
            }
        },
    ]
    reader = CMSCoverageCorpusReader(data_client=data_client)

    rows = await reader.search_article_code_rows(
        state_abbrev="tx",
        procedure_code="93284",
        service_date="2024-06-01",
    )
    docs = await reader.search_documents(
        document_keys=[("lcd", "34833", "94"), ("ncd", "999", "1")],
        service_date="2024-06-01",
    )

    assert [row["article_id"] for row in rows] == ["A1"]
    assert list(docs) == [("lcd", "34833", "94")]
    assert docs[("lcd", "34833", "94")]["title"] == "LCD"
    assert docs[("lcd", "34833", "94")]["_cms_related_ncd_documents"] == [
        {"r_ncd_id": "220.2"}
    ]
    assert "run_id" not in docs[("lcd", "34833", "94")]


@pytest.mark.asyncio
async def test_cms_metadata_rerun_reasons_and_writes():
    """Metadata helpers should classify staleness and write start/finish docs."""
    now = datetime(2026, 7, 1, tzinfo=UTC)
    assert get_rerun_reason({"rerun_required": True}) == CMS_ELAPSED_TIME_RERUN_REASON
    assert (
        get_rerun_reason({"schema_revision": "old"}, now=now)
        == CMS_SCHEMA_REVISION_RERUN_REASON
    )
    assert (
        get_rerun_reason(
            {
                "schema_revision": CMS_COVERAGE_SCHEMA_REVISION,
                "end_time": (now - timedelta(days=60)).isoformat(),
            },
            now=now,
        )
        == CMS_ELAPSED_TIME_RERUN_REASON
    )
    assert (
        get_rerun_reason(
            {
                "schema_revision": CMS_COVERAGE_SCHEMA_REVISION,
                "end_time": now.isoformat(),
            },
            now=now,
        )
        is None
    )

    data_client = AsyncMock()
    data_client.create_document.return_value = {"doc_id": "meta-1"}
    doc_id = await write_collection_start(data_client, run_id="run1")
    assert doc_id == "meta-1"

    stats = CMSCollectionStats(
        states_processed=1,
        articles_written=2,
        code_lookup_written=3,
        documents_written=4,
        source_files=[{"filename": "all_article.zip"}],
    )
    await write_collection_complete(
        data_client,
        doc_id="meta-1",
        run_id="run1",
        success=True,
        start_time=now,
        stats=stats,
    )
    update = data_client.update_document.await_args.kwargs["document_body"]
    assert update["status"] == "COMPLETE"
    assert update["source_files"] == [{"filename": "all_article.zip"}]


@pytest.mark.asyncio
async def test_cms_metadata_collection_rerun_reason_paths():
    """Collection rerun helper should detect missing and current active corpora."""
    data_client = AsyncMock()
    data_client.search_docs.side_effect = [{"hits": {"hits": []}}]
    assert (
        await get_collection_rerun_reason(data_client)
        == CMS_MISSING_COMPLETED_BUILD_RERUN_REASON
    )

    data_client = AsyncMock()
    data_client.search_docs.side_effect = [
        {
            "hits": {
                "hits": [
                    {
                        "_source": {
                            "schema_revision": CMS_COVERAGE_SCHEMA_REVISION,
                            "end_time": datetime(2026, 7, 1, tzinfo=UTC).isoformat(),
                        }
                    }
                ]
            }
        },
        {"hits": {"hits": []}},
    ]
    assert (
        await get_collection_rerun_reason(
            data_client,
            now=datetime(2026, 7, 1, tzinfo=UTC),
        )
        == CMS_MISSING_ACTIVE_DOCUMENTS_RERUN_REASON
    )

    data_client = AsyncMock()
    data_client.search_docs.return_value = {
        "hits": {"hits": [{"_id": "stale", "_source": {}}]}
    }
    await resolve_stale_builds(data_client)
    data_client.update_document.assert_awaited_once_with(
        index="cms_coverage_metadata",
        doc_id="stale",
        document_body={"status": "STALE"},
    )


@pytest.mark.asyncio
async def test_cms_collection_pipeline_skip_run_and_error(monkeypatch):
    """Pipeline should skip fresh corpora, run stale ones, and return errors."""
    data_client = AsyncMock()
    monkeypatch.setattr(
        "app.pipelines.cms_coverage_collection.pipeline.DataServiceClient",
        lambda: data_client,
    )
    monkeypatch.setattr(
        "app.pipelines.cms_coverage_collection.pipeline.get_collection_rerun_reason",
        AsyncMock(return_value=None),
    )
    pipeline = CMSCoverageCollectionPipeline()

    skipped = await pipeline.run()
    assert skipped == CMSCoverageCollectionResult(
        success=True,
        skipped=True,
        skip_reason="fresh_corpus",
    )
    data_client.close.assert_awaited_once()

    pipeline.pipeline.run_async = AsyncMock(
        return_value={"build": {"success": True, "error_message": None}}
    )
    result = await pipeline.run(force_refresh=True, state_ids=["TX"])
    assert result.success is True
    pipeline.pipeline.run_async.assert_awaited_once_with(
        {"build": {"state_ids": ["TX"]}}
    )

    pipeline.pipeline.run_async = AsyncMock(side_effect=RuntimeError("boom"))
    failed = await pipeline.run(force_refresh=True)
    assert failed.success is False
    assert failed.error_message == "boom"


@pytest.mark.asyncio
async def test_cms_build_component_writes_zip_corpus_and_cleans_up(tmp_path):
    """Build component should parse extracted CSVs and promote one active run."""
    article_dir, lcd_dir, ncd_dir = _write_minimal_cms_exports(tmp_path)
    writer = AsyncMock(spec=CMSCoverageCorpusWriter)
    writer.data_client = AsyncMock()
    writer.close = AsyncMock()
    component = BuildCMSCoverageCorpusComponent(writer_factory=lambda: writer)

    with patch.object(
        component,
        "_download_and_extract_sources",
        AsyncMock(
            return_value={
                "all_article": article_dir,
                "all_lcd": lcd_dir,
                "ncd": ncd_dir,
            }
        ),
    ), patch(
        "app.pipelines.cms_coverage_collection.components.build_corpus."
        "write_collection_start",
        AsyncMock(return_value="meta-1"),
    ), patch(
        "app.pipelines.cms_coverage_collection.components.build_corpus."
        "write_collection_complete",
        AsyncMock(),
    ), patch(
        "app.pipelines.cms_coverage_collection.components.build_corpus."
        "resolve_stale_builds",
        AsyncMock(),
    ):
        result = await component.run_async(state_ids=["TX"])

    assert result == {"success": True, "error_message": None}
    assert writer.write_articles.await_args.kwargs["articles"][0].state_abbrev == "TX"
    assert writer.write_code_lookup.await_args.kwargs["code_lookup"][0].article_id == (
        "56602"
    )
    assert writer.write_documents.await_args.kwargs["documents"]
    writer.activate_run.assert_awaited_once()
    writer.cleanup_inactive_runs.assert_awaited_once()
    writer.close.assert_awaited_once()


@pytest.mark.asyncio
async def test_cms_build_component_cleans_failed_run():
    """Build component should clean partial runs and return an error on failure."""
    writer = AsyncMock(spec=CMSCoverageCorpusWriter)
    writer.data_client = AsyncMock()
    writer.validate_target_indices.side_effect = RuntimeError("missing index")
    writer.close = AsyncMock()
    component = BuildCMSCoverageCorpusComponent(writer_factory=lambda: writer)

    with patch(
        "app.pipelines.cms_coverage_collection.components.build_corpus."
        "write_collection_complete",
        AsyncMock(),
    ):
        result = await component.run_async()

    assert result == {"success": False, "error_message": "missing index"}
    writer.cleanup_run.assert_awaited_once()
    writer.close.assert_awaited_once()
