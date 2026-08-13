# app/components/processors/denial_processing.py
"""Components for claim denial processing pipeline."""

import asyncio
import json
import logging
from datetime import datetime, timedelta
from typing import Any, List, Dict, Optional
from concurrent.futures import Semaphore

from haystack import component
from library_ai_data_client.data_service_client import DataServiceClient
from library_ai_logging.logging_config import setup_logging

logger = setup_logging()


@component
class DeniedClaimsRetrieverNode:
    """Retrieve denied claims from database using MCP."""
    
    def __init__(self, mcp_server_url: str):
        self.mcp_server_url = mcp_server_url
    
    @component.output_types(claims=list[dict])
    async def run_async(
        self, 
        connection_id: str,
        org_id: str,
        run_by_timestamp: Optional[str] = None,
        **kwargs
    ) -> dict[str, Any]:
        """Retrieve denied claims from database."""
        from fastmcp import Client
        
        logger.info(f"Retrieving denied claims for org_id={org_id}")
        
        # If no timestamp provided, default to 1 year ago
        if not run_by_timestamp:
            one_year_ago = datetime.now() - timedelta(days=365)
            run_by_timestamp = one_year_ago.strftime("%Y-%m-%d %H:%M:%S.%f")[:-3]
        
        # Build the complex SQL query from the original workflow
        sql_query = f"""
        WITH DeniedServiceLines AS (
            SELECT
                td.charge_id,
                td.trans_id,
                td.create_timestamp
            FROM trans_detail td
            WHERE td.paid_amt = 0
                AND td.allowed_amt = 0
                AND td.create_timestamp > '{run_by_timestamp}'
        ),
        UnresolvedDeniedLines AS (
            SELECT dsl.*
            FROM DeniedServiceLines dsl
            WHERE NOT EXISTS (
                SELECT 1
                FROM trans_detail td2
                WHERE td2.charge_id = dsl.charge_id
                  AND td2.rebill_ind = 'Y'
            )
        ),
        LatestDeniedPerCharge AS (
            SELECT *,
                   ROW_NUMBER() OVER (PARTITION BY charge_id ORDER BY create_timestamp DESC) AS rn
            FROM UnresolvedDeniedLines
        ),
        LatestUnresolvedDeniedLines AS (
            SELECT charge_id, trans_id, create_timestamp
            FROM LatestDeniedPerCharge
            WHERE rn = 1
        ),
        DeniedWithClaimTransID AS (
            SELECT
                lud.charge_id,
                lud.trans_id,
                ctd.claim_trans_id,
                lud.create_timestamp AS denial_timestamp
            FROM LatestUnresolvedDeniedLines lud
            JOIN claim_trans_detail ctd ON ctd.trans_id = lud.trans_id
        ),
        FinalResult AS (
            SELECT
                dwc.claim_trans_id,
                cc.claim_id,
                cc.create_timestamp AS claim_create_timestamp,
                dwc.denial_timestamp,
                dwc.trans_id
            FROM DeniedWithClaimTransID dwc
            CROSS APPLY (
                SELECT TOP 1 claim_id, create_timestamp
                FROM claim_charges
                WHERE charge_id = dwc.charge_id
                  AND create_timestamp < dwc.denial_timestamp
                ORDER BY create_timestamp DESC
            ) cc
        ),
        DedupedFinal AS (
            SELECT *,
                   ROW_NUMBER() OVER (PARTITION BY claim_id ORDER BY denial_timestamp DESC) AS rn
            FROM FinalResult
        )
        SELECT claim_id, claim_create_timestamp, denial_timestamp, trans_id
        FROM DedupedFinal
        WHERE rn = 1;
        """
        
        try:
            async with Client(f"{self.mcp_server_url}/mcp") as client:
                result = await client.call_tool(
                    name="query_database",
                    arguments={
                        "connection_id": connection_id,
                        "query": sql_query,
                    }
                )
            
            claims = self._parse_mcp_response(result)
            
            # Add org_id to each claim
            for claim in claims:
                claim["org_id"] = org_id
                claim["status"] = "pending_processing"
                
                # Convert timestamps to ISO format
                for ts_field in ["claim_create_timestamp", "denial_timestamp"]:
                    if ts_field in claim and claim[ts_field]:
                        try:
                            dt = datetime.strptime(
                                str(claim[ts_field]), 
                                "%Y-%m-%d %H:%M:%S"
                            )
                            claim[ts_field] = dt.strftime("%Y-%m-%dT%H:%M:%SZ")
                        except (ValueError, TypeError):
                            # If format is different, keep as is
                            pass
            
            logger.info(f"Retrieved {len(claims)} denied claims for org_id={org_id}")
            return {"claims": claims}
            
        except Exception as e:
            logger.error(f"Failed to retrieve denied claims: {e}")
            raise RuntimeError(f"Denied claims retrieval failed: {e}") from e
    
    def _parse_mcp_response(self, result) -> List[Dict]:
        """Parse MCP response into list of dicts."""
        if not result.content:
            return []
        
        # Extract content - MCP returns TextContent objects
        content = result.content[0] if isinstance(result.content, list) else result.content
        
        if hasattr(content, "text"):
            try:
                return json.loads(content.text)
            except json.JSONDecodeError:
                logger.error(f"Failed to parse MCP response as JSON: {content.text}")
                return []
        
        return []


