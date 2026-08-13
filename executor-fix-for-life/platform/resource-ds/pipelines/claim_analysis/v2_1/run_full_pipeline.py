"""Full pipeline orchestrator with iterative consensus loop.

This orchestrator wires all 11 components together and implements the iterative
consensus loop for policy-driven recommendation refinement.

Architecture:
1. Claim Retrieval → Denial Analysis → Coverage Evaluation
2. Clinical Context Extraction (4 agents in parallel)
3. Service Line Recommendation
4. Policy Verification (BM25 + LLM)
5. Consensus Mediation
6. If DISAGREE → Loop back to step 3 with feedback (max 3 iterations)
7. Final output with debug bundle
"""

import json
import os
from datetime import datetime
from pathlib import Path
from typing import Any, Dict, List, Optional

from haystack import Pipeline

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
    PolicyVerificator,
    ConsensusMediator,
    ClinicalImages,
)


logger = logging.getLogger(__name__)


class ClaimAnalysisOrchestrator:
    """Orchestrator for full claim analysis pipeline with iterative consensus."""
    
    def __init__(
        self,
        policy_text: Optional[str] = None,
        max_consensus_iterations: int = 3,
        output_dir: str = "./output",
    ):
        """Initialize orchestrator.
        
        Args:
            policy_text: Insurance policy text for verification
            max_consensus_iterations: Maximum consensus loop iterations
            output_dir: Output directory for results and debug bundles
        """
        self.policy_text = policy_text
        self.max_consensus_iterations = max_consensus_iterations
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
        self.policy_verificator = PolicyVerificator(policy_text=policy_text)
        self.consensus_mediator = ConsensusMediator()
        self.clinical_images = ClinicalImages()
        
        # Metrics tracking
        self.metrics = {
            "verification_iterations": 0,
            "re_recommendations_triggered": 0,
            "consensus_history": [],
        }
    
    def run(
        self,
        claim_id: str,
        save_debug_bundle: bool = True,
    ) -> Dict[str, Any]:
        """Run full claim analysis pipeline.
        
        Args:
            claim_id: Claim identifier
            save_debug_bundle: Save debug bundle with all intermediate results
            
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
        
        # Phase 3: Coverage Evaluation
        logger.info("Phase 3: Evaluating coverage")
        coverage_result = self.coverage_evaluator.run(
            working_memory=working_memory,
            denial_analysis=denial_analysis,
        )
        
        coverage_analysis = coverage_result.get("analysis", {})
        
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
        
        # Phase 5: Clinical Images (optional, may be slow)
        logger.info("Phase 5: Analyzing clinical images (optional)")
        images_result = self.clinical_images.run(working_memory=working_memory)
        images_analysis = images_result.get("clinical_images_analysis")
        pdf_texts = images_result.get("pdf_texts", {})
        
        # Phase 6: Service Line Recommendation (with iterative consensus loop)
        logger.info("Phase 6: Service line recommendation with consensus loop")
        
        recommendations = None
        consensus_results = None
        iteration = 0
        previous_feedback = None
        
        while iteration < self.max_consensus_iterations:
            iteration += 1
            self.metrics["verification_iterations"] = iteration
            
            logger.info(f"Consensus iteration {iteration}/{self.max_consensus_iterations}")
            
            # Step 6a: Generate recommendations
            rec_result = self.service_line_recommender.run(
                working_memory=working_memory,
                denial_analysis=denial_analysis,
                coverage_analysis=coverage_analysis,
                hopi_analysis=hopi_analysis,
                physical_exam_analysis=phys_ex_analysis,
                dap_analysis=dap_analysis,
                orders_analysis=orders_analysis,
                policy_summary=None,  # TODO: Add policy summary if available
            )
            
            recommendations = rec_result.get("recommendations", [])
            
            if not recommendations:
                logger.warning("No recommendations generated, stopping consensus loop")
                break
            
            # Step 6b: Verify recommendations against policy
            logger.info(f"Verifying {len(recommendations)} recommendations")
            
            # Build combined clinical context for verificator
            clinical_context = self._build_clinical_context_string(
                hopi_analysis, phys_ex_analysis, dap_analysis, orders_analysis
            )
            
            verif_result = self.policy_verificator.run(
                recommendations=recommendations,
                policy_text=self.policy_text,
                clinical_context=clinical_context,
            )
            
            verifications = verif_result.get("verifications", [])
            
            # Step 6c: Mediate consensus
            logger.info(f"Mediating consensus for {len(verifications)} verifications")
            
            consensus_result = self.consensus_mediator.run(
                recommendations=recommendations,
                verifications=verifications,
            )
            
            consensus_results = consensus_result.get("consensus_results", [])
            re_recommendation_needed = consensus_result.get("re_recommendation_needed", False)
            
            # Track consensus history
            self.metrics["consensus_history"].append({
                "iteration": iteration,
                "re_recommendation_needed": re_recommendation_needed,
                "consensus_verdicts": [c.get("consensus_verdict") for c in consensus_results],
            })
            
            # Check if we need another iteration
            if not re_recommendation_needed:
                logger.info(f"Consensus reached on iteration {iteration}, stopping loop")
                break
            
            # Extract actionable feedback for next iteration
            self.metrics["re_recommendations_triggered"] += 1
            previous_feedback = [
                c.get("actionable_feedback", [])
                for c in consensus_results
                if c.get("re_recommendation_needed")
            ]
            
            logger.info(f"Consensus not reached, triggering re-recommendation (iteration {iteration})")
            
            # TODO: Incorporate previous_feedback into next recommendation
            # This would require modifying ServiceLineRecommender to accept feedback
        
        # Phase 7: Final output assembly
        logger.info("Phase 7: Assembling final output")
        
        final_output = {
            "claim_id": claim_id,
            "timestamp": datetime.utcnow().isoformat(),
            "status": "SUCCESS",
            "denial_analysis": denial_analysis,
            "coverage_analysis": coverage_analysis,
            "clinical_context": {
                "hopi": hopi_analysis,
                "physical_exam": phys_ex_analysis,
                "dap": dap_analysis,
                "orders": orders_analysis,
                "images": images_analysis,
            },
            "recommendations": recommendations,
            "consensus_results": consensus_results,
            "metrics": self.metrics,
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
    
    def _build_clinical_context_string(
        self,
        hopi_analysis: Optional[Dict[str, Any]],
        phys_ex_analysis: Optional[Dict[str, Any]],
        dap_analysis: Optional[Dict[str, Any]],
        orders_analysis: Optional[Dict[str, Any]],
    ) -> str:
        """Build combined clinical context string for verification.
        
        Args:
            hopi_analysis: HOPI analysis result
            phys_ex_analysis: Physical exam analysis result
            dap_analysis: DAP analysis result
            orders_analysis: Orders analysis result
            
        Returns:
            Combined clinical context string
        """
        sections = []
        
        if dap_analysis and dap_analysis.get("analysis"):
            sections.append(f"## DIAGNOSIS / ASSESSMENT / PLAN\n{dap_analysis['analysis']}")
        
        if phys_ex_analysis and phys_ex_analysis.get("analysis"):
            sections.append(f"## PHYSICAL EXAM\n{phys_ex_analysis['analysis']}")
        
        if hopi_analysis and hopi_analysis.get("analysis"):
            sections.append(f"## HISTORY OF PRESENT ILLNESS\n{hopi_analysis['analysis']}")
        
        if orders_analysis and orders_analysis.get("analysis"):
            sections.append(f"## CLINICAL ORDERS\n{orders_analysis['analysis']}")
        
        return "\n\n".join(sections) if sections else "No clinical context available."
    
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
    parser.add_argument("--policy-file", help="Path to policy text file")
    parser.add_argument("--max-iterations", type=int, default=3, help="Max consensus iterations")
    parser.add_argument("--output-dir", default="./output", help="Output directory")
    parser.add_argument("--no-debug-bundle", action="store_true", help="Skip debug bundle")
    
    args = parser.parse_args()
    
    # Load policy text if provided
    policy_text = None
    if args.policy_file:
        with open(args.policy_file, "r") as f:
            policy_text = f.read()
    
    # Initialize orchestrator
    orchestrator = ClaimAnalysisOrchestrator(
        policy_text=policy_text,
        max_consensus_iterations=args.max_iterations,
        output_dir=args.output_dir,
    )
    
    # Run pipeline
    result = orchestrator.run(
        claim_id=args.claim_id,
        save_debug_bundle=not args.no_debug_bundle,
    )
    
    # Print summary
    print(f"\n{'='*80}")
    print(f"Claim Analysis Complete: {args.claim_id}")
    print(f"{'='*80}")
    print(f"Status: {result['status']}")
    print(f"Verification Iterations: {result['metrics']['verification_iterations']}")
    print(f"Re-recommendations: {result['metrics']['re_recommendations_triggered']}")
    
    if result.get("consensus_results"):
        print(f"\nConsensus Results:")
        for consensus in result["consensus_results"]:
            print(f"  - Line {consensus['referenceId']}: {consensus['consensus_verdict']}")
    
    print(f"\nFull results saved to: {args.output_dir}")


if __name__ == "__main__":
    main()
