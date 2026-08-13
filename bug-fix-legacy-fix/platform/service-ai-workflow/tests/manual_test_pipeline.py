"""Manual test script to invoke the ProcessSingleClaimPipeline.

This is NOT a formal test with assertions. It's a utility script to manually
walk through the pipeline with real parameters and inspect outputs.

Usage:
    python -m pytest tests/manual_test_pipeline.py -s

Or run directly:
    python tests/manual_test_pipeline.py

The script will:
1. Create a pipeline instance
2. Prepare test claim data (with mock or real data)
3. Run the pipeline with claim_id and organization_id
4. Print detailed outputs at each stage
5. Allow you to inspect the final result

To use real data, set CLAIM_ID and ORG_ID environment variables:
    export CLAIM_ID="your-claim-id"
    export ORG_ID="your-org-id"
    python -m pytest tests/manual_test_pipeline.py -s
"""

import asyncio
import json
import os
import sys
from datetime import datetime
from pathlib import Path

# Add the service root directory to Python path so imports work when running directly
# This allows both "pytest tests/manual_test_pipeline.py"
# and "python tests/manual_test_pipeline.py"
service_root = Path(__file__).parent.parent
print(f"Adding service root to sys.path: {service_root}")
sys.path.insert(0, str(service_root))


async def run_manual_pipeline_test():
    """Run the pipeline with test parameters and print outputs."""
    # Get parameters from environment or use defaults
    claim_id = os.getenv("CLAIM_ID", "2338835")
    org_id = os.getenv("ORG_ID", "kzdMDJoB_WuKfbRcmZTM")

    print("\n" + "=" * 80)
    print("MANUAL PIPELINE TEST")
    print("=" * 80)
    print(f"Started: {datetime.now().isoformat()}")
    print(f"Claim ID: {claim_id}")
    print(f"Organization ID: {org_id}")
    print("=" * 80 + "\n")

    try:
        # Import the pipeline
        from app.components.processors.process_single_claim.process_single_claim import (  # noqa: E501
            ProcessSingleClaimPipeline,
        )

        print("[1/3] Creating pipeline instance...")
        pipeline = ProcessSingleClaimPipeline()
        print("✓ Pipeline created successfully\n")

        # Prepare input parameters
        print("[2/3] Preparing input parameters...")
        pipeline_input = {
            "claim_id": claim_id,
            "organization_id": org_id,
        }
        print(f"Input: {json.dumps(pipeline_input, indent=2)}\n")

        # Run the pipeline
        print("[3/3] Running pipeline...")
        print("-" * 80)
        result = await pipeline.run_async(**pipeline_input)
        print("-" * 80 + "\n")

        # Display results
        print("✓ Pipeline execution completed successfully\n")
        print("=" * 80)
        print("RESULTS")
        print("=" * 80)

        if result:
            print(json.dumps(result, indent=2, default=str))
        else:
            print("(No result returned)")

        print("\n" + "=" * 80)
        print(f"Completed: {datetime.now().isoformat()}")
        print("=" * 80 + "\n")

        return result

    except Exception as e:
        print(f"\n✗ Pipeline execution failed: {e}")
        print("\nTraceback:")
        import traceback

        traceback.print_exc()
        sys.exit(1)


async def run_with_mock_data():
    """Alternative: Run pipeline with fully mocked data (no ES connection needed)."""
    print("\n" + "=" * 80)
    print("MANUAL PIPELINE TEST (WITH MOCKS)")
    print("=" * 80)
    print(f"Started: {datetime.now().isoformat()}")
    print("=" * 80 + "\n")

    try:
        from unittest.mock import AsyncMock

        from library_ai_data_client.data_service_client import DataServiceClient

        from app.components.processors.process_single_claim import (
            ProcessSingleClaimPipeline,
        )

        print("[1/4] Creating mock data service client...")
        mock_client = AsyncMock(spec=DataServiceClient)

        # Mock the search_docs response with minimal claim data
        mock_claim_document = {
            "id": "TEST-CLAIM-001",
            "claimIdNumber": "TEST-CLAIM-001",
            "organization_id": "TEST-ORG-001",
            "patient_name": "John Doe",
            "denied_amount": 1500.00,
            "service_lines": [
                {
                    "service_line_id": "SL-001",
                    "procedure_code": "99213",
                    "amount": 150.00,
                    "status": "denied",
                    "denial_reason": "Medical necessity",
                }
            ],
        }

        mock_client.search_docs = AsyncMock(
            return_value={"hits": {"hits": [{"_source": mock_claim_document}]}}
        )

        mock_client.index_document = AsyncMock(
            return_value={"result": "created", "id": "processed-001"}
        )

        print("✓ Mock client created\n")

        print("[2/4] Creating pipeline instance...")
        pipeline = ProcessSingleClaimPipeline()
        print("✓ Pipeline created\n")

        print("[3/4] Preparing input parameters...")
        pipeline_input = {
            "claim_id": "TEST-CLAIM-001",
            "organization_id": "TEST-ORG-001",
        }
        print(f"Input: {json.dumps(pipeline_input, indent=2)}\n")

        print("[4/4] Running pipeline with mocked data...")
        print("-" * 80)
        result = await pipeline.run(pipeline_input)
        print("-" * 80 + "\n")

        print("✓ Pipeline execution completed\n")
        print("=" * 80)
        print("RESULTS")
        print("=" * 80)

        if result:
            print(json.dumps(result, indent=2, default=str))
        else:
            print("(No result returned)")

        print("\n" + "=" * 80)
        print(f"Completed: {datetime.now().isoformat()}")
        print("=" * 80 + "\n")

        return result

    except Exception as e:
        print(f"\n✗ Pipeline execution with mocks failed: {e}")
        import traceback

        traceback.print_exc()
        sys.exit(1)


def main():
    """Entry point for direct script execution."""
    import sys

    if len(sys.argv) > 1 and sys.argv[1] == "mock":
        # Run with mock data
        asyncio.run(run_with_mock_data())
    else:
        # Run with real/env data
        asyncio.run(run_manual_pipeline_test())


if __name__ == "__main__":
    main()


# ============================================================================
# PYTEST INTEGRATION
# ============================================================================
# When run via pytest, the functions below can be called directly


def test_manual_pipeline_with_real_data():
    """Manual test for pytest execution with real data.

    Run with:
        pytest tests/manual_test_pipeline.py::test_manual_pipeline_with_real_data -s

    Or with environment variables:
        CLAIM_ID=my-claim ORG_ID=my-org pytest tests/manual_test_pipeline.py -s
    """
    asyncio.run(run_manual_pipeline_test())


def test_manual_pipeline_with_mocks():
    """Manual test for pytest execution with fully mocked data.

    Run with:
        pytest tests/manual_test_pipeline.py::test_manual_pipeline_with_mocks -s

    This version doesn't require Elasticsearch or external services.
    """
    asyncio.run(run_with_mock_data())
