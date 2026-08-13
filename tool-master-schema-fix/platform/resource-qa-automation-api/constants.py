# !/usr/bin/python3
"""
Global Constants
"""


class Configuration:
    SERVICE_AI_CLAIM_BASE_URL = "http://service-ai-claim.{namespace}.svc.cluster.local:8000"
    SERVICE_AI_CONNECTION_MANAGER_BASE_URL = "http://service-ai-connection-manager.{namespace}.svc.cluster.local:8000"
    SERVICE_AI_DATA_BASE_URL = "http://service-ai-data.{namespace}.svc.cluster.local:8000"
    SERVICE_AI_EXECUTOR_BASE_URL = "http://service-ai-executor.{namespace}.svc.cluster.local:8000"
    SERVICE_AI_GATEWAY_BASE_URL = "http://service-ai-gateway.{namespace}.svc.cluster.local:8000"
    SERVICE_AI_LLM_BASE_URL = "http://service-ai-llm.{namespace}.svc.cluster.local:8000"
    SERVICE_AI_MCP_SERVER_BASE_URL = "http://service-ai-mcp-server.{namespace}.svc.cluster.local:8000"
    SERVICE_AI_MCP_TOOLS_MANAGER_BASE_URL = "http://service-ai-mcp-tools-manager.{namespace}.svc.cluster.local:8000"
    SERVICE_AI_WORKFLOW_BASE_URL = "http://service-ai-workflow.{namespace}.svc.cluster.local:8000"


class APIRetry:
    MAX_RETRIES = 3
    RETRY_DELAY = 1
    MID_RETRY_DELAY = 5
    LONG_RETRY_DELAY = 10
    ONE_MINUTE_RETRY_DELAY = 60
    MAX_ES_RETRIES = 90
    THIRTY_SECONDS_DELAY = 30
