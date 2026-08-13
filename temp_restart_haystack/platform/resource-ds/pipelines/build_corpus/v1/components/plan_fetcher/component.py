import logging
from typing import List, Dict

from haystack import component
from build_corpus.v1.models import RawPlan
from build_corpus.v1.utils.policybot_client import PolicyBotInput

logger = logging.getLogger(__name__)


@component
class PlanFetcher:
    """
    Component for fetching raw plans from the PolicyBot source.
    """

    def __init__(self, limit: int = 5000):
        """
        Initialize the PlanFetcher.

        Args:
            limit: Maximum number of plans to fetch.
        """
        self.limit = limit

    @component.output_types(plans=List[RawPlan])
    def run(self) -> Dict[str, List[RawPlan]]:
        """
        Fetches plans from PolicyBot and converts them into RawPlan models.

        Returns:
            A dictionary containing a list of RawPlan instances.
        """
        logger.info(f"Fetching up to {self.limit} plans from PolicyBot...")

        pb_input = PolicyBotInput()
        raw_data = pb_input.fetch_plans(limit=self.limit)

        plans = []
        for item in raw_data:
            plans.append(
                RawPlan(
                    id=item.get("id", ""),
                    name=item.get("name", "Unknown"),
                    payer_name=item.get("payer_name"),
                    metadata=item,
                )
            )

        logger.info(f"Fetched {len(plans)} plans.")
        return {"plans": plans}
