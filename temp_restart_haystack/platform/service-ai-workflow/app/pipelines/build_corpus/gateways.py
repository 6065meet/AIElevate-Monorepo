"""Build corpus gateway – concurrent LLM augmentation + batched ES indexing."""

import asyncio
import json
from typing import Any

from haystack.utils import Secret
from library_ai_data_client.data_service_client import DataServiceClient
from library_ai_logging.logging_config import setup_logging

from app.components.llm.retry_chat_generator import RetryableChatGenerator
from app.core.config import settings
from app.models.build_corpus import (
    AugmentedPlan,
    AugmentedPlanData,
    IndexingResult,
    RawPlan,
)
from app.observability import described_component as component
from app.pipelines.build_corpus.prompts import (
    CORPUS_AUGMENT_SYSTEM,
    CORPUS_AUGMENT_USER,
)

logger = setup_logging()

PLAN_CORPUS_INDEX = "plan_corpus"
_DEFAULT_BATCH_SIZE = 25  # write to ES every N completed plans
_DEFAULT_LLM_CONCURRENCY = 3  # max in-flight LLM calls at any time


def _build_user_prompt(plan: RawPlan) -> str:
    return CORPUS_AUGMENT_USER.replace("{{ plan_name }}", plan.name).replace(
        "{{ payer_name }}", plan.payer_name or "Unknown Payer"
    )


def _build_doc_text(plan: RawPlan, aug: AugmentedPlanData) -> str:
    parts = [plan.name, plan.payer_name or "", aug.description, *aug.keywords]
    return " ".join(p for p in parts if p).strip()


def _fallback_augmentation(plan: RawPlan) -> AugmentedPlan:
    return AugmentedPlan(
        original=plan,
        augmented=AugmentedPlanData(
            description="Fallback: Augmentation failed.",
            keywords=[],
        ),
        doc_text=f"{plan.name} {plan.payer_name or ''}".strip(),
    )


