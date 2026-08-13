"""Tests for the ICD-10 collection pipeline and its services."""

# ruff: noqa: D102

import io
import zipfile
from datetime import UTC, datetime, timedelta
from unittest.mock import AsyncMock, MagicMock, patch

import pytest

from app.core.config import settings
from app.models.icd10_collection import ICD10CollectionResult
from app.pipelines.icd10_collection import ICD10CollectionPipeline
from app.pipelines.icd10_collection.components.build_corpus import (
    BuildIcd10CorpusComponent,
)
from app.pipelines.icd10_collection.corpus_metadata import (
    ICD10_CORPUS_SCHEMA_REVISION,
    ICD10_ELAPSED_TIME_RERUN_REASON,
    ICD10_MISSING_ACTIVE_DOCUMENTS_RERUN_REASON,
    ICD10_MISSING_COMPLETED_BUILD_RERUN_REASON,
    ICD10_SCHEMA_REVISION_RERUN_REASON,
    get_collection_rerun_reason,
    get_latest_completed_build,
    get_rerun_reason,
    has_active_corpus_documents,
    mark_elapsed_outdated_builds,
    mark_schema_outdated_builds,
    resolve_stale_builds,
    write_corpus_build_complete,
    write_corpus_build_start,
)
from app.pipelines.icd10_collection.derivation.rule_builder import RuleBuilder
from app.pipelines.icd10_collection.gateways.acquire_release import (
    AcquireReleaseComponent,
)
from app.pipelines.icd10_collection.gateways.index_corpus import IndexCorpusWriter
from app.pipelines.icd10_collection.models import (
    ICD10Code,
    ICD10Note,
    ICD10Rule,
    SevenCharacterDefinition,
)
from app.pipelines.icd10_collection.parsing.notes import extract_note_targets
from app.pipelines.icd10_collection.parsing.tabular_stream import TabularStreamReader


def _sample_tabular_xml() -> str:
    return """
    <ICD10CM.Tabular>
      <chapter>
        <name>19</name>
        <desc>
          Injury, poisoning and certain other consequences of external causes
          (S00-T88)
        </desc>
        <section id="S40-S49">
          <desc>Injuries to the shoulder and upper arm (S40-S49)</desc>
          <diag>
            <name>S43</name>
            <desc>
              Dislocation and sprain of joints and ligaments of shoulder girdle
            </desc>
            <sevenChrNote>
              <note>
                The appropriate 7th character is to be added to each code from
                category S43
              </note>
            </sevenChrNote>
            <sevenChrDef>
              <extension char="A">initial encounter</extension>
              <extension char="D">subsequent encounter</extension>
              <extension char="S">sequela</extension>
            </sevenChrDef>
            <diag>
              <name>S43.5</name>
              <desc>Sprain of acromioclavicular joint</desc>
              <diag>
                <name>S43.50</name>
                <desc>Sprain of unspecified acromioclavicular joint</desc>
                <diag>
                  <name>S43.50XA</name>
                  <desc>
                    Sprain of unspecified acromioclavicular joint, initial
                    encounter
                  </desc>
                </diag>
              </diag>
            </diag>
          </diag>
        </section>
      </chapter>
      <chapter>
        <name>5</name>
        <desc>Mental, Behavioral and Neurodevelopmental disorders (F01-F99)</desc>
        <section id="F40-F48">
          <diag>
            <name>F45.8</name>
            <desc>Other somatoform disorders</desc>
            <excludes1>
              <note>sleep related bruxism (G47.63)</note>
            </excludes1>
          </diag>
        </section>
      </chapter>
    </ICD10CM.Tabular>
    """