@component
class ExistingClaimsFilterNode:
    """Filter out claims that already exist in Elasticsearch."""
    
    def __init__(self, data_client: DataServiceClient = None):
        self.data_client = data_client or DataServiceClient()
        self.index = "claim_processing"
    
    @component.output_types(filtered_claims=list[dict])
    async def run_async(
        self,
        claims: list[dict],
        org_id: str
    ) -> dict[str, Any]:
        """Filter out claims that already exist for this org."""
        if not claims:
            return {"filtered_claims": []}
        
        logger.info(f"Checking {len(claims)} claims against existing index")
        
        # Get all existing claim_ids for this org from Elasticsearch
        try:
            query = {
                "_source": ["claim_id"],
                "query": {
                    "bool": {
                        "must": [
                            {"term": {"org_id.keyword": org_id}}
                        ]
                    }
                },
                "size": 10000
            }
            
            result = await self.data_client.search_docs(
                index=self.index,
                query_body=query
            )
            
            existing_ids = {
                hit["_source"]["claim_id"]
                for hit in result.get("hits", {}).get("hits", [])
                if hit.get("_source", {}).get("claim_id")
            }
            
            # Filter claims
            filtered_claims = [
                claim for claim in claims
                if claim.get("claim_id") not in existing_ids
            ]
            
            logger.info(f"Filtered to {len(filtered_claims)} new claims "
                       f"(removed {len(claims) - len(filtered_claims)} duplicates)")
            
            return {"filtered_claims": filtered_claims}
            
        except Exception as e:
            logger.error(f"Failed to check existing claims: {e}")
            # If we can't check, assume all are new
            return {"filtered_claims": claims}


@component
class ClaimsToElasticsearchNode:
    """Store claims in Elasticsearch with 'pending_processing' status."""
    
    def __init__(self, data_client: DataServiceClient = None):
        self.data_client = data_client or DataServiceClient()
        self.index = "claim_processing"
    
    @component.output_types(stored_claims=list[dict], es_result=dict)
    async def run_async(
        self,
        claims: list[dict]
    ) -> dict[str, Any]:
        """Store claims in Elasticsearch."""
        if not claims:
            logger.info("No claims to store in Elasticsearch")
            return {"stored_claims": [], "es_result": {}}
        
        logger.info(f"Storing {len(claims)} claims in Elasticsearch")
        
        try:
            # Prepare bulk operations
            operations = []
            stored_claims = []
            
            for claim in claims:
                # Ensure status is set
                claim_copy = claim.copy()
                claim_copy["status"] = "pending_processing"
                claim_copy["created_at"] = datetime.now().isoformat()
                
                operations.append({"index": {}})
                operations.append(claim_copy)
                stored_claims.append(claim_copy)
            
            # Perform bulk operation
            result = await self.data_client.bulk_docs(
                index=self.index,
                operations=operations
            )
            
            # Extract successfully indexed documents
            if result.get("items"):
                for i, item in enumerate(result["items"]):
                    if i < len(stored_claims):
                        stored_claims[i]["_id"] = item.get("index", {}).get("_id")
            
            success_count = len([
                item for item in result.get("items", [])
                if item.get("index", {}).get("status") in [200, 201]
            ])
            
            logger.info(f"Successfully stored {success_count}/{len(claims)} claims in Elasticsearch")
            
            return {
                "stored_claims": stored_claims,
                "es_result": result
            }
            
        except Exception as e:
            logger.error(f"Failed to store claims in Elasticsearch: {e}")
            raise RuntimeError(f"Elasticsearch storage failed: {e}") from e


