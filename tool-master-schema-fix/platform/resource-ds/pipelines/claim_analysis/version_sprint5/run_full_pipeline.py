"""Full pipeline orchestrator.

Architecture:
1. Claim Retrieval → Denial Analysis
2. Coverage Evaluation (PolicyBot API · LLM policy select · LLM text verify)
   → policy_evaluation, policy_catalog, policy_text
3. Clinical Context Extraction (sequential: HOPI, Physical Exam, DAP, Orders, Images)
4. Service Line Recommendation (inline policy verification via tool calls:
   select_policy, search_policy_text, check_code_coverage)
5. Final output with debug bundle
"""

import json
from datetime import datetime
from pathlib import Path
from typing import Any, Dict

import logging

from components import (
    ClaimRetrieval,
    DenialAnalyzer,
    CoverageEvaluator,
    ClinicalHOPI,
    ClinicalPhysicalExam,
    ClinicalDAP,
    ClinicalOrders,
    ServiceLineRecommender,
    ClinicalImages,
    ICD10Analyzer,
)

logger = logging.getLogger(__name__)


class ClaimAnalysisOrchestrator:
    """Orchestrator for full claim analysis pipeline."""

    def __init__(
        self,
        output_dir: str = "./output",
    ):
        """Initialize orchestrator.

        Args:
            output_dir: Output directory for results and debug bundles
        """
        self.output_dir = Path(output_dir)
        self.output_dir.mkdir(parents=True, exist_ok=True)

        # Initialize components
        self.claim_retrieval = ClaimRetrieval()
        self.denial_analyzer = DenialAnalyzer()
        self.coverage_evaluator = CoverageEvaluator()
        self.clinical_hopi = ClinicalHOPI()
        self.clinical_physical_exam = ClinicalPhysicalExam()
        self.clinical_dap = ClinicalDAP()
        self.clinical_orders = ClinicalOrders()
        self.service_line_recommender = ServiceLineRecommender()
        self.clinical_images = ClinicalImages()
        self.icd10_analyzer = ICD10Analyzer()

    def run(
        self,
        claim_id: str,
        save_debug_bundle: bool = True,
        skip_images: bool = False,
    ) -> Dict[str, Any]:
        """Run full claim analysis pipeline.

        Args:
            claim_id: Claim identifier
            save_debug_bundle: Save debug bundle with all intermediate results
            skip_images: Skip clinical images component (faster for testing)

        Returns:
            Final analysis results
        """
        logger.info(f"Starting claim analysis for claim_id={claim_id}")

        # Phase 1: Claim Retrieval
        logger.info("Phase 1: Retrieving claim data")
        claim_result = self.claim_retrieval.run(claim_id_number=claim_id)

        if claim_result.get("error"):
            return {
                "claim_id": claim_id,
                "status": "ERROR",
                "error": claim_result["error"],
            }

        working_memory = claim_result["working_memory"]

        # Phase 2: Denial Analysis
        logger.info("Phase 2: Analyzing denials")
        denial_result = self.denial_analyzer.run(working_memory=working_memory)

        if denial_result.get("error"):
            return {
                "claim_id": claim_id,
                "status": "ERROR",
                "error": denial_result["error"],
            }

        denial_analysis = denial_result["denial_analysis"]

        # Phase 2.5: ICD-10 Analysis
        logger.info("Phase 2.5: Analyzing ICD-10 codes")

        # Extract ICD-10 codes and DOS from working memory
        service_date = working_memory.get("service_date", "")
        icd10_codes = []
        for sl in working_memory.get("service_lines", []):
            for dx in sl.get("submission", {}).get("diagnosisCodes", []):
                if dx.get("code"):
                    icd10_codes.append(dx["code"])

        # Deduplicate
        icd10_codes = list(set(icd10_codes))

        icd10_result = self.icd10_analyzer.run(
            date_of_service=service_date,
            submitted_icd10_codes=icd10_codes,
            claim_id=claim_id,
        )
        icd10_analysis = icd10_result.get("analysis_result")

        # Phase 3: Coverage Evaluation
        logger.info("Phase 3: Evaluating coverage")
        coverage_result = self.coverage_evaluator.run(
            working_memory=working_memory,
            denial_analysis=denial_analysis,
        )

        if coverage_result.get("error"):
            logger.warning(
                f"Coverage evaluation error (continuing): {coverage_result['error']}"
            )

        policy_evaluation = coverage_result.get("policy_evaluation", {})
        policy_catalog = coverage_result.get(
            "policy_catalog"
        )  # PolicyCatalog for SLR select_policy tool
        policy_text = coverage_result.get(
            "policy_text"
        )  # Full policy text for SLR BM25 tool

        # Phase 4: Clinical Context Extraction (4 agents)
        logger.info("Phase 4: Extracting clinical context")

        hopi_result = self.clinical_hopi.run(
            working_memory=working_memory,
            denial_analysis=denial_analysis,
        )
        hopi_analysis = hopi_result.get("hopi_analysis")

        phys_ex_result = self.clinical_physical_exam.run(
            working_memory=working_memory,
            denial_analysis=denial_analysis,
        )
        phys_ex_analysis = phys_ex_result.get("physical_exam_analysis")

        dap_result = self.clinical_dap.run(
            working_memory=working_memory,
            denial_analysis=denial_analysis,
        )
        dap_analysis = dap_result.get("dap_analysis")

        orders_result = self.clinical_orders.run(
            working_memory=working_memory,
            denial_analysis=denial_analysis,
        )
        orders_analysis = orders_result.get("orders_analysis")

        # Phase 5: Clinical Images (optional, skip with --skip-images for faster runs)
        images_analysis = None
        pdf_texts = {}
        if skip_images:
            logger.info("Phase 5: Skipping clinical images (--skip-images)")
        else:
            logger.info("Phase 5: Analyzing clinical images")
            images_result = self.clinical_images.run(working_memory=working_memory)
            images_analysis = images_result.get("clinical_images_analysis")
            pdf_texts = images_result.get("pdf_texts", {})

        # Phase 6: Service Line Recommendation (policy verification via tool calls)
        logger.info(
            "Phase 6: Service line recommendation with inline policy verification"
        )

        rec_result = self.service_line_recommender.run(
            working_memory=working_memory,
            denial_analysis=denial_analysis,
            coverage_analysis=policy_evaluation,
            policy_text=policy_text,
            policy_catalog=policy_catalog,
            hopi_analysis=hopi_analysis,
            physical_exam_analysis=phys_ex_analysis,
            dap_analysis=dap_analysis,
            orders_analysis=orders_analysis,
            icd10_analysis=icd10_analysis.model_dump() if icd10_analysis else None,
        )

        if rec_result.get("errors"):
            logger.error(f"ServiceLineRecommender error: {rec_result['errors']}")

        recommendations = rec_result.get("recommendations", [])

        # Phase 7: Final output assembly
        logger.info("Phase 7: Assembling final output")

        final_output = {
            "claim_id": claim_id,
            "timestamp": datetime.utcnow().isoformat(),
            "status": "SUCCESS",
            "denial_analysis": denial_analysis,
            "coverage_analysis": policy_evaluation,
            "icd10_analysis": icd10_analysis.model_dump() if icd10_analysis else None,
            "clinical_context": {
                "hopi": hopi_analysis,
                "physical_exam": phys_ex_analysis,
                "dap": dap_analysis,
                "orders": orders_analysis,
                "images": images_analysis,
            },
            "recommendations": recommendations,
        }

        # Save debug bundle if requested
        if save_debug_bundle:
            self._save_debug_bundle(
                claim_id=claim_id,
                working_memory=working_memory,
                final_output=final_output,
                pdf_texts=pdf_texts,
            )

        return final_output

    def _save_debug_bundle(
        self,
        claim_id: str,
        working_memory: Dict[str, Any],
        final_output: Dict[str, Any],
        pdf_texts: Dict[str, str],
    ) -> None:
        """Save debug bundle with all intermediate results.

        Args:
            claim_id: Claim identifier
            working_memory: Full claim data
            final_output: Final analysis results
            pdf_texts: Extracted PDF texts
        """
        timestamp = datetime.utcnow().strftime("%Y%m%d_%H%M%S")
        bundle_dir = self.output_dir / f"debug_{claim_id}_{timestamp}"
        bundle_dir.mkdir(parents=True, exist_ok=True)

        # Save working memory
        with open(bundle_dir / "working_memory.json", "w") as f:
            json.dump(working_memory, f, indent=2)

        # Save final output
        with open(bundle_dir / "final_output.json", "w") as f:
            json.dump(final_output, f, indent=2)

        # Save PDF texts
        if pdf_texts:
            pdf_dir = bundle_dir / "pdf_texts"
            pdf_dir.mkdir(exist_ok=True)

            for img_id, text in pdf_texts.items():
                with open(pdf_dir / f"{img_id}.txt", "w") as f:
                    f.write(text)

        logger.info(f"Debug bundle saved to {bundle_dir}")


