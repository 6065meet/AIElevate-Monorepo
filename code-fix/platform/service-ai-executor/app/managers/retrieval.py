"""Retrieves due workflows using a Painless script query."""

from library_ai_data_client.data_service_client import (
    DataServiceClient,
)
from library_ai_logging.logging_config import setup_logging

from app.utils.retry import build_retry

logger = setup_logging("service-ai-executor")


class WorkflowRetriever:
    """Handles retrieval of due workflows from the Data API."""

    def __init__(self, data_service: DataServiceClient):
        """Initialize the WorkflowRetriever with a DataServiceClient instance."""
        self.data_service = data_service

    @build_retry(max_attempts=3)
    async def grab_due_workflows(self) -> list[dict]:
        """Retrieve workflows where the next run time has elapsed or never ran."""
        query = {
            "query": {
                "bool": {
                    "must": [
                        {"term": {"active": True}},
                        {
                            "script": {
                                "script": {
                                    "lang": "painless",
                                    "source": """
                // Default to 1h if interval is missing
                String intervalValue = doc.containsKey('interval.keyword') && !doc['interval.keyword'].empty
                  ? doc['interval.keyword'].value
                  : '1h';

                // If last_run_time is missing, consider it due
                if (!doc.containsKey('last_run_time') || doc['last_run_time'].empty || doc['last_run_time'].value == null) {
                  return true;
                }

                // Parse interval value
                String timeUnit = intervalValue.substring(intervalValue.length() - 1);
                int timeAmount = Integer.parseInt(intervalValue.substring(0, intervalValue.length() - 1));
                long intervalMillis = 0;

                if (timeUnit == 's') {
                  intervalMillis = timeAmount * 1000;
                } else if (timeUnit == 'm') {
                  intervalMillis = timeAmount * 60 * 1000;
                } else if (timeUnit == 'h') {
                  intervalMillis = timeAmount * 60 * 60 * 1000;
                } else if (timeUnit == 'd') {
                  intervalMillis = timeAmount * 24 * 60 * 60 * 1000;
                }
                
                long skewMillis = 60000L;
                // Optional: cap skew interval so we don't fire absurdly early
                if (skewMillis > intervalMillis / 4L) {
                  skewMillis = intervalMillis / 4L;
                }

                long lastRunMillis = doc['last_run_time'].value.toInstant().toEpochMilli();
                long nextRunMillis = lastRunMillis + intervalMillis - skewMillis;

                return nextRunMillis <= new Date().getTime();
              """,  # noqa: E501
                                }
                            }
                        },
                    ]
                }
            }
        }

        logger.debug("Querying DataService for due workflows.")
        response = await self.data_service.search_docs("workflows", query)
        workflows = response.get("hits", {}).get("hits", [])
        logger.info(f"Retrieved {len(workflows)} due workflows.")
        return workflows