@component
class AugmentAndIndexNode:
    """Augment raw plans with LLM metadata and index them in batches.

    LLM calls run as a true sliding window (bounded by ``llm_concurrency``).
    ES writes happen every ``batch_size`` completed results, keeping peak
    memory at O(batch_size) and committing progress incrementally.
    """

    def __init__(
        self,
        index: str = PLAN_CORPUS_INDEX,
        batch_size: int = _DEFAULT_BATCH_SIZE,
        llm_concurrency: int = _DEFAULT_LLM_CONCURRENCY,
        generator: RetryableChatGenerator | None = None,
        max_retries: int | None = None,
        data_client: DataServiceClient | None = None,
    ) -> None:
        """Initialize AugmentAndIndexNode with indexing and LLM configuration."""
        self.index = index
        self.batch_size = batch_size
        self.llm_concurrency = llm_concurrency
        self.data_client = data_client
        self.model = settings.GPT_MODEL_NAME or "inclusionAI/Qwen3-32B-AWorld"
        self.generator = generator or RetryableChatGenerator(
            model=self.model,
            api_base_url=settings.LLM_SERVICE_URL,
            api_key=Secret.from_token(settings.CHAT_OPENAI_API_KEY or "not-used"),
            timeout=settings.LLM_TIMEOUT,
            max_retries=max_retries or settings.LLM_MAX_RETRIES,
            wait_start=settings.LLM_RETRY_WAIT_START,
            wait_multiplier=settings.LLM_RETRY_WAIT_MULTIPLIER,
            max_wait=settings.LLM_RETRY_MAX_WAIT,
        )

    @component.output_types(result=IndexingResult)
    def run(self, plans: list[RawPlan]) -> dict[str, IndexingResult]:
        """Sync stub – enforces async execution."""
        raise NotImplementedError("Use run_async() or an AsyncPipeline.")

    @component.output_types(result=IndexingResult)
    async def run_async(self, plans: list[RawPlan]) -> dict[str, IndexingResult]:
        """Augment all plans concurrently and write to ES every batch_size results."""
        if not plans:
            logger.warning("No plans to process.")
            return {"result": IndexingResult(indexed_count=0, status="EMPTY")}

        total = len(plans)
        logger.info(
            "AugmentAndIndexNode starting",
            total_plans=total,
            llm_concurrency=self.llm_concurrency,
            batch_size=self.batch_size,
        )

        indexed_count = 0
        failed_count = 0
        buffer: list[AugmentedPlan] = []
        semaphore = asyncio.Semaphore(self.llm_concurrency)

        async def _process(plan: RawPlan) -> AugmentedPlan:
            async with semaphore:
                return await self._augment_with_fallback(plan)

        es = self.data_client or DataServiceClient()
        try:
            tasks = [asyncio.create_task(_process(p)) for p in plans]
            for completed, fut in enumerate(asyncio.as_completed(tasks), start=1):
                augmented = await fut
                buffer.append(augmented)
                if completed % 10 == 0 or completed == total:
                    logger.info(
                        "Augmentation progress",
                        completed=completed,
                        total=total,
                        buffer_size=len(buffer),
                        indexed_so_far=indexed_count,
                    )
                if len(buffer) >= self.batch_size:
                    b_indexed, b_failed = await self._bulk_index(es, buffer)
                    indexed_count += b_indexed
                    failed_count += b_failed
                    logger.info(
                        "Batch flushed to ES",
                        batch_indexed=b_indexed,
                        batch_failed=b_failed,
                        total_indexed=indexed_count,
                    )
                    buffer.clear()

            if buffer:
                b_indexed, b_failed = await self._bulk_index(es, buffer)
                indexed_count += b_indexed
                failed_count += b_failed
                logger.info(
                    "Final batch flushed to ES",
                    batch_indexed=b_indexed,
                    batch_failed=b_failed,
                    total_indexed=indexed_count,
                )

        finally:
            if not self.data_client:
                await es.close()

        status = "SUCCESS" if failed_count == 0 else "PARTIAL_FAILURE"
        logger.info(
            "AugmentAndIndexNode complete",
            indexed=indexed_count,
            failed=failed_count,
            status=status,
        )
        return {
            "result": IndexingResult(
                indexed_count=indexed_count,
                failed_count=failed_count,
                status=status,
            )
        }

    async def _augment_with_fallback(self, plan: RawPlan) -> AugmentedPlan:
        """Augment a single plan; return a fallback on any failure."""
        try:
            aug_data = await self._augment_single(plan)
            return AugmentedPlan(
                original=plan,
                augmented=aug_data,
                doc_text=_build_doc_text(plan, aug_data),
            )
        except Exception as exc:
            logger.error(
                "Augmentation failed",
                plan_name=plan.name,
                plan_id=plan.id,
                error=str(exc),
            )
            return _fallback_augmentation(plan)

    async def _augment_single(self, plan: RawPlan) -> AugmentedPlanData:
        """Call the LLM for a single plan and parse the structured response."""
        messages = [
            {"role": "system", "content": CORPUS_AUGMENT_SYSTEM},
            {"role": "user", "content": _build_user_prompt(plan)},
        ]
        response = await self.generator.run_chat_completions_async(
            messages=messages,
            model=self.model,
            temperature=0.0,
            response_format={"type": "json_object"},
        )
        content = response.choices[0].message.content
        if not content:
            raise ValueError("LLM returned empty response")
        data = json.loads(content)
        missing = [f for f in ("description", "keywords") if not data.get(f)]
        if missing:
            raise ValueError(
                f"LLM response missing required fields: {missing}."
                f" Got: {list(data.keys())}"
            )
        return AugmentedPlanData(**data)

    async def _bulk_index(
        self, es: DataServiceClient, plans: list[AugmentedPlan]
    ) -> tuple[int, int]:
        """Bulk-index a batch; return (indexed, failed) using per-doc response."""
        if not plans:
            return 0, 0
        documents = [self._plan_to_doc(p) for p in plans]
        try:
            resp = await es.bulk_update_documents(index=self.index, documents=documents)
            if isinstance(resp, dict) and "failed" in resp:
                failed = resp["failed"]
                return len(documents) - failed, failed
            return len(documents), 0
        except Exception as exc:
            logger.error("Bulk index failed", batch_size=len(documents), error=str(exc))
            return 0, len(documents)

    @staticmethod
    def _plan_to_doc(plan: AugmentedPlan) -> dict[str, Any]:
        return {
            "_id": plan.original.id,
            "body": {
                "original_id": plan.original.id,
                "original_name": plan.original.name,
                "doc_text": plan.doc_text,
            },
        }
