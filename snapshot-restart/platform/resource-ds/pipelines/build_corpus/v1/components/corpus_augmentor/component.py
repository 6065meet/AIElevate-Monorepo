import json
import logging
from typing import List, Dict, Any

from haystack import component
from jinja2 import Template

from build_corpus.v1.models import RawPlan, AugmentedPlan, AugmentedPlanData
from build_corpus.v1.components.corpus_augmentor.prompts import CorpusAugmentorPrompts
from build_corpus.v1.utils.llm_client import LLMClientQwen3Azure

logger = logging.getLogger(__name__)


@component
class CorpusAugmentor:
    """
    Component for augmenting raw plans with LLM-generated metadata.
    """

    def __init__(self, llm_client: Any = None):
        """
        Initialize the CorpusAugmentor.

        Args:
            llm_client: The LLM client to use. Defaults to LLMClientQwen3Azure.
        """
        self.llm_client = llm_client or LLMClientQwen3Azure()
        self.prompts = CorpusAugmentorPrompts()
        self._user_template = Template(self.prompts.user_template)

    @component.output_types(augmented_plans=List[AugmentedPlan])
    def run(self, plans: List[RawPlan]) -> Dict[str, List[AugmentedPlan]]:
        """
        Augments a list of raw plans using an LLM.

        Args:
            plans: A list of RawPlan instances.

        Returns:
            A dictionary containing a list of AugmentedPlan instances.
        """
        logger.info(f"Augmenting {len(plans)} plans...")
        augmented_plans = []

        for i, plan in enumerate(plans):
            logger.debug(f"Augmenting [{i+1}/{len(plans)}]: {plan.name}")

            prompt = self._user_template.render(
                plan_name=plan.name, payer_name=plan.payer_name or "Unknown Payer"
            )

            try:
                resp_str = self.llm_client.chat_completion(
                    messages=[{"role": "user", "content": prompt}],
                    response_schema=self.prompts.response_schema,
                )
                aug_data = AugmentedPlanData(**json.loads(resp_str))

                # Combine original plan info with augmented data for doc_text
                doc_text = f"{plan.name} {plan.payer_name or ''} {aug_data.description} {' '.join(aug_data.keywords)}"

                augmented_plans.append(
                    AugmentedPlan(
                        original=plan, augmented=aug_data, doc_text=doc_text.strip()
                    )
                )
            except Exception as e:
                logger.error(f"Failed to augment plan {plan.name} (ID: {plan.id}): {e}")
                # Use fallback for failed plans to ensure pipeline continues
                fallback_data = AugmentedPlanData(
                    description="Fallback: Augmentation failed.",
                    keywords=[],
                    category="OTHER",
                )
                augmented_plans.append(
                    AugmentedPlan(
                        original=plan,
                        augmented=fallback_data,
                        doc_text=f"{plan.name} {plan.payer_name or ''}".strip(),
                    )
                )

        logger.info(f"Successfully augmented {len(augmented_plans)} plans.")
        return {"augmented_plans": augmented_plans}