class TestAcquireReleaseComponent:
    """Tests for release acquisition and selective extraction."""

    @pytest.mark.asyncio
    @patch("app.pipelines.icd10_collection.gateways.acquire_release.httpx.AsyncClient")
    async def test_resolve_tabular_zip_url_prefers_tabular_archive(
        self,
        mock_client_cls,
        tmp_path,
    ):
        mock_client = AsyncMock()
        mock_response = MagicMock()
        mock_response.text = """
        <html>
          <a href="/pub/.../notes.zip">notes</a>
          <a href="/pub/.../icd10cm-tabular-2026.zip">tabular</a>
        </html>
        """
        mock_response.raise_for_status = MagicMock()
        mock_client.get.return_value = mock_response
        mock_client_cls.return_value.__aenter__.return_value = mock_client
        mock_client_cls.return_value.__aexit__.return_value = False

        component = AcquireReleaseComponent(base_storage_path=str(tmp_path))
        result = await component._resolve_tabular_zip_url("2026")

        assert result.endswith("/icd10cm-tabular-2026.zip")

    @pytest.mark.asyncio
    @patch("app.pipelines.icd10_collection.gateways.acquire_release.httpx.AsyncClient")
    async def test_resolve_tabular_zip_url_accepts_absolute_href(
        self,
        mock_client_cls,
        tmp_path,
    ):
        mock_client = AsyncMock()
        mock_response = MagicMock()
        mock_response.text = """
        <html>
          <a href="https://ftp.cdc.gov/pub/.../icd10cm-tabular-2026.zip">tabular</a>
        </html>
        """
        mock_response.raise_for_status = MagicMock()
        mock_client.get.return_value = mock_response
        mock_client_cls.return_value.__aenter__.return_value = mock_client
        mock_client_cls.return_value.__aexit__.return_value = False

        component = AcquireReleaseComponent(base_storage_path=str(tmp_path))
        result = await component._resolve_tabular_zip_url("2026")

        assert result == "https://ftp.cdc.gov/pub/.../icd10cm-tabular-2026.zip"

    @pytest.mark.asyncio
    async def test_extract_tabular_xml_only_writes_target_member(self, tmp_path):
        archive_path = tmp_path / "release.zip"
        with zipfile.ZipFile(archive_path, "w") as archive:
            archive.writestr("folder/icd10cm-tabular-2026.xml", "<root />")
            archive.writestr("folder/icd10cm-tabular-2026.xsd", "schema")
            archive.writestr("notes/readme.txt", "ignored")

        target_xml_path = tmp_path / "icd10cm-tabular-2026.xml"
        component = AcquireReleaseComponent(base_storage_path=str(tmp_path))
        component._extract_tabular_xml(
            zip_path=archive_path,
            target_xml_path=target_xml_path,
            fiscal_year="2026",
        )

        assert target_xml_path.read_text(encoding="utf-8") == "<root />"
        assert not (tmp_path / "icd10cm-tabular-2026.xsd").exists()

    @pytest.mark.asyncio
    async def test_extract_tabular_xml_accepts_hyphenated_cdc_member_name(
        self, tmp_path
    ):
        archive_path = tmp_path / "release.zip"
        with zipfile.ZipFile(archive_path, "w") as archive:
            archive.writestr("folder/icd-10-cm-tabular-2025.xml", "<root />")
            archive.writestr("folder/readme.xml", "<ignored />")

        target_xml_path = tmp_path / "icd10cm-tabular-2025.xml"
        component = AcquireReleaseComponent(base_storage_path=str(tmp_path))
        component._extract_tabular_xml(
            zip_path=archive_path,
            target_xml_path=target_xml_path,
            fiscal_year="2025",
        )

        assert target_xml_path.read_text(encoding="utf-8") == "<root />"

    @pytest.mark.asyncio
    async def test_extract_tabular_xml_prefers_exact_member_when_multiple_match(
        self, tmp_path
    ):
        archive_path = tmp_path / "release.zip"
        with zipfile.ZipFile(archive_path, "w") as archive:
            archive.writestr("folder/icd-10-cm-tabular-2026.xml", "<hyphenated />")
            archive.writestr("folder/icd10cm-tabular-2026.xml", "<canonical />")

        target_xml_path = tmp_path / "icd10cm-tabular-2026.xml"
        component = AcquireReleaseComponent(base_storage_path=str(tmp_path))
        component._extract_tabular_xml(
            zip_path=archive_path,
            target_xml_path=target_xml_path,
            fiscal_year="2026",
        )

        assert target_xml_path.read_text(encoding="utf-8") == "<canonical />"

    @pytest.mark.asyncio
    async def test_run_async_uses_existing_xml_when_present(self, tmp_path):
        fiscal_year_dir = tmp_path / "2026"
        fiscal_year_dir.mkdir()
        xml_path = fiscal_year_dir / "icd10cm-tabular-2026.xml"
        xml_path.write_text("<root />", encoding="utf-8")

        component = AcquireReleaseComponent(base_storage_path=str(tmp_path))
        with patch.object(
            component, "_resolve_tabular_zip_url", new=AsyncMock()
        ) as mock_resolve:
            result = await component.run_async(fiscal_year="2026", force_refresh=False)

        assert result == {"xml_path": str(xml_path), "fiscal_year": "2026"}
        mock_resolve.assert_not_awaited()

    @pytest.mark.asyncio
    async def test_run_async_downloads_and_extracts_only_tabular_xml(self, tmp_path):
        archive_bytes = io.BytesIO()
        with zipfile.ZipFile(archive_bytes, "w") as archive:
            archive.writestr("folder/icd10cm-tabular-2026.xml", "<root />")
            archive.writestr("folder/icd10cm-tabular-2026.xsd", "schema")

        component = AcquireReleaseComponent(base_storage_path=str(tmp_path))
        with (
            patch.object(
                component,
                "_resolve_tabular_zip_url",
                new=AsyncMock(
                    return_value="https://example.com/icd10cm-tabular-2026.zip"
                ),
            ),
            patch.object(
                component, "_download_release", new=AsyncMock()
            ) as mock_download,
        ):

            async def _write_archive(*, url, zip_path):
                zip_path.write_bytes(archive_bytes.getvalue())

            mock_download.side_effect = _write_archive
            result = await component.run_async(fiscal_year="2026", force_refresh=True)

        xml_path = tmp_path / "2026" / "icd10cm-tabular-2026.xml"
        assert result == {"xml_path": str(xml_path), "fiscal_year": "2026"}
        assert xml_path.exists()
        assert not any(path.suffix == ".xsd" for path in (tmp_path / "2026").iterdir())

    @pytest.mark.asyncio
    async def test_run_async_wraps_missing_member_error(self, tmp_path):
        archive_bytes = io.BytesIO()
        with zipfile.ZipFile(archive_bytes, "w") as archive:
            archive.writestr("folder/other.xml", "<root />")

        component = AcquireReleaseComponent(base_storage_path=str(tmp_path))
        with (
            patch.object(
                component,
                "_resolve_tabular_zip_url",
                new=AsyncMock(return_value="https://example.com/archive.zip"),
            ),
            patch.object(
                component, "_download_release", new=AsyncMock()
            ) as mock_download,
        ):

            async def _write_archive(*, url, zip_path):
                zip_path.write_bytes(archive_bytes.getvalue())

            mock_download.side_effect = _write_archive
            with pytest.raises(RuntimeError, match="Could not acquire ICD-10 release"):
                await component.run_async(fiscal_year="2026", force_refresh=True)

    @pytest.mark.asyncio
    async def test_run_async_unlinks_temp_zip_on_failure(self, tmp_path):
        temp_zip_path = tmp_path / "temp-download.zip"
        temp_zip_path.write_bytes(b"junk")

        class _TempFile:
            def __init__(self, path):
                self.name = str(path)

            def __enter__(self):
                return self

            def __exit__(self, exc_type, exc, tb):
                return False

        component = AcquireReleaseComponent(base_storage_path=str(tmp_path))
        with (
            patch.object(
                component,
                "_resolve_tabular_zip_url",
                new=AsyncMock(return_value="https://example.com/archive.zip"),
            ),
            patch.object(
                component,
                "_download_release",
                new=AsyncMock(side_effect=RuntimeError("network down")),
            ),
            patch(
                "app.pipelines.icd10_collection.gateways.acquire_release.tempfile.NamedTemporaryFile",
                return_value=_TempFile(temp_zip_path),
            ),
            pytest.raises(RuntimeError, match="Could not acquire ICD-10 release"),
        ):
            await component.run_async(fiscal_year="2026", force_refresh=True)

        assert not temp_zip_path.exists()

    @pytest.mark.asyncio
    @patch("app.pipelines.icd10_collection.gateways.acquire_release.httpx.AsyncClient")
    async def test_download_release_streams_archive_bytes(
        self,
        mock_client_cls,
        tmp_path,
    ):
        class _FakeResponse:
            def raise_for_status(self):
                return None

            async def aiter_bytes(self):
                yield b"part-1"
                yield b"part-2"

        class _FakeStream:
            async def __aenter__(self):
                return _FakeResponse()

            async def __aexit__(self, exc_type, exc, tb):
                return False

        mock_client = MagicMock()
        mock_client.stream.return_value = _FakeStream()
        mock_client_cls.return_value.__aenter__.return_value = mock_client
        mock_client_cls.return_value.__aexit__.return_value = False

        zip_path = tmp_path / "download.zip"
        component = AcquireReleaseComponent(base_storage_path=str(tmp_path))

        await component._download_release(
            url="https://example.com/archive.zip",
            zip_path=zip_path,
        )

        assert zip_path.read_bytes() == b"part-1part-2"

    def test_run_wraps_async_execution(self, tmp_path):
        component = AcquireReleaseComponent(base_storage_path=str(tmp_path))

        def _consume_coroutine(coro):
            coro.close()
            return {"xml_path": "/tmp/2026.xml", "fiscal_year": "2026"}

        with patch("asyncio.run", side_effect=_consume_coroutine) as mock_run:
            result = component.run(fiscal_year="2026", force_refresh=True)

        assert result == {"xml_path": "/tmp/2026.xml", "fiscal_year": "2026"}
        mock_run.assert_called_once()


