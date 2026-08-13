#!/usr/bin/env python3
"""Test script to run the chargemaster pipeline directly.

You may port-forward the services if needed and customize your .env with those
variables:

DATA_SERVICE_URL="http://localhost:8000"
LLM_SERVICE_URL="http://localhost:8005"
CSV_FILES_VOLUME_PATH="/path/to/csv/files/"

Then set the following variables in this script:
- csv_file
- contract_id
- payer_id
- payer_name
"""

import asyncio

from library_ai_logging.logging_config import setup_logging

from app.pipelines.chargemaster import ChargemasterPipelineFactory
from app.utils.file import sanitize_file_path

logger = setup_logging()

# Set your test parameters here
csv_file = ""
contract_id = ""
payer_id = ""
payer_name = ""


async def main():
    """Run the pipeline with the test CSV file."""
    logger.info(f"Starting pipeline with file: {csv_file}")
    logger.info("=" * 80)

    if (not contract_id) or (not payer_id) or (not payer_name):
        raise ValueError("Please set contract_id, payer_id, and payer_name variables.")

    # Sanitize the file path
    safe_file_path = sanitize_file_path(csv_file)
    logger.info(f"Sanitized file path: {safe_file_path}")

    pipeline = ChargemasterPipelineFactory(
        logger=logger, debug=True, delete_csv_file=False
    )

    try:
        await pipeline.run(
            safe_file_path,
            contract_id=contract_id,
            payer_id=payer_id,
            payer_name=payer_name,
            batch_size=50,
        )
        logger.info("=" * 80)
        logger.info("Pipeline completed successfully!")
    except Exception as e:
        logger.error("=" * 80)
        logger.error(f"Pipeline failed with error: {e}")
        import traceback

        traceback.print_exc()


if __name__ == "__main__":
    asyncio.run(main())
