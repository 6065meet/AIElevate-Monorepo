#!/usr/bin/env python3
"""
resource-ai/scripts/setup-service-dependencies.py
Parses a service's config.py to identify dependencies and set up port-forwards for them.

Usage:
  setup-service-dependencies.py <SERVICE_NAME> [NAMESPACE]
  Example: setup-service-dependencies.py service-ai-workflow ai
"""

import sys
import re
import subprocess
from pathlib import Path
from typing import Dict, List, Tuple

# Mapping of service variables to service names and ports
VAR_TO_SERVICE_PORT: Dict[str, Tuple[str, int]] = {
    "DATA_SERVICE_URL": ("service-ai-data", 8001),
    "CONNECTIONS_SERVICE_URL": ("service-ai-connection-manager", 8003),
    "CONNECTION_MANAGER_SERVICE_URL": ("service-ai-connection-manager", 8003),
    "CLAIM_SERVICE_URL": ("service-ai-claim", 8002),
    "DIFY_MANAGER_SERVICE_URL": ("service-ai-dify-manager", 8004),
    "WORKFLOW_SERVICE_URL": ("service-ai-workflow", 8009),
    "LLM_SERVICE_URL": ("service-ai-llm", 8006),
    "MCP_SERVER_URL": ("service-ai-mcp-server", 8007),
    "TOOLS_SERVICE_URL": ("service-ai-mcp-tools-manager", 8008),
    "EXECUTOR_SERVICE_URL": ("service-ai-executor", 8005),
}

EXCLUDE_VARS = {
    "REDIS_URL",
    "VLLM_API_URL",
    "POLICY_BOT_BASE_URL",
    "POLICY_BOT_GET_POLICY_TEXT_URL",
}


def get_config_path(service_name: str) -> Path:
    """Get the path to a service's config.py."""
    root = Path(__file__).parent.parent.parent  # Navigate to root
    return root / service_name / "app" / "core" / "config.py"


def extract_url_vars(service_name: str) -> List[Tuple[str, str]]:
    """
    Extract all _URL environment variables from a service's config.py.
    Returns list of (variable_name, service_dependency) tuples.
    """
    config_path = get_config_path(service_name)
    if not config_path.exists():
        print(f"⚠️  Config not found: {config_path}")
        return []

    dependencies = []
    with open(config_path) as f:
        content = f.read()

    # Find all _URL variable definitions (handles both "str" and "str | None" formats)
    pattern = r"(\w+_URL)\s*:\s*str\s*(?:\|\s*None)?\s*=\s*['\"]([^'\"]*)['\"]"
    for match in re.finditer(pattern, content):
        var_name, value = match.groups()

        # Skip if in exclude list or if no service mapping exists
        if var_name in EXCLUDE_VARS or var_name not in VAR_TO_SERVICE_PORT:
            continue

        service_dependency, port = VAR_TO_SERVICE_PORT[var_name]
        dependencies.append((var_name, service_dependency, port))

    return dependencies


def parse_arguments() -> Tuple[str, str]:
    """Parse command-line arguments."""
    if len(sys.argv) < 2:
        print("Usage: setup-service-dependencies.py <SERVICE_NAME> [NAMESPACE]")
        print("Example: setup-service-dependencies.py service-ai-workflow ai")
        sys.exit(1)

    service_name = sys.argv[1]
    namespace = sys.argv[2] if len(sys.argv) > 2 else "ai"

    if not service_name.startswith("service-ai-"):
        print("❌ Error: SERVICE_NAME must be in format 'service-ai-*'")
        sys.exit(1)

    return service_name, namespace


def start_port_forward(service_name: str, port: int, namespace: str) -> bool:
    """Start a port-forward for a service. Returns True if successful."""
    script_dir = Path(__file__).parent
    port_forward_script = script_dir / "port-forward.sh"

    try:
        # Call the port-forward script
        result = subprocess.run(
            ["bash", str(port_forward_script), service_name, str(port), namespace],
            capture_output=False,
            timeout=10,
        )
        return result.returncode == 0
    except subprocess.TimeoutExpired:
        print(f"⏱️  Port-forward for {service_name}:{port} timed out")
        return False
    except Exception as e:
        print(f"❌ Error starting port-forward for {service_name}: {e}")
        return False


def main():
    """Main entry point."""
    service_name, namespace = parse_arguments()

    print(f"\n🔍 Analyzing dependencies for {service_name}...")
    dependencies = extract_url_vars(service_name)

    if not dependencies:
        print(f"ℹ️  No service dependencies found for {service_name}")
        return

    print(f"📦 Found {len(dependencies)} service dependencies:")
    for var_name, dep_service, dep_port in dependencies:
        print(f"  - {var_name} → {dep_service}:{dep_port}")

    print(f"\n🔗 Starting port-forwards for {len(dependencies)} service(s)...\n")

    success_count = 0
    for var_name, dep_service, dep_port in dependencies:
        if start_port_forward(dep_service, dep_port, namespace):
            success_count += 1
        print()

    print(
        f"✅ Setup complete: {success_count}/{len(dependencies)} port-forwards established"
    )

    if success_count < len(dependencies):
        print(
            f"⚠️  {len(dependencies) - success_count} port-forward(s) failed. Check kubectl context and pod status."
        )


if __name__ == "__main__":
    main()