class TestTabularStreamReader:
    """Tests for the streaming XML reader."""

    def test_iter_batches_parses_codes_and_notes_with_normalization(self, tmp_path):
        xml_path = tmp_path / "icd10cm-tabular-2026.xml"
        xml_path.write_text(_sample_tabular_xml(), encoding="utf-8")

        reader = TabularStreamReader(code_batch_size=10, note_batch_size=10)
        batches = list(reader.iter_batches(xml_path=xml_path, fiscal_year="2026"))

        assert len(batches) == 1
        batch = batches[0]
        assert [code.code for code in batch.codes] == [
            "S43.50XA",
            "S43.50",
            "S43.5",
            "S43",
            "F45.8",
        ]
        assert batch.codes[0].code_normalized == "S4350XA"
        assert batch.codes[0].category3 == "S43"
        assert batch.codes[0].is_billable is True
        assert batch.codes[-1].chapter == "5"
        assert batch.notes[0].anchor_code == "S43"
        assert batch.notes[0].note_type == "sevenChrNote"
        assert batch.notes[1].anchor_code == "F45.8"
        assert batch.notes[1].anchor_code_normalized == "F458"
        assert batch.notes[1].targets[0].code == "G47.63"
        assert batch.notes[1].targets[0].code_normalized == "G4763"
        assert batch.seven_character_definitions[0].anchor_code == "S43"
        assert batch.seven_character_definitions[0].allowed_7th_characters == [
            "A",
            "D",
            "S",
        ]
        assert batch.seven_character_definitions[0].extension_definitions[0].char == "A"
        assert (
            batch.seven_character_definitions[0].extension_definitions[0].description
            == "initial encounter"
        )

    def test_iter_batches_flushes_when_batch_threshold_is_reached(self, tmp_path):
        xml_path = tmp_path / "icd10cm-tabular-2026.xml"
        xml_path.write_text(_sample_tabular_xml(), encoding="utf-8")

        reader = TabularStreamReader(code_batch_size=1, note_batch_size=1)
        batches = list(reader.iter_batches(xml_path=xml_path, fiscal_year="2026"))

        assert len(batches) >= 2
        assert sum(len(batch.codes) for batch in batches) == 5
        assert sum(len(batch.notes) for batch in batches) == 2
        assert sum(len(batch.seven_character_definitions) for batch in batches) == 1

    def test_extract_note_targets_parses_ranges(self):
        targets = extract_note_targets("Exclude codes (A00-A09) and (G47.63)")

        assert targets[0].range_start == "A00"
        assert targets[0].range_start_normalized == "A00"
        assert targets[0].range_end == "A09"
        assert targets[1].code == "G47.63"
        assert targets[1].code_normalized == "G4763"


class TestRuleBuilder:
    """Tests for deterministic rule derivation."""

    def test_rule_builder_derives_7th_character_and_note_rules(self):
        builder = RuleBuilder(fiscal_year="2026")
        builder.consume_codes(
            [
                ICD10Code(
                    code="S43.50XA",
                    code_normalized="S4350XA",
                    short_desc="desc",
                    long_desc="desc",
                    chapter="19",
                    chapter_range="S00-T88",
                    category3="S43",
                    parent_code="S43.50",
                    is_billable=True,
                    is_header=False,
                    fiscal_year="2026",
                    effective_start="2025-10-01",
                    effective_end=None,
                )
            ]
        )
        builder.consume_seven_character_definitions(
            [
                SevenCharacterDefinition(
                    anchor_code="S43",
                    anchor_code_normalized="S43",
                    fiscal_year="2026",
                    note_id="seven-note-1",
                    note_text="The appropriate 7th character is to be added",
                    allowed_7th_characters=["A", "D", "S"],
                    extension_definitions=[],
                )
            ]
        )
        note = ICD10Note(
            note_id="note-1",
            note_type="excludes1",
            anchor_code="F45.8",
            anchor_code_normalized="F458",
            applies_to="F45.8",
            note_text="sleep related bruxism (G47.63)",
            targets=extract_note_targets("sleep related bruxism (G47.63)"),
            fiscal_year="2026",
        )

        note_rules = builder.derive_rules_from_notes([note])
        final_rules = builder.finalize()

        assert note_rules[0].rule_type == "exclusion"
        assert note_rules[0].severity == "hard"
        assert note_rules[0].target_code == "G47.63"
        assert final_rules[0].rule_type == "requires_7th_character"
        assert final_rules[0].category3 == "S43"
        assert final_rules[0].anchor_code == "S43"
        assert final_rules[0].anchor_code_normalized == "S43"
        assert final_rules[0].note_id == "seven-note-1"
        assert final_rules[0].allowed_7th_characters == ["A", "D", "S"]
        assert final_rules[0].requires_7th_character is True
        assert final_rules[0].requires_placeholder_x is True
        assert final_rules[0].placeholder_strategy == "pad_to_six_before_seventh"
        assert final_rules[0].base_length_before_7th == 6
        assert final_rules[0].anchor_depth == 3
        assert final_rules[0].rule_scope == "anchor_prefix"
        assert final_rules[0].seven_character_mode == "required"

    def test_rule_builder_keeps_distinct_anchor_rules_within_one_category(self):
        builder = RuleBuilder(fiscal_year="2026")
        builder.consume_seven_character_definitions(
            [
                SevenCharacterDefinition(
                    anchor_code="S43",
                    anchor_code_normalized="S43",
                    fiscal_year="2026",
                    note_id="seven-note-category",
                    note_text="Category-level 7th character guidance",
                    allowed_7th_characters=["A", "D", "S"],
                    extension_definitions=[],
                ),
                SevenCharacterDefinition(
                    anchor_code="S43.50",
                    anchor_code_normalized="S4350",
                    fiscal_year="2026",
                    note_id="seven-note-subcategory",
                    note_text="Subcategory-level 7th character guidance",
                    allowed_7th_characters=["A", "D", "S"],
                    extension_definitions=[],
                ),
            ]
        )

        final_rules = builder.finalize()

        assert [rule.anchor_code_normalized for rule in final_rules] == ["S43", "S4350"]
        assert final_rules[0].requires_placeholder_x is True
        assert final_rules[0].placeholder_strategy == "pad_to_six_before_seventh"
        assert final_rules[0].anchor_depth == 3
        assert final_rules[1].requires_placeholder_x is True
        assert final_rules[1].placeholder_strategy == "pad_to_six_before_seventh"
        assert final_rules[1].anchor_depth == 5

    def test_rule_builder_marks_placeholder_strategy_none_when_anchor_is_six_chars(
        self,
    ):
        builder = RuleBuilder(fiscal_year="2026")
        builder.consume_seven_character_definitions(
            [
                SevenCharacterDefinition(
                    anchor_code="E08.321",
                    anchor_code_normalized="E08321",
                    fiscal_year="2026",
                    note_id="seven-note-e08321",
                    note_text="One of the following 7th characters is required.",
                    allowed_7th_characters=["1", "2", "3", "9"],
                    extension_definitions=[],
                )
            ]
        )

        final_rules = builder.finalize()

        assert len(final_rules) == 1
        assert final_rules[0].anchor_code_normalized == "E08321"
        assert final_rules[0].requires_placeholder_x is False
        assert final_rules[0].placeholder_strategy == "none"
        assert final_rules[0].anchor_depth == 6

    def test_rule_builder_skips_unsupported_notes_and_handles_notes_without_targets(
        self,
    ):
        builder = RuleBuilder(fiscal_year="2026")
        builder.consume_codes(
            [
                ICD10Code(
                    code="",
                    code_normalized="",
                    short_desc="desc",
                    long_desc="desc",
                    chapter="19",
                    chapter_range="S00-T88",
                    category3="",
                    parent_code=None,
                    is_billable=False,
                    is_header=True,
                    fiscal_year="2026",
                    effective_start="2025-10-01",
                    effective_end=None,
                )
            ]
        )
        supported_note = ICD10Note(
            note_id="note-supported",
            note_type="codeFirst",
            anchor_code="A00",
            anchor_code_normalized="A00",
            applies_to="A00",
            targets=[],
            note_text="Code first note",
            fiscal_year="2026",
        )
        unsupported_note = ICD10Note(
            note_id="note-unsupported",
            note_type="includes",
            anchor_code="A00",
            anchor_code_normalized="A00",
            applies_to="A00",
            targets=[],
            note_text="Includes note",
            fiscal_year="2026",
        )

        rules = builder.derive_rules_from_notes([supported_note, unsupported_note])
        final_rules = builder.finalize()

        assert len(rules) == 1
        assert rules[0].rule_type == "sequencing"
        assert rules[0].severity == "primary_first"
        assert final_rules == []