@component
class ClaimProcessorNode:
    """Process a single claim with parallel sub-pipelines (master_schema and single_claim_by_line)."""
    
    def __init__(self, max_concurrent: int = 10):
        self.max_concurrent = max_concurrent
        self.semaphore = Semaphore(max_concurrent)
    
    @component.output_types(processing_result=dict)
    async def run_async(
        self,
        claim_data: dict,
        connection_id: str,
        org_id: str,
        is_notes: str = "false"
    ) -> dict[str, Any]:
        """Process a single claim with controlled concurrency."""
        claim_id = claim_data.get("claim_id")
        trans_id = claim_data.get("trans_id")
        
        logger.info(f"Starting processing for claim: {claim_id}")
        
        # Use semaphore to limit concurrent processing
        async with self.semaphore:
            try:
                results = {
                    "claim_id": claim_id,
                    "trans_id": trans_id,
                    "org_id": org_id,
                    "start_time": datetime.now().isoformat()
                }
                
                # Process through master_schema pipeline (placeholder)
                master_schema_result = await self._process_master_schema(
                    claim_id=claim_id,
                    trans_id=trans_id,
                    connection_id=connection_id,
                    org_id=org_id
                )
                results["master_schema"] = master_schema_result
                
                # Process through single_claim_by_line pipeline (placeholder)
                single_claim_result = await self._process_single_claim_by_line(
                    claim_id=claim_id,
                    org_id=org_id,
                    connection_id=connection_id,
                    is_notes=is_notes,
                    claim_data=claim_data
                )
                results["single_claim_by_line"] = single_claim_result
                
                results["end_time"] = datetime.now().isoformat()
                results["status"] = "completed"
                
                logger.info(f"Completed processing for claim: {claim_id}")
                
                return {"processing_result": results}
                
            except Exception as e:
                logger.error(f"Failed to process claim {claim_id}: {e}")
                return {
                    "processing_result": {
                        "claim_id": claim_id,
                        "status": "failed",
                        "error": str(e),
                        "timestamp": datetime.now().isoformat()
                    }
                }
    
    async def _process_master_schema(self, **kwargs) -> dict:
        """Placeholder for master schema processing.
        
        TODO: Replace with actual MasterSchemaPipeline integration when available.
        """
        claim_id = kwargs.get("claim_id")
        trans_id = kwargs.get("trans_id")
        
        if not claim_id or not trans_id:
            return {
                "status": "skipped",
                "message": "Missing claim_id or trans_id for master schema processing",
                "timestamp": datetime.now().isoformat()
            }
        
        try:
            # Simulate processing time
            await asyncio.sleep(0.5)
            
            return {
                "status": "placeholder",
                "message": "Master schema processing placeholder - integration pending",
                "claim_id": claim_id,
                "trans_id": trans_id,
                "timestamp": datetime.now().isoformat()
            }
            
        except Exception as e:
            logger.error(f"Master schema processing failed for claim {claim_id}: {e}")
            return {
                "status": "failed",
                "error": str(e),
                "claim_id": claim_id,
                "timestamp": datetime.now().isoformat()
            }
    
    async def _process_single_claim_by_line(self, **kwargs) -> dict:
        """Placeholder for single claim by line processing.
        
        TODO: Replace with actual ProcessSingleClaimByLinePipeline integration when available.
        """
        claim_id = kwargs.get("claim_id")
        
        if not claim_id:
            return {
                "status": "skipped",
                "message": "Missing claim_id for single claim processing",
                "timestamp": datetime.now().isoformat()
            }
        
        try:
            # Simulate processing time
            await asyncio.sleep(0.5)
            
            return {
                "status": "placeholder",
                "message": "Single claim by line processing placeholder - integration pending",
                "claim_id": claim_id,
                "timestamp": datetime.now().isoformat()
            }
            
        except Exception as e:
            logger.error(f"Single claim processing failed for claim {claim_id}: {e}")
            return {
                "status": "failed",
                "error": str(e),
                "claim_id": claim_id,
                "timestamp": datetime.now().isoformat()
            }


