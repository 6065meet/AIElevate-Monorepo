"""Tests for QueryAugmentorNode plan-mapping processor."""

import asyncio
import json
from unittest.mock import AsyncMock, MagicMock

import pytest

from app.models.plan_mapping import AugmentedQuery
from app.pipelines.plan_mapping.processors.query_augmentor import QueryAugmentorNode

# ── __init__ ──────────────────────────────────────────────────────────────────


class TestQueryAugmentorNodeInit:
    """Tests for QueryAugmentorNode.__init__."""

    def test_provided_generator_is_used(self):
        """A custom generator passed at construction should be stored."""
        mock_gen = MagicMock()
        node = QueryAugmentorNode(generator=mock_gen)
        assert node.generator is mock_gen

    def test_model_defaults_to_settings_value(self):
        """Model name should come from settings.GPT_MODEL_NAME when set."""
        from unittest.mock import patch

        mock_gen = MagicMock()
        with patch(
            "app.pipelines.plan_mapping.processors.query_augmentor.settings"
        ) as mock_settings:
            mock_settings.GPT_MODEL_NAME = "gpt-4o-mini"
            node = QueryAugmentorNode(generator=mock_gen)
        assert node.model == "gpt-4o-mini"

    def test_model_falls_back_to_default_when_settings_empty(self):
        """Model name should fall back to the hardcoded default when settings unset."""
        from unittest.mock import patch

        mock_gen = MagicMock()
        with patch(
            "app.pipelines.plan_mapping.processors.query_augmentor.settings"
        ) as mock_settings:
            mock_settings.GPT_MODEL_NAME = ""
            node = QueryAugmentorNode(generator=mock_gen)
        assert node.model == "inclusionAI/Qwen3-32B-AWorld"


# ── run / run_async ───────────────────────────────────────────────────────────