class TestIndexCorpusWriter:
    """Tests for the stable-index corpus writer."""

    @pytest.mark.asyncio
    async def test_write_codes_notes_and_rules_use_run_scoped_ids_and_inactive_docs(
        self,
    ):
        mock_client = AsyncMock()
        mock_client.bulk_update_documents.return_value = {"failed": 0}
        writer = IndexCorpusWriter(data_client=mock_client)

        code = ICD10Code(
            code="S43.50XA",
            code_normalized="S4350XA",
            short_desc="desc",
            long_desc="desc",
            chapter="19",
            chapter_range="S00-T88",
            category3="S43",
            parent_code="S43.50",
            is_billable=True,
            is_header=False,
            fiscal_year="2026",
            effective_start="2025-10-01",
            effective_end=None,
        )
        note = ICD10Note(
            note_id="note-1",
            note_type="excludes1",
            anchor_code="F45.8",
            anchor_code_normalized="F458",
            applies_to="F45.8",
            targets=[],
            note_text="text",
            fiscal_year="2026",
        )
        rule = ICD10Rule(
            rule_id="rule-1",
            rule_type="exclusion",
            fiscal_year="2026",
            category3="F45",
            anchor_code="F45.8",
            anchor_code_normalized="F458",
        )

        await writer.write_codes(codes=[code], run_id="run123")
        await writer.write_notes(notes=[note], run_id="run123")
        await writer.write_rules(rules=[rule], run_id="run123")

        first_call = mock_client.bulk_update_documents.await_args_list[0]
        assert first_call.kwargs["index"] == "icd10_codes"
        assert first_call.kwargs["documents"][0]["_id"] == "F26-run123-S4350XA"
        assert first_call.kwargs["documents"][0]["body"]["run_id"] == "run123"
        assert first_call.kwargs["documents"][0]["body"]["is_active"] is False
        assert (
            mock_client.bulk_update_documents.await_args_list[1].kwargs["index"]
            == "icd10_notes"
        )
        assert (
            mock_client.bulk_update_documents.await_args_list[1].kwargs["documents"][0][
                "_id"
            ]
            == "F26-run123-note-1"
        )
        assert (
            mock_client.bulk_update_documents.await_args_list[2].kwargs["index"]
            == "icd10_rules"
        )
        assert (
            mock_client.bulk_update_documents.await_args_list[2].kwargs["documents"][0][
                "_id"
            ]
            == "F26-run123-rule-1"
        )

    @pytest.mark.asyncio
    async def test_write_methods_skip_empty_batches(self):
        mock_client = AsyncMock()
        writer = IndexCorpusWriter(data_client=mock_client)

        await writer.write_codes(codes=[], run_id="run123")
        await writer.write_notes(notes=[], run_id="run123")
        await writer.write_rules(rules=[], run_id="run123")

        mock_client.bulk_update_documents.assert_not_awaited()

    @pytest.mark.asyncio
    async def test_write_documents_raises_on_bulk_failures(self):
        mock_client = AsyncMock()
        mock_client.bulk_update_documents.return_value = {"failed": 1}
        writer = IndexCorpusWriter(data_client=mock_client)

        code = ICD10Code(
            code="S43.50XA",
            code_normalized="S4350XA",
            short_desc="desc",
            long_desc="desc",
            chapter="19",
            chapter_range="S00-T88",
            category3="S43",
            parent_code="S43.50",
            is_billable=True,
            is_header=False,
            fiscal_year="2026",
            effective_start="2025-10-01",
            effective_end=None,
        )

        with pytest.raises(RuntimeError, match="failed document"):
            await writer.write_codes(codes=[code], run_id="run123")

    @pytest.mark.asyncio
    async def test_validate_target_indices_raises_clear_error_when_index_missing(self):
        mock_client = AsyncMock()
        mock_client.search_docs.side_effect = RuntimeError("Index not found")
        writer = IndexCorpusWriter(data_client=mock_client)

        with pytest.raises(RuntimeError, match="service-ai-data bootstrap"):
            await writer.validate_target_indices()

    @pytest.mark.asyncio
    async def test_activate_run_deactivates_old_docs_then_activates_current_run(self):
        mock_client = AsyncMock()
        mock_client.bulk_update_documents.return_value = {"failed": 0}
        mock_client.search_docs.side_effect = [
            {
                "hits": {
                    "hits": [
                        {
                            "_id": "F26-old-S4350XA",
                            "_source": {
                                "fiscal_year": "2026",
                                "run_id": "old",
                                "code_normalized": "S4350XA",
                                "is_active": True,
                            },
                            "sort": ["S4350XA"],
                        }
                    ]
                }
            },
            {
                "hits": {
                    "hits": [
                        {
                            "_id": "F26-run123-S4350XA",
                            "_source": {
                                "fiscal_year": "2026",
                                "run_id": "run123",
                                "code_normalized": "S4350XA",
                                "is_active": False,
                            },
                            "sort": ["S4350XA"],
                        }
                    ]
                }
            },
            {"hits": {"hits": []}},
            {"hits": {"hits": []}},
            {"hits": {"hits": []}},
            {"hits": {"hits": []}},
        ]
        writer = IndexCorpusWriter(data_client=mock_client)

        await writer.activate_run(fiscal_year="2026", run_id="run123")

        docs = mock_client.bulk_update_documents.await_args_list
        assert docs[0].kwargs["documents"][0]["body"]["is_active"] is False
        assert docs[1].kwargs["documents"][0]["body"]["is_active"] is True

    @pytest.mark.asyncio
    async def test_cleanup_inactive_runs_deletes_only_older_inactive_documents(self):
        mock_client = AsyncMock()
        writer = IndexCorpusWriter(data_client=mock_client)

        await writer.cleanup_inactive_runs(fiscal_year="2026", keep_run_id="run123")

        mock_client.delete_by_query.assert_any_await(
            index="icd10_codes",
            query_body={
                "query": {
                    "bool": {
                        "filter": [
                            {"term": {"fiscal_year": "2026"}},
                            {"term": {"is_active": False}},
                        ],
                        "must_not": [{"term": {"run_id": "run123"}}],
                    }
                }
            },
        )

    @pytest.mark.asyncio
    async def test_cleanup_run_deletes_failed_run_documents(self):
        mock_client = AsyncMock()
        writer = IndexCorpusWriter(data_client=mock_client)

        await writer.cleanup_run(fiscal_year="2026", run_id="run123")

        assert mock_client.delete_by_query.await_count == 3

    @pytest.mark.asyncio
    async def test_cleanup_run_ignores_missing_index_errors(self):
        mock_client = AsyncMock()
        mock_client.delete_by_query.side_effect = RuntimeError("Index not found")
        writer = IndexCorpusWriter(data_client=mock_client)

        await writer.cleanup_run(fiscal_year="2026", run_id="run123")

        assert mock_client.delete_by_query.await_count == 3

    @pytest.mark.asyncio
    async def test_close_delegates_to_data_client(self):
        mock_client = AsyncMock()
        writer = IndexCorpusWriter(data_client=mock_client)

        await writer.close()

        mock_client.close.assert_awaited_once()


