import logging
import os
import requests
from azure.identity import DefaultAzureCredential
from typing import List, Dict


def get_ado_access_token() -> str:
    """
    Get ADO access token using Managed Identity.
    No PAT needed - Azure handles authentication automatically.
    """
    try:
        credential = DefaultAzureCredential()
        # ADO scope: 499b84ac-1321-427f-aa17-267ca6975798/.default
        token = credential.get_token("499b84ac-1321-427f-aa17-267ca6975798/.default")
        return token.token
    except Exception as e:
        logging.error(f"Failed to get ADO access token: {str(e)}")
        raise


def query_ado_builds(commit_hash: str) -> List[str]:
    """
    Query ADO API for builds triggered by a specific commit.
    
    Returns list of service names (e.g., ['service-api', 'service-worker'])
    Filters out services matching IGNORED_SERVICE_PREFIXES from config.
    
    Args:
        commit_hash: Git commit SHA
        
    Returns:
        List of service names that ADO queued for this commit
        
    Raises:
        Exception if ADO API call fails
    """
    # Get configuration
    ado_org = os.environ.get('ADO_ORGANIZATION')
    ado_project = os.environ.get('ADO_PROJECT')
    ignored_prefixes_str = os.environ.get('IGNORED_SERVICE_PREFIXES', '')
    
    if not ado_org or not ado_project:
        raise ValueError("Missing required environment variables: ADO_ORGANIZATION and/or ADO_PROJECT")
    
    # Parse ignored prefixes (empty string = no prefixes ignored)
    ignored_prefixes = [p.strip() for p in ignored_prefixes_str.split(',') if p.strip()] if ignored_prefixes_str else []
    
    logging.info(f"Querying ADO for builds: commit={commit_hash}, org={ado_org}, project={ado_project}")
    logging.info(f"Ignored prefixes: {ignored_prefixes}")
    
    # Get access token via Managed Identity
    try:
        access_token = get_ado_access_token()
    except Exception as e:
        logging.error(f"Cannot get ADO access token: {str(e)}")
        raise Exception(f"ADO authentication failed: {str(e)}")
    
    # Query ADO Builds API - get ALL batchedCI builds (recent history)
    # We filter by sourceVersion in Python, not in the API call
    url = f"https://dev.azure.com/{ado_org}/{ado_project}/_apis/build/builds"
    params = {
        "reasonFilter": "batchedCI",
        "api-version": "7.1",
        "$top": 200  # Get enough history to find our commit
    }
    headers = {
        "Authorization": f"Bearer {access_token}",
        "Content-Type": "application/json"
    }
    
    try:
        response = requests.get(url, params=params, headers=headers, timeout=30)
        response.raise_for_status()
        data = response.json()
    except requests.exceptions.RequestException as e:
        logging.error(f"ADO API request failed: {str(e)}")
        raise Exception(f"ADO API call failed: {str(e)}")
    
    all_builds = data.get('value', [])
    logging.info(f"ADO returned {len(all_builds)} total batchedCI builds")
    
    # CRITICAL: Filter to only builds where sourceVersion EXACTLY matches our commit
    matching_builds = [
        build for build in all_builds 
        if build.get('sourceVersion', '') == commit_hash
    ]
    
    logging.info(f"Filtered to {len(matching_builds)} builds with exact commit match")
    
    # Extract service names from matching builds
    all_services = []
    for build in matching_builds:
        definition = build.get('definition', {})
        service_name = definition.get('name', '')
        
        if service_name:
            all_services.append(service_name)
            build_id = build.get('id', 'unknown')
            logging.info(f"  - {service_name} (build ID: {build_id})")
    
    # Filter out ignored services
    tracked_services = []
    ignored_services = []
    
    for service in all_services:
        should_ignore = False
        for prefix in ignored_prefixes:
            if service.startswith(prefix):
                should_ignore = True
                ignored_services.append(service)
                break
        
        if not should_ignore:
            tracked_services.append(service)
    
    if ignored_services:
        logging.info(f"Ignored {len(ignored_services)} services: {ignored_services}")
    
    logging.info(f"Tracking {len(tracked_services)} services: {tracked_services}")
    
    return tracked_services


def main(input_data: Dict) -> Dict:
    """
    Activity function: Query ADO for expected services.
    
    Input:
        {
            "commit_hash": "abc123def456"
        }
    
    Output:
        {
            "expected_services": ["service-api", "service-worker", ...],
            "expected_count": 3,
            "commit_hash": "abc123def456"
        }
    """
    commit_hash = input_data.get('commit_hash')
    
    if not commit_hash:
        raise ValueError("Missing required field: commit_hash")
    
    logging.info(f"Activity: query-ado started for commit {commit_hash}")
    
    try:
        tracked_services = query_ado_builds(commit_hash)
        
        result = {
            "expected_services": tracked_services,
            "expected_count": len(tracked_services),
            "commit_hash": commit_hash
        }
        
        logging.info(f"Activity: query-ado completed - {len(tracked_services)} services expected")
        return result
        
    except Exception as e:
        logging.error(f"Activity: query-ado failed: {str(e)}")
        raise