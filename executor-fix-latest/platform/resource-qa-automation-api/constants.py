# !/usr/bin/python3
"""
Global Constants
"""


class Configuration:
    REVENUE_RECOVERY_COMMON_URL = "https://app.{}-env.eng.ailevate.com"
    SERVICE_AI_CLAIM_BASE_URL = "http://service-ai-claim.ai.svc.cluster.local:8000"
    SERVICE_AI_CLAIMS_ANALYTICS_BASE_URL = "http://service-ai-claims-analytics.ai.svc.cluster.local:8000"
    SERVICE_AI_CONNECTION_MANAGER_BASE_URL = "http://service-ai-connection-manager.ai.svc.cluster.local:8000"
    SERVICE_AI_DATA_BASE_URL = "http://service-ai-data.ai.svc.cluster.local:8000"
    SERVICE_AI_DIFY_MANAGER_BASE_URL = "http://service-ai-dify-manager.ai.svc.cluster.local:8000"
    SERVICE_AI_EXECUTOR_BASE_URL = "http://service-ai-executor.ai.svc.cluster.local:8000"
    SERVICE_AI_GATEWAY_BASE_URL = "http://service-ai-gateway.ai.svc.cluster.local:8000"
    SERVICE_AI_LLM_BASE_URL = "http://service-ai-llm.ai.svc.cluster.local:8000"
    SERVICE_AI_MCP_SERVER_BASE_URL = "http://service-ai-mcp-server.ai.svc.cluster.local:8000"
    SERVICE_AI_MCP_TOOLS_MANAGER_BASE_URL = "http://service-ai-mcp-tools-manager.ai.svc.cluster.local:8000"


class APIRetry:
    MAX_RETRIES = 3
    RETRY_DELAY = 1
    LONG_RETRY_DELAY = 10