@component
class ParallelClaimsProcessorNode:
    """Process multiple claims in parallel with controlled concurrency."""
    
    def __init__(self, claim_processor: ClaimProcessorNode = None):
        self.claim_processor = claim_processor or ClaimProcessorNode()
    
    @component.output_types(processing_results=list[dict])
    async def run_async(
        self,
        claims: list[dict],
        connection_id: str,
        org_id: str,
        is_notes: str = "false"
    ) -> dict[str, Any]:
        """Process multiple claims in parallel."""
        if not claims:
            logger.info("No claims to process")
            return {"processing_results": []}
        
        logger.info(f"Starting parallel processing for {len(claims)} claims")
        start_time = datetime.now()
        
        # Create processing tasks for all claims
        processing_tasks = [
            self.claim_processor.run_async(
                claim_data=claim,
                connection_id=connection_id,
                org_id=org_id,
                is_notes=is_notes
            )
            for claim in claims
        ]
        
        # Execute all tasks in parallel
        results = await asyncio.gather(*processing_tasks, return_exceptions=True)
        
        # Process results
        processing_results = []
        successful = 0
        failed = 0
        
        for i, result in enumerate(results):
            claim_id = claims[i].get("claim_id", f"unknown_{i}")
            
            if isinstance(result, Exception):
                logger.error(f"Claim {claim_id} processing failed with exception: {result}")
                processing_results.append({
                    "claim_id": claim_id,
                    "status": "failed",
                    "error": str(result),
                    "timestamp": datetime.now().isoformat()
                })
                failed += 1
            else:
                processing_results.append(result.get("processing_result", {}))
                if result.get("processing_result", {}).get("status") == "completed":
                    successful += 1
                else:
                    failed += 1
        
        elapsed = (datetime.now() - start_time).total_seconds()
        logger.info(f"Parallel processing completed: {successful} successful, "
                   f"{failed} failed in {elapsed:.2f} seconds")
        
        return {"processing_results": processing_results}


@component
class UpdateClaimsStatusNode:
    """Update claim statuses in Elasticsearch after processing."""
    
    def __init__(self, data_client: DataServiceClient = None):
        self.data_client = data_client or DataServiceClient()
        self.index = "claim_processing"
    
    @component.output_types(update_results=dict)
    async def run_async(
        self,
        claims: list[dict],
        processing_results: list[dict]
    ) -> dict[str, Any]:
        """Update Elasticsearch with processing results."""
        if not claims:
            return {"update_results": {"updated": 0, "failed": 0}}
        
        logger.info(f"Updating status for {len(claims)} claims in Elasticsearch")
        
        # Create mapping from claim_id to processing result
        results_by_claim_id = {
            result.get("claim_id"): result
            for result in processing_results
            if result.get("claim_id")
        }
        
        update_operations = []
        update_results = {
            "updated": 0,
            "failed": 0,
            "details": []
        }
        
        for claim in claims:
            claim_id = claim.get("claim_id")
            es_id = claim.get("_id")
            
            if not es_id:
                logger.warning(f"Claim {claim_id} has no Elasticsearch ID, skipping update")
                update_results["failed"] += 1
                continue
            
            result = results_by_claim_id.get(claim_id, {})
            
            # Determine final status
            if result.get("status") == "completed":
                final_status = "completed"
            elif result.get("status") == "failed" or "error" in result:
                final_status = "failed"
            else:
                final_status = "unknown"
            
            # Prepare update operation
            update_doc = {
                "doc": {
                    "status": final_status,
                    "processed_at": datetime.now().isoformat(),
                    "processing_result": result
                }
            }
            
            update_operations.append({"update": {"_id": es_id}})
            update_operations.append(update_doc)
            
            update_results["details"].append({
                "claim_id": claim_id,
                "es_id": es_id,
                "status": final_status
            })
        
        # Perform bulk update
        try:
            if update_operations:
                bulk_result = await self.data_client.bulk_docs(
                    index=self.index,
                    operations=update_operations
                )
                
                # Count successes and failures
                for i, item in enumerate(bulk_result.get("items", [])):
                    update_status = item.get("update", {}).get("status")
                    if update_status in [200, 201]:
                        update_results["updated"] += 1
                    else:
                        update_results["failed"] += 1
                
                logger.info(f"Updated {update_results['updated']} claims, "
                           f"failed to update {update_results['failed']}")
            
            return {"update_results": update_results}
            
        except Exception as e:
            logger.error(f"Failed to update claim statuses: {e}")
            return {"update_results": {
                "updated": 0,
                "failed": len(claims),
                "error": str(e)
            }}