class TestQueryAugmentorNodeRun:
    """Tests for QueryAugmentorNode.run (sync stub) and run_async."""

    def test_run_raises_not_implemented(self):
        """Synchronous run() must raise NotImplementedError."""
        node = QueryAugmentorNode(generator=MagicMock())
        with pytest.raises(NotImplementedError):
            node.run(raw_plan_name="test")

    def test_run_async_none_name_returns_empty_query(self):
        """run_async with None raw_plan_name should return an empty AugmentedQuery."""
        node = QueryAugmentorNode(generator=MagicMock())
        result = asyncio.run(node.run_async(raw_plan_name=None))
        aug = result["augmented_query"]
        assert isinstance(aug, AugmentedQuery)
        assert aug.definition == ""
        assert aug.keywords == []
        assert aug.regex_positive == ""

    def test_run_async_empty_string_returns_empty_query(self):
        """run_async with empty string should return an empty AugmentedQuery."""
        node = QueryAugmentorNode(generator=MagicMock())
        result = asyncio.run(node.run_async(raw_plan_name=""))
        aug = result["augmented_query"]
        assert aug.definition == ""

    def test_run_async_successful_llm_response(self):
        """Valid LLM JSON response should be parsed into a populated AugmentedQuery."""
        mock_gen = AsyncMock()
        mock_response = MagicMock()
        mock_response.choices[0].message.content = json.dumps(
            {
                "definition": "A Medicare Advantage plan by Aetna",
                "keywords": ["aetna", "medicare", "advantage"],
                "regex_positive": "aetna.*medicare",
                "regex_negative": None,
            }
        )
        mock_gen.run_chat_completions_async = AsyncMock(return_value=mock_response)

        node = QueryAugmentorNode(generator=mock_gen)
        result = asyncio.run(node.run_async(raw_plan_name="Aetna Medicare PPO"))

        aug = result["augmented_query"]
        assert isinstance(aug, AugmentedQuery)
        assert aug.definition == "A Medicare Advantage plan by Aetna"
        assert "aetna" in aug.keywords
        assert aug.regex_positive == "aetna.*medicare"

    def test_run_async_passes_payer_to_prompt(self):
        """payer_number_id should be in the user prompt."""
        mock_gen = AsyncMock()
        mock_response = MagicMock()
        mock_response.choices[0].message.content = json.dumps(
            {
                "definition": "A plan",
                "keywords": ["cigna"],
                "regex_positive": "cigna.*hmo",
            }
        )
        mock_gen.run_chat_completions_async = AsyncMock(return_value=mock_response)

        node = QueryAugmentorNode(generator=mock_gen)
        asyncio.run(
            node.run_async(
                raw_plan_name="Cigna HMO",
                payer_number_id="PN999",
            )
        )

        call_kwargs = mock_gen.run_chat_completions_async.call_args[1]
        user_message = next(m for m in call_kwargs["messages"] if m["role"] == "user")
        assert "PN999" in user_message["content"]

    def test_run_async_empty_llm_content_falls_back(self):
        """Empty LLM response content should trigger the fallback AugmentedQuery."""
        mock_gen = AsyncMock()
        mock_response = MagicMock()
        mock_response.choices[0].message.content = ""
        mock_gen.run_chat_completions_async = AsyncMock(return_value=mock_response)

        node = QueryAugmentorNode(generator=mock_gen)
        result = asyncio.run(node.run_async(raw_plan_name="Aetna Medicare PPO"))

        aug = result["augmented_query"]
        # Fallback uses raw plan name as the definition
        assert aug.definition == "Aetna Medicare PPO"
        assert "Aetna Medicare PPO" in aug.keywords

    def test_run_async_missing_definition_field_falls_back(self):
        """LLM response missing the 'definition' field should trigger the fallback."""
        mock_gen = AsyncMock()
        mock_response = MagicMock()
        mock_response.choices[0].message.content = json.dumps(
            {
                "keywords": ["aetna"],
                "regex_positive": "aetna",
                # 'definition' is absent
            }
        )
        mock_gen.run_chat_completions_async = AsyncMock(return_value=mock_response)

        node = QueryAugmentorNode(generator=mock_gen)
        result = asyncio.run(node.run_async(raw_plan_name="Aetna PPO"))

        aug = result["augmented_query"]
        assert aug.definition == "Aetna PPO"

    def test_run_async_missing_keywords_field_falls_back(self):
        """LLM response missing 'keywords' should trigger the fallback."""
        mock_gen = AsyncMock()
        mock_response = MagicMock()
        mock_response.choices[0].message.content = json.dumps(
            {
                "definition": "A plan",
                "regex_positive": "aetna",
                # 'keywords' is absent
            }
        )
        mock_gen.run_chat_completions_async = AsyncMock(return_value=mock_response)

        node = QueryAugmentorNode(generator=mock_gen)
        result = asyncio.run(node.run_async(raw_plan_name="Aetna PPO"))

        aug = result["augmented_query"]
        assert aug.definition == "Aetna PPO"

    def test_run_async_llm_exception_falls_back(self):
        """Any exception from the LLM call should produce a graceful fallback."""
        mock_gen = AsyncMock()
        mock_gen.run_chat_completions_async = AsyncMock(
            side_effect=RuntimeError("LLM service unavailable")
        )

        node = QueryAugmentorNode(generator=mock_gen)
        result = asyncio.run(node.run_async(raw_plan_name="Cigna HMO Gold"))

        aug = result["augmented_query"]
        assert aug.definition == "Cigna HMO Gold"
        assert "Cigna HMO Gold" in aug.keywords
        assert aug.regex_positive == "Cigna HMO Gold"

    def test_run_async_fallback_regex_negative_is_none(self):
        """The fallback AugmentedQuery should have regex_negative set to None."""
        mock_gen = AsyncMock()
        mock_gen.run_chat_completions_async = AsyncMock(side_effect=Exception("error"))

        node = QueryAugmentorNode(generator=mock_gen)
        result = asyncio.run(node.run_async(raw_plan_name="Unknown Plan"))

        assert result["augmented_query"].regex_negative is None
