"""Coarse-grained Haystack component for ICD-10 corpus construction."""

from collections.abc import Callable
from datetime import UTC, datetime
from pathlib import Path
from typing import Any
from uuid import uuid4

from haystack import component
from library_ai_logging.logging_config import setup_logging

from app.core.config import settings
from app.pipelines.icd10_collection.corpus_metadata import (
    resolve_stale_builds,
    write_corpus_build_complete,
    write_corpus_build_start,
)
from app.pipelines.icd10_collection.derivation.rule_builder import RuleBuilder
from app.pipelines.icd10_collection.gateways.index_corpus import IndexCorpusWriter
from app.pipelines.icd10_collection.models import BuildStats
from app.pipelines.icd10_collection.parsing.tabular_stream import TabularStreamReader

logger = setup_logging()


@component
class BuildIcd10CorpusComponent:
    """Build and write the ICD-10 corpus using a streaming ETL loop."""

    def __init__(
        self,
        *,
        reader: TabularStreamReader | None = None,
        writer_factory: Callable[[], IndexCorpusWriter] | None = None,
    ) -> None:
        """Initialize the streaming reader and stable-index writer factory."""
        self.reader = reader or TabularStreamReader(
            code_batch_size=settings.ICD10_CODES_BATCH_SIZE,
            note_batch_size=settings.ICD10_NOTES_BATCH_SIZE,
        )
        self.writer_factory = writer_factory or IndexCorpusWriter

    @component.output_types(success=bool, error_message=str | None)
    async def run_async(self, xml_path: str, fiscal_year: str) -> dict[str, Any]:
        """Parse, derive, and write the ICD-10 corpus for one fiscal year."""
        stats = BuildStats()
        builder = RuleBuilder(fiscal_year=fiscal_year)
        run_id = uuid4().hex[:12]
        metadata_doc_id: str | None = None
        start_time = datetime.now(UTC)
        xml_file = Path(xml_path)
        writer = self.writer_factory()
        if not xml_file.is_file():
            raise FileNotFoundError(f"ICD-10 tabular XML not found: {xml_path}")

        logger.info(
            "Building ICD-10 corpus",
            fiscal_year=fiscal_year,
            run_id=run_id,
            xml_path=xml_path,
        )
        try:
            await writer.validate_target_indices()
            await resolve_stale_builds(
                writer.data_client,
                fiscal_year=fiscal_year,
            )
            metadata_doc_id = await write_corpus_build_start(
                writer.data_client,
                fiscal_year=fiscal_year,
                run_id=run_id,
            )

            for batch in self.reader.iter_batches(
                xml_path=xml_file,
                fiscal_year=fiscal_year,
            ):
                if batch.codes:
                    await writer.write_codes(codes=batch.codes, run_id=run_id)
                    stats.codes_written += len(batch.codes)
                    builder.consume_codes(batch.codes)

                if batch.notes:
                    await writer.write_notes(notes=batch.notes, run_id=run_id)
                    stats.notes_written += len(batch.notes)
                    note_rules = builder.derive_rules_from_notes(batch.notes)
                    await self._write_rule_batches(
                        note_rules=note_rules,
                        run_id=run_id,
                        stats=stats,
                        writer=writer,
                    )

                if batch.seven_character_definitions:
                    builder.consume_seven_character_definitions(
                        batch.seven_character_definitions
                    )

            await self._write_rule_batches(
                note_rules=builder.finalize(),
                run_id=run_id,
                stats=stats,
                writer=writer,
            )
            await writer.activate_run(fiscal_year=fiscal_year, run_id=run_id)
            await writer.cleanup_inactive_runs(
                fiscal_year=fiscal_year,
                keep_run_id=run_id,
            )
            await write_corpus_build_complete(
                writer.data_client,
                doc_id=metadata_doc_id,
                fiscal_year=fiscal_year,
                run_id=run_id,
                success=True,
                start_time=start_time,
                stats=stats,
            )
            logger.info(
                "ICD-10 corpus build complete",
                fiscal_year=fiscal_year,
                run_id=run_id,
                codes_written=stats.codes_written,
                notes_written=stats.notes_written,
                rules_written=stats.rules_written,
            )
            return {"success": True, "error_message": None}
        except Exception as exc:
            await writer.cleanup_run(fiscal_year=fiscal_year, run_id=run_id)
            await write_corpus_build_complete(
                writer.data_client,
                doc_id=metadata_doc_id,
                fiscal_year=fiscal_year,
                run_id=run_id,
                success=False,
                start_time=start_time,
                stats=stats,
                error_message=str(exc),
            )
            logger.error(
                "ICD-10 corpus build failed",
                fiscal_year=fiscal_year,
                run_id=run_id,
                error=str(exc),
            )
            return {"success": False, "error_message": str(exc)}
        finally:
            await writer.close()

    @component.output_types(success=bool, error_message=str | None)
    def run(self, xml_path: str, fiscal_year: str) -> dict[str, Any]:
        """Sync execution is not supported for the build component."""
        raise NotImplementedError(
            "BuildIcd10CorpusComponent only supports async execution."
        )

    async def _write_rule_batches(
        self,
        *,
        note_rules,
        run_id: str,
        stats: BuildStats,
        writer: IndexCorpusWriter,
    ) -> None:
        if not note_rules:
            return

        batch_size = settings.ICD10_RULES_BATCH_SIZE
        for batch_start in range(0, len(note_rules), batch_size):
            rule_batch = note_rules[batch_start : batch_start + batch_size]
            await writer.write_rules(rules=rule_batch, run_id=run_id)
            stats.rules_written += len(rule_batch)
