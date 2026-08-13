#!/usr/bin/env bash

# Script to enable Node.js debugger in a Kubernetes pod and set up port forwarding
# Usage: ./enable-pod-debugger.sh <service-or-pod-name> [namespace] [local-port] [remote-port]

set -e

# Default values
DEFAULT_NAMESPACE="front"
DEFAULT_LOCAL_PORT="9229"
DEFAULT_REMOTE_PORT="9229"

# Parse arguments
SERVICE_OR_POD_NAME="${1}"
NAMESPACE="${2:-$DEFAULT_NAMESPACE}"
LOCAL_PORT="${3:-$DEFAULT_LOCAL_PORT}"
REMOTE_PORT="${4:-$DEFAULT_REMOTE_PORT}"

# Validate required arguments
if [ -z "$SERVICE_OR_POD_NAME" ]; then
    echo "Error: Service or pod name is required"
    echo ""
    echo "Usage: $0 <service-or-pod-name> [namespace] [local-port] [remote-port]"
    echo ""
    echo "Arguments:"
    echo "  service-or-pod-name  Name of the service or pod (required)"
    echo "  namespace            Kubernetes namespace (default: front)"
    echo "  local-port           Local port for port-forward (default: 9229)"
    echo "  remote-port          Remote debug port (default: 9229)"
    echo ""
    echo "Examples:"
    echo "  $0 service-ux-api-webapp"
    echo "  $0 service-ux-api-webapp front 9229"
    echo "  $0 service-ux-api-webapp-645575d7cf-cq26f front 9229 9229"
    exit 1
fi

# Check if kubectl is available
if ! command -v kubectl &> /dev/null; then
    echo "Error: kubectl is not installed or not in PATH"
    exit 1
fi

# Try to find pod from service name or use direct pod name
echo "Looking for pod '$SERVICE_OR_POD_NAME' in namespace '$NAMESPACE'..."

# First, check if it's a direct pod name
if kubectl get pod "$SERVICE_OR_POD_NAME" -n "$NAMESPACE" &> /dev/null; then
    POD_NAME="$SERVICE_OR_POD_NAME"
    echo "✓ Found pod: $POD_NAME"
else
    # Try to find pod by deployment/service label
    echo "Not a direct pod name, searching for pods matching service '$SERVICE_OR_POD_NAME'..."

    # Try to get pods by app label (common pattern: app=service-name)
    POD_NAME=$(kubectl get pods -n "$NAMESPACE" -l "app=$SERVICE_OR_POD_NAME" -o jsonpath='{.items[0].metadata.name}' 2>/dev/null)

    # If not found, try with app.kubernetes.io/name label
    if [ -z "$POD_NAME" ]; then
        POD_NAME=$(kubectl get pods -n "$NAMESPACE" -l "app.kubernetes.io/name=$SERVICE_OR_POD_NAME" -o jsonpath='{.items[0].metadata.name}' 2>/dev/null)
    fi

    # If still not found, try to match pod name pattern
    if [ -z "$POD_NAME" ]; then
        POD_NAME=$(kubectl get pods -n "$NAMESPACE" --no-headers 2>/dev/null | grep "^$SERVICE_OR_POD_NAME" | head -n 1 | awk '{print $1}')
    fi

    if [ -z "$POD_NAME" ]; then
        echo "Error: No pod found for service/deployment '$SERVICE_OR_POD_NAME' in namespace '$NAMESPACE'"
        echo ""
        echo "Available pods in namespace '$NAMESPACE':"
        kubectl get pods -n "$NAMESPACE" --no-headers 2>/dev/null | awk '{print "  - " $1}' || echo "  (none)"
        exit 1
    fi

    echo "✓ Found pod: $POD_NAME"
fi

# Verify pod is running
POD_STATUS=$(kubectl get pod "$POD_NAME" -n "$NAMESPACE" -o jsonpath='{.status.phase}' 2>/dev/null)
if [ "$POD_STATUS" != "Running" ]; then
    echo "Error: Pod '$POD_NAME' is not running (status: $POD_STATUS)"
    exit 1
fi

# Enable Node.js debugger by sending SIGUSR1 to Node.js process(es)
echo "Enabling Node.js debugger on pod '$POD_NAME'..."
NODE_PIDS=$(kubectl exec "$POD_NAME" -n "$NAMESPACE" -- sh -c "pgrep node" 2>/dev/null)
if [ -z "$NODE_PIDS" ]; then
    echo "⚠ Warning: Could not find any running Node.js process in pod '$POD_NAME'."
else
    for PID in $NODE_PIDS; do
        if kubectl exec "$POD_NAME" -n "$NAMESPACE" -- sh -c "kill -SIGUSR1 $PID" 2>/dev/null; then
            echo "✓ Sent SIGUSR1 to Node.js process (PID $PID)"
        else
            echo "⚠ Warning: Could not send SIGUSR1 to PID $PID. The debugger might already be enabled."
        fi
    done
fi

# Wait a moment for the debugger to initialize
sleep 2

# Verify debugger is listening
echo "Verifying debugger is listening on port $REMOTE_PORT..."
if kubectl exec "$POD_NAME" -n "$NAMESPACE" -- sh -c "netstat -nltp 2>/dev/null | grep :$REMOTE_PORT" &> /dev/null; then
    echo "✓ Debugger is listening on port $REMOTE_PORT"
else
    echo "⚠ Warning: Could not verify debugger port. Proceeding anyway..."
fi

# Set up port forwarding
echo ""
echo "Setting up port forwarding: localhost:$LOCAL_PORT -> pod:$REMOTE_PORT"
echo "Press Ctrl+C to stop port forwarding"
echo ""
echo "Connect your debugger to: localhost:$LOCAL_PORT"
echo ""

kubectl port-forward "pod/$POD_NAME" -n "$NAMESPACE" "$LOCAL_PORT:$REMOTE_PORT"