class TestBuildIcd10CorpusComponent:
    """Tests for the coarse-grained build component."""

    @pytest.mark.asyncio
    async def test_run_async_streams_batches_and_writes_all_artifacts(self, tmp_path):
        xml_path = tmp_path / "icd10cm-tabular-2026.xml"
        xml_path.write_text(_sample_tabular_xml(), encoding="utf-8")

        mock_writer = AsyncMock(spec=IndexCorpusWriter)
        mock_writer.data_client = AsyncMock()
        component = BuildIcd10CorpusComponent(writer_factory=lambda: mock_writer)

        with (
            patch(
                "app.pipelines.icd10_collection.components.build_corpus.resolve_stale_builds",
                new=AsyncMock(),
            ) as mock_resolve,
            patch(
                "app.pipelines.icd10_collection.components.build_corpus.write_corpus_build_start",
                new=AsyncMock(return_value="meta-1"),
            ) as mock_start,
            patch(
                "app.pipelines.icd10_collection.components.build_corpus.write_corpus_build_complete",
                new=AsyncMock(),
            ) as mock_complete,
            patch(
                "app.pipelines.icd10_collection.components.build_corpus.uuid4"
            ) as mock_uuid,
        ):
            mock_uuid.return_value.hex = "run1234567890abcd"
            result = await component.run_async(
                xml_path=str(xml_path), fiscal_year="2026"
            )

        assert result == {"success": True, "error_message": None}
        mock_writer.validate_target_indices.assert_awaited_once()
        mock_resolve.assert_awaited_once_with(
            mock_writer.data_client,
            fiscal_year="2026",
        )
        mock_start.assert_awaited_once()
        assert mock_writer.write_codes.await_count >= 1
        assert mock_writer.write_notes.await_count >= 1
        assert mock_writer.write_rules.await_count >= 1
        mock_writer.activate_run.assert_awaited_once_with(
            fiscal_year="2026", run_id="run123456789"
        )
        mock_writer.cleanup_inactive_runs.assert_awaited_once_with(
            fiscal_year="2026", keep_run_id="run123456789"
        )
        mock_complete.assert_awaited_once()
        mock_writer.close.assert_awaited_once()

    @pytest.mark.asyncio
    async def test_run_async_returns_failure_and_cleans_up_failed_run(self, tmp_path):
        xml_path = tmp_path / "icd10cm-tabular-2026.xml"
        xml_path.write_text(_sample_tabular_xml(), encoding="utf-8")

        mock_writer = AsyncMock(spec=IndexCorpusWriter)
        mock_writer.data_client = AsyncMock()
        mock_writer.write_codes.side_effect = RuntimeError("bulk failed")
        component = BuildIcd10CorpusComponent(writer_factory=lambda: mock_writer)

        with (
            patch(
                "app.pipelines.icd10_collection.components.build_corpus.resolve_stale_builds",
                new=AsyncMock(),
            ),
            patch(
                "app.pipelines.icd10_collection.components.build_corpus.write_corpus_build_start",
                new=AsyncMock(return_value="meta-1"),
            ),
            patch(
                "app.pipelines.icd10_collection.components.build_corpus.write_corpus_build_complete",
                new=AsyncMock(),
            ) as mock_complete,
            patch(
                "app.pipelines.icd10_collection.components.build_corpus.uuid4"
            ) as mock_uuid,
        ):
            mock_uuid.return_value.hex = "run1234567890abcd"
            result = await component.run_async(
                xml_path=str(xml_path), fiscal_year="2026"
            )

        assert result["success"] is False
        assert result["error_message"] == "bulk failed"
        mock_writer.cleanup_run.assert_awaited_once_with(
            fiscal_year="2026", run_id="run123456789"
        )
        mock_complete.assert_awaited_once()
        mock_writer.close.assert_awaited_once()

    @pytest.mark.asyncio
    async def test_run_async_returns_failure_when_indices_are_missing(self, tmp_path):
        xml_path = tmp_path / "icd10cm-tabular-2026.xml"
        xml_path.write_text(_sample_tabular_xml(), encoding="utf-8")

        mock_writer = AsyncMock(spec=IndexCorpusWriter)
        mock_writer.data_client = AsyncMock()
        mock_writer.validate_target_indices.side_effect = RuntimeError(
            "ICD-10 target index 'icd10_codes' is missing in service-ai-data."
        )
        component = BuildIcd10CorpusComponent(writer_factory=lambda: mock_writer)

        with patch(
            "app.pipelines.icd10_collection.components.build_corpus.write_corpus_build_complete",
            new=AsyncMock(),
        ):
            result = await component.run_async(
                xml_path=str(xml_path), fiscal_year="2026"
            )

        assert result["success"] is False
        assert "icd10_codes" in result["error_message"]

    def test_run_sync_is_not_supported(self):
        component = BuildIcd10CorpusComponent(
            writer_factory=lambda: AsyncMock(spec=IndexCorpusWriter)
        )

        with pytest.raises(NotImplementedError):
            component.run(xml_path="/tmp/file.xml", fiscal_year="2026")

    @pytest.mark.asyncio
    async def test_run_async_raises_for_missing_xml(self):
        component = BuildIcd10CorpusComponent(
            writer_factory=lambda: AsyncMock(spec=IndexCorpusWriter)
        )

        with pytest.raises(FileNotFoundError):
            await component.run_async(xml_path="/tmp/missing.xml", fiscal_year="2026")

    @pytest.mark.asyncio
    async def test_write_rule_batches_skips_empty_rules(self):
        mock_writer = AsyncMock(spec=IndexCorpusWriter)
        component = BuildIcd10CorpusComponent(writer_factory=lambda: mock_writer)

        await component._write_rule_batches(
            note_rules=[],
            run_id="run123",
            stats=MagicMock(rules_written=0),
            writer=mock_writer,
        )

        mock_writer.write_rules.assert_not_awaited()

    @pytest.mark.asyncio
    async def test_run_async_creates_fresh_writer_per_run(self, tmp_path):
        xml_path = tmp_path / "icd10cm-tabular-2026.xml"
        xml_path.write_text(_sample_tabular_xml(), encoding="utf-8")

        first_writer = AsyncMock(spec=IndexCorpusWriter)
        first_writer.data_client = AsyncMock()
        second_writer = AsyncMock(spec=IndexCorpusWriter)
        second_writer.data_client = AsyncMock()
        writer_factory = MagicMock(side_effect=[first_writer, second_writer])
        component = BuildIcd10CorpusComponent(writer_factory=writer_factory)

        with (
            patch(
                "app.pipelines.icd10_collection.components.build_corpus.resolve_stale_builds",
                new=AsyncMock(),
            ),
            patch(
                "app.pipelines.icd10_collection.components.build_corpus.write_corpus_build_start",
                new=AsyncMock(return_value="meta-1"),
            ),
            patch(
                "app.pipelines.icd10_collection.components.build_corpus.write_corpus_build_complete",
                new=AsyncMock(),
            ),
            patch(
                "app.pipelines.icd10_collection.components.build_corpus.uuid4"
            ) as mock_uuid,
        ):
            mock_uuid.return_value.hex = "run1234567890abcd"
            await component.run_async(xml_path=str(xml_path), fiscal_year="2026")
            await component.run_async(xml_path=str(xml_path), fiscal_year="2026")

        assert writer_factory.call_count == 2
        first_writer.close.assert_awaited_once()
        second_writer.close.assert_awaited_once()