def main():
    """Main entry point for full pipeline execution."""
    import argparse

    parser = argparse.ArgumentParser(description="Run full claim analysis pipeline")
    parser.add_argument("--claim-id", required=True, help="Claim ID to analyze")
    parser.add_argument("--output-dir", default="./output", help="Output directory")
    parser.add_argument(
        "--no-debug-bundle", action="store_true", help="Skip debug bundle"
    )
    parser.add_argument(
        "--skip-images", action="store_true", help="Skip clinical images (faster)"
    )

    args = parser.parse_args()

    # Initialize orchestrator
    orchestrator = ClaimAnalysisOrchestrator(
        output_dir=args.output_dir,
    )

    # Run pipeline
    result = orchestrator.run(
        claim_id=args.claim_id,
        save_debug_bundle=not args.no_debug_bundle,
        skip_images=args.skip_images,
    )

    # Print summary
    print(f"\n{'='*80}")
    print(f"Claim Analysis Complete: {args.claim_id}")
    print(f"{'='*80}")
    print(f"Status: {result['status']}")

    if result.get("recommendations"):
        print("\nRecommendations:")
        for rec in result["recommendations"]:
            score = rec.get("confidence_score")
            score_str = f"{score:.2f}" if isinstance(score, (int, float)) else "?"
            print(
                f"  - Line {rec['referenceId']}: {rec['action_path']} (confidence: {score_str})"
            )

    print(f"\nFull results saved to: {args.output_dir}")


if __name__ == "__main__":
    main()
