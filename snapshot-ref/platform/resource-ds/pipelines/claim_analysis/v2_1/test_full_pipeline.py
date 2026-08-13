"""Full pipeline test with all 11 components using real claim data."""

import argparse
import json
import logging
import sys
from datetime import datetime
from pathlib import Path

from dotenv import load_dotenv

logging.basicConfig(
    level=logging.INFO,
    format='%(asctime)s - %(name)s - %(levelname)s - %(message)s',
    handlers=[logging.StreamHandler(sys.stdout)]
)

logger = logging.getLogger(__name__)
load_dotenv(override=True)

from run_full_pipeline import ClaimAnalysisOrchestrator


def main():
    from constants import CLAIM_ID_NUMBER
    
    parser = argparse.ArgumentParser(description="Test full claim analysis pipeline v2.1")
    parser.add_argument("--claim-id", default=CLAIM_ID_NUMBER, help="Claim ID to analyze")
    parser.add_argument("--policy-file", help="Path to policy text file (optional)")
    parser.add_argument("--max-iterations", type=int, default=3, help="Max consensus iterations")
    parser.add_argument("--output-dir", default="./output", help="Output directory")
    parser.add_argument("--skip-images", action="store_true", help="Skip clinical images (faster)")
    
    args = parser.parse_args()
    
    print(f"\n{'='*80}")
    print(f"  Claim Analysis Pipeline v2.1 - Full Test")
    print(f"{'='*80}\n")
    print(f"Claim ID: {args.claim_id}")
    print(f"Max Iterations: {args.max_iterations}")
    
    # Load policy if provided
    policy_text = None
    if args.policy_file:
        with open(args.policy_file) as f:
            policy_text = f.read()
        print(f"Policy Text: {len(policy_text)} chars")
    else:
        print("Policy Text: None (will skip verification)")
    
    # Initialize orchestrator
    print("\nInitializing orchestrator...")
    orchestrator = ClaimAnalysisOrchestrator(
        policy_text=policy_text,
        max_consensus_iterations=args.max_iterations,
        output_dir=args.output_dir,
    )
    
    # Mock clinical images if skipping
    if args.skip_images:
        print("⚠️  Skipping clinical images for faster testing\n")
        from components.clinical_images import ClinicalImages
        
        class MockImages(ClinicalImages):
            def run(self, working_memory):
                return {
                    "clinical_images_analysis": {
                        "enc_ids_analyzed": [],
                        "pdfs_processed": 0,
                        "images_extracted": 0,
                        "analysis": "Skipped for testing",
                        "documentation_quality": "LOW",
                        "supports_medical_necessity": False,
                        "key_findings": [],
                    },
                    "pdf_texts": {},
                    "error": None
                }
        
        orchestrator.clinical_images = MockImages()
    
    # Run pipeline
    print("Running full pipeline...\n")
    start = datetime.now()
    
    result = orchestrator.run(claim_id=args.claim_id, save_debug_bundle=True)
    
    duration = (datetime.now() - start).total_seconds()
    
    # Print results
    print(f"\n{'='*80}")
    print(f"  Results")
    print(f"{'='*80}\n")
    
    if result["status"] == "ERROR":
        print(f"❌ Error: {result.get('error')}")
        return 1
    
    print(f"✅ Success! ({duration:.1f}s)")
    
    # Denial analysis
    denial = result.get("denial_analysis", {})
    print(f"\n📋 Denial Analysis:")
    print(f"  Category: {denial.get('denial_category')}")
    print(f"  Denied Lines: {len(denial.get('denied_service_lines', []))}")
    
    # Recommendations
    recs = result.get("recommendations", [])
    print(f"\n💡 Recommendations: {len(recs)}")
    for i, rec in enumerate(recs[:3], 1):
        print(f"  {i}. Line {rec['referenceId']}: {rec['action_path']} (conf: {rec['confidence_score']:.2f})")
    
    # Consensus
    consensus = result.get("consensus_results", [])
    print(f"\n🤝 Consensus: {len(consensus)} lines")
    agreed = sum(1 for c in consensus if c["consensus_verdict"] == "AGREE")
    print(f"  AGREE: {agreed}, DISAGREE/CLARIFY: {len(consensus) - agreed}")
    
    # Metrics
    metrics = result.get("metrics", {})
    print(f"\n📊 Metrics:")
    print(f"  Iterations: {metrics.get('verification_iterations')}")
    print(f"  Re-recommendations: {metrics.get('re_recommendations_triggered')}")
    
    print(f"\n📁 Debug bundle: {args.output_dir}/debug_{args.claim_id}_*")
    print(f"\n✅ Test complete!\n")
    
    return 0


if __name__ == "__main__":
    sys.exit(main())