class TestICD10CollectionPipeline:
    """Tests for the top-level pipeline wrapper."""

    @patch("app.pipelines.icd10_collection.pipeline.BuildIcd10CorpusComponent")
    @patch("app.pipelines.icd10_collection.pipeline.AcquireReleaseComponent")
    @patch("app.pipelines.icd10_collection.pipeline.AsyncPipeline")
    def test_init_builds_shallow_haystack_graph(
        self,
        mock_pipeline_cls,
        mock_acquire_cls,
        mock_build_cls,
    ):
        mock_pipeline = MagicMock()
        mock_pipeline_cls.return_value = mock_pipeline

        pipeline = ICD10CollectionPipeline()

        assert pipeline.pipeline is mock_pipeline
        mock_pipeline.add_component.assert_any_call(
            "acquire", mock_acquire_cls.return_value
        )
        mock_pipeline.add_component.assert_any_call(
            "build", mock_build_cls.return_value
        )
        mock_pipeline.connect.assert_any_call("acquire.xml_path", "build.xml_path")
        mock_pipeline.connect.assert_any_call(
            "acquire.fiscal_year", "build.fiscal_year"
        )

    @pytest.mark.asyncio
    async def test_run_returns_successful_result(self):
        pipeline = ICD10CollectionPipeline.__new__(ICD10CollectionPipeline)
        pipeline.pipeline = AsyncMock()
        pipeline.pipeline.run_async.return_value = {
            "build": {"success": True, "error_message": None}
        }

        with (
            patch(
                "app.pipelines.icd10_collection.pipeline.DataServiceClient"
            ) as mock_client_cls,
            patch(
                "app.pipelines.icd10_collection.pipeline.get_collection_rerun_reason",
                new=AsyncMock(return_value=ICD10_ELAPSED_TIME_RERUN_REASON),
            ),
        ):
            mock_client = AsyncMock()
            mock_client.close = AsyncMock()
            mock_client_cls.return_value = mock_client
            result = await pipeline.run(fiscal_year="2026", force_refresh=False)

        assert result == ICD10CollectionResult(
            fiscal_year="2026",
            success=True,
            error_message=None,
        )

    @pytest.mark.asyncio
    async def test_run_wraps_pipeline_exception(self):
        pipeline = ICD10CollectionPipeline.__new__(ICD10CollectionPipeline)
        pipeline.pipeline = AsyncMock()
        pipeline.pipeline.run_async.side_effect = RuntimeError("boom")

        with (
            patch(
                "app.pipelines.icd10_collection.pipeline.DataServiceClient"
            ) as mock_client_cls,
            patch(
                "app.pipelines.icd10_collection.pipeline.get_collection_rerun_reason",
                new=AsyncMock(return_value=ICD10_ELAPSED_TIME_RERUN_REASON),
            ),
        ):
            mock_client = AsyncMock()
            mock_client.close = AsyncMock()
            mock_client_cls.return_value = mock_client
            result = await pipeline.run(fiscal_year="2026", force_refresh=False)

        assert result.success is False
        assert result.error_message == "boom"

    @pytest.mark.asyncio
    async def test_run_short_circuits_when_corpus_is_current(self):
        pipeline = ICD10CollectionPipeline.__new__(ICD10CollectionPipeline)
        pipeline.pipeline = AsyncMock()

        with (
            patch(
                "app.pipelines.icd10_collection.pipeline.DataServiceClient"
            ) as mock_client_cls,
            patch(
                "app.pipelines.icd10_collection.pipeline.get_collection_rerun_reason",
                new=AsyncMock(return_value=None),
            ),
        ):
            mock_client = AsyncMock()
            mock_client.close = AsyncMock()
            mock_client_cls.return_value = mock_client

            result = await pipeline.run(fiscal_year="2026", force_refresh=False)

        assert result == ICD10CollectionResult(
            fiscal_year="2026",
            success=True,
            skipped=True,
            skip_reason="fresh_corpus",
        )
        pipeline.pipeline.run_async.assert_not_awaited()

    @pytest.mark.asyncio
    async def test_run_force_refresh_bypasses_short_circuit(self):
        pipeline = ICD10CollectionPipeline.__new__(ICD10CollectionPipeline)
        pipeline.pipeline = AsyncMock()
        pipeline.pipeline.run_async.return_value = {
            "build": {"success": True, "error_message": None}
        }

        result = await pipeline.run(fiscal_year="2026", force_refresh=True)

        assert result.success is True
        assert result.skipped is False
        pipeline.pipeline.run_async.assert_awaited_once()

    def test_factory_returns_pipeline_instance(self):
        from app.pipelines.icd10_collection.pipeline import _icd10_collection_factory

        with patch(
            "app.pipelines.icd10_collection.pipeline.ICD10CollectionPipeline"
        ) as mock_pipeline_cls:
            instance = _icd10_collection_factory()

        assert instance is mock_pipeline_cls.return_value


