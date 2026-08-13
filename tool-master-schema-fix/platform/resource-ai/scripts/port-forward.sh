#!/usr/bin/env bash
# resource-ai/scripts/port-forward.sh
# Smart port-forward script that can forward any service-ai-* service
# Usage: port-forward.sh <SERVICE_NAME> <LOCAL_PORT> [NAMESPACE]
# Example: port-forward.sh service-ai-data 8001 ai

set -e

SERVICE_NAME="${1:-}"
LOCAL_PORT="${2:-8000}"
NAMESPACE="${3:-ai}"
PF_PID_FILE="${4:-.port-forward.pid}"

if [ -z "$SERVICE_NAME" ]; then
    echo "❌ Error: SERVICE_NAME is required"
    echo "Usage: $0 <SERVICE_NAME> <LOCAL_PORT> [NAMESPACE] [PID_FILE]"
    exit 1
fi

# Validate service name is a service-ai-* format
if [[ ! "$SERVICE_NAME" =~ ^service-ai- ]]; then
    echo "❌ Error: SERVICE_NAME must be in format 'service-ai-*'"
    echo "   For Redis, use: make docker-redis"
    exit 1
fi

REMOTE_PORT=8000
LABEL="app=$SERVICE_NAME"

# Get the pod name using kubectl
POD_NAME=$(kubectl get pods -l "$LABEL" -n "$NAMESPACE" -o jsonpath='{.items[0].metadata.name}' 2>/dev/null)

if [ -z "$POD_NAME" ]; then
    echo "❌ Error: Pod not found for $LABEL in namespace=$NAMESPACE"
    echo "   Ensure:"
    echo "     1) kubectl context is correct: $(kubectl config current-context)"
    echo "     2) Pod is running: kubectl get pods -n $NAMESPACE"
    exit 1
fi

echo "   Pod: $POD_NAME"
echo "   Forwarding: localhost:$LOCAL_PORT → $POD_NAME:$REMOTE_PORT"

# Kill any existing port-forward for this service
pkill -f "kubectl port-forward.*$LABEL" 2>/dev/null || true

# Start port-forward in background
kubectl port-forward -n "$NAMESPACE" "$POD_NAME" "$LOCAL_PORT:$REMOTE_PORT" > /dev/null 2>&1 &
PID=$!
echo $PID > "$PF_PID_FILE"

# Wait for port-forward to be ready
sleep 1

# Test if port is accessible
if command -v nc &>/dev/null; then
    if nc -z localhost "$LOCAL_PORT" 2>/dev/null; then
        echo "✅ Port-forward established! Service available at localhost:$LOCAL_PORT"
    else
        echo "⏳ Waiting for port-forward to be ready..."
        sleep 2
    fi
else
    echo "✅ Port-forward started (nc not available for verification)"
fi

echo "   PID: $PID saved to $PF_PID_FILE"