class TestIcd10CorpusMetadata:
    """Tests for ICD-10 corpus metadata helpers."""

    @pytest.mark.asyncio
    async def test_resolve_stale_builds_marks_prior_runs_stale(self):
        mock_client = AsyncMock()
        mock_client.search_docs.return_value = {
            "hits": {"hits": [{"_id": "meta-1"}, {"_id": "meta-2"}]}
        }

        await resolve_stale_builds(mock_client, fiscal_year="2026")

        assert mock_client.update_document.await_count == 2

    @pytest.mark.asyncio
    async def test_resolve_stale_builds_swallows_search_failures(self):
        mock_client = AsyncMock()
        mock_client.search_docs.side_effect = RuntimeError("boom")

        await resolve_stale_builds(mock_client, fiscal_year="2026")

        mock_client.update_document.assert_not_awaited()

    @pytest.mark.asyncio
    async def test_write_corpus_build_start_returns_metadata_id(self):
        mock_client = AsyncMock()
        mock_client.search_docs.return_value = {"hits": {"hits": []}}
        mock_client.create_document.return_value = {"doc_id": "meta-1"}

        result = await write_corpus_build_start(
            mock_client,
            fiscal_year="2026",
            run_id="run123",
        )

        assert result == "meta-1"
        assert mock_client.search_docs.await_count == 2
        body = mock_client.create_document.call_args.args[1]
        assert body["schema_revision"] == ICD10_CORPUS_SCHEMA_REVISION
        assert body["rerun_required"] is False
        assert body["rerun_reason"] is None

    @pytest.mark.asyncio
    async def test_mark_schema_outdated_builds_flags_old_completed_runs(self):
        mock_client = AsyncMock()
        mock_client.search_docs.return_value = {
            "hits": {
                "hits": [
                    {
                        "_id": "meta-old",
                        "_source": {
                            "schema_revision": "1",
                            "status": "COMPLETE",
                        },
                    },
                    {
                        "_id": "meta-current",
                        "_source": {
                            "schema_revision": ICD10_CORPUS_SCHEMA_REVISION,
                            "status": "COMPLETE",
                        },
                    },
                ]
            }
        }

        await mark_schema_outdated_builds(mock_client, fiscal_year="2026")

        mock_client.update_document.assert_awaited_once_with(
            index="icd10_corpus_metadata",
            doc_id="meta-old",
            document_body={
                "rerun_required": True,
                "rerun_reason": ICD10_SCHEMA_REVISION_RERUN_REASON,
            },
        )

    @pytest.mark.asyncio
    async def test_mark_elapsed_outdated_builds_flags_old_completed_runs(self):
        mock_client = AsyncMock()
        now = datetime(2026, 4, 14, tzinfo=UTC)
        old_end_time = now - timedelta(days=settings.ICD10_STALE_AFTER_DAYS + 1)
        fresh_end_time = now - timedelta(days=settings.ICD10_STALE_AFTER_DAYS - 1)
        mock_client.search_docs.return_value = {
            "hits": {
                "hits": [
                    {
                        "_id": "meta-old",
                        "_source": {
                            "status": "COMPLETE",
                            "end_time": old_end_time.isoformat(),
                        },
                    },
                    {
                        "_id": "meta-fresh",
                        "_source": {
                            "status": "COMPLETE",
                            "end_time": fresh_end_time.isoformat(),
                        },
                    },
                ]
            }
        }

        await mark_elapsed_outdated_builds(
            mock_client,
            fiscal_year="2026",
            now=now,
        )

        mock_client.update_document.assert_awaited_once_with(
            index="icd10_corpus_metadata",
            doc_id="meta-old",
            document_body={
                "rerun_required": True,
                "rerun_reason": ICD10_ELAPSED_TIME_RERUN_REASON,
            },
        )

    @pytest.mark.asyncio
    async def test_get_latest_completed_build_returns_newest_hit(self):
        mock_client = AsyncMock()
        mock_client.search_docs.return_value = {
            "hits": {
                "hits": [
                    {
                        "_id": "meta-current",
                        "_source": {"status": "COMPLETE"},
                    }
                ]
            }
        }

        result = await get_latest_completed_build(mock_client, fiscal_year="2026")

        assert result == {
            "_id": "meta-current",
            "_source": {"status": "COMPLETE"},
        }

    @pytest.mark.asyncio
    async def test_has_active_corpus_documents_returns_true_when_present(self):
        mock_client = AsyncMock()
        mock_client.search_docs.return_value = {"hits": {"hits": [{"_id": "code-1"}]}}

        result = await has_active_corpus_documents(mock_client, fiscal_year="2026")

        assert result is True

    @pytest.mark.asyncio
    async def test_get_collection_rerun_reason_returns_missing_completed_build(self):
        mock_client = AsyncMock()
        mock_client.search_docs.return_value = {"hits": {"hits": []}}

        result = await get_collection_rerun_reason(mock_client, fiscal_year="2026")

        assert result == ICD10_MISSING_COMPLETED_BUILD_RERUN_REASON

    @pytest.mark.asyncio
    async def test_get_collection_rerun_reason_returns_missing_active_documents(self):
        now = datetime(2026, 4, 14, tzinfo=UTC)
        mock_client = AsyncMock()
        mock_client.search_docs.side_effect = [
            {
                "hits": {
                    "hits": [
                        {
                            "_id": "meta-current",
                            "_source": {
                                "schema_revision": ICD10_CORPUS_SCHEMA_REVISION,
                                "status": "COMPLETE",
                                "end_time": now.isoformat(),
                            },
                        }
                    ]
                }
            },
            {"hits": {"hits": []}},
        ]

        result = await get_collection_rerun_reason(
            mock_client,
            fiscal_year="2026",
            now=datetime(2026, 4, 15, tzinfo=UTC),
        )

        assert result == ICD10_MISSING_ACTIVE_DOCUMENTS_RERUN_REASON

    @pytest.mark.asyncio
    async def test_get_collection_rerun_reason_returns_none_when_current(self):
        now = datetime(2026, 4, 14, tzinfo=UTC)
        mock_client = AsyncMock()
        mock_client.search_docs.side_effect = [
            {
                "hits": {
                    "hits": [
                        {
                            "_id": "meta-current",
                            "_source": {
                                "schema_revision": ICD10_CORPUS_SCHEMA_REVISION,
                                "status": "COMPLETE",
                                "end_time": now.isoformat(),
                            },
                        }
                    ]
                }
            },
            {"hits": {"hits": [{"_id": "code-1"}]}},
        ]

        result = await get_collection_rerun_reason(
            mock_client,
            fiscal_year="2026",
            now=datetime(2026, 4, 15, tzinfo=UTC),
        )

        assert result is None

    def test_get_rerun_reason_returns_existing_flag_reason(self):
        result = get_rerun_reason(
            {"rerun_required": True, "rerun_reason": "schema_revision_changed"}
        )

        assert result == ICD10_SCHEMA_REVISION_RERUN_REASON

    def test_get_rerun_reason_detects_schema_revision_drift(self):
        result = get_rerun_reason(
            {"schema_revision": "1", "status": "COMPLETE"},
            now=datetime(2026, 4, 14, tzinfo=UTC),
        )

        assert result == ICD10_SCHEMA_REVISION_RERUN_REASON

    def test_get_rerun_reason_detects_elapsed_time_staleness(self):
        now = datetime(2026, 4, 14, tzinfo=UTC)
        old_end_time = now - timedelta(days=settings.ICD10_STALE_AFTER_DAYS + 1)

        result = get_rerun_reason(
            {
                "schema_revision": ICD10_CORPUS_SCHEMA_REVISION,
                "status": "COMPLETE",
                "end_time": old_end_time.isoformat(),
            },
            now=now,
        )

        assert result == ICD10_ELAPSED_TIME_RERUN_REASON

    def test_get_rerun_reason_returns_none_for_current_build(self):
        now = datetime(2026, 4, 14, tzinfo=UTC)
        fresh_end_time = now - timedelta(days=settings.ICD10_STALE_AFTER_DAYS - 1)

        result = get_rerun_reason(
            {
                "schema_revision": ICD10_CORPUS_SCHEMA_REVISION,
                "status": "COMPLETE",
                "end_time": fresh_end_time.isoformat(),
            },
            now=now,
        )

        assert result is None

    @pytest.mark.asyncio
    async def test_write_corpus_build_start_returns_none_on_failure(self):
        mock_client = AsyncMock()
        mock_client.search_docs.return_value = {"hits": {"hits": []}}
        mock_client.create_document.side_effect = RuntimeError("boom")

        result = await write_corpus_build_start(
            mock_client,
            fiscal_year="2026",
            run_id="run123",
        )

        assert result is None

    @pytest.mark.asyncio
    async def test_write_corpus_build_complete_updates_metadata(self):
        mock_client = AsyncMock()
        stats = MagicMock(codes_written=1, notes_written=2, rules_written=3)
        start_time = datetime.now(UTC)

        await write_corpus_build_complete(
            mock_client,
            doc_id="meta-1",
            fiscal_year="2026",
            run_id="run123",
            success=True,
            start_time=start_time,
            stats=stats,
        )

        mock_client.update_document.assert_awaited_once()
        body = mock_client.update_document.call_args.kwargs["document_body"]
        assert body["schema_revision"] == ICD10_CORPUS_SCHEMA_REVISION
        assert body["rerun_required"] is False
        assert body["rerun_reason"] is None

    @pytest.mark.asyncio
    async def test_write_corpus_build_complete_noops_without_doc_id(self):
        mock_client = AsyncMock()

        await write_corpus_build_complete(
            mock_client,
            doc_id=None,
            fiscal_year="2026",
            run_id="run123",
            success=False,
            start_time=datetime.now(UTC),
            stats=MagicMock(codes_written=0, notes_written=0, rules_written=0),
            error_message="boom",
        )

        mock_client.update_document.assert_not_awaited()

    @pytest.mark.asyncio
    async def test_write_corpus_build_complete_swallows_update_failures(self):
        mock_client = AsyncMock()
        mock_client.update_document.side_effect = RuntimeError("boom")

        await write_corpus_build_complete(
            mock_client,
            doc_id="meta-1",
            fiscal_year="2026",
            run_id="run123",
            success=False,
            start_time=datetime.now(UTC),
            stats=MagicMock(codes_written=0, notes_written=0, rules_written=0),
            error_message="boom",
        )
