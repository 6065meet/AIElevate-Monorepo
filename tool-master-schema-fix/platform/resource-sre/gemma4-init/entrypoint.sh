#!/bin/bash
set -e

if [ -z "$AZUREML_MODEL_DIR" ]; then
  echo "ERROR: AZUREML_MODEL_DIR is not set"
  exit 1
fi

MODEL_PATH="$AZUREML_MODEL_DIR/gemma-4-31b-it"
echo "Starting vLLM with model at: $MODEL_PATH"

exec python3 -m vllm.entrypoints.openai.api_server \
  --model "$MODEL_PATH" \
  --host 0.0.0.0 \
  --port 8000 \
  --tensor-parallel-size 2 \
  --dtype bfloat16 \
  --max-model-len 65536 \
  --gpu-memory-utilization 0.90 \
  --enable-chunked-prefill \
  --max-num-seqs 64 \
  --served-model-name gemma-4-31b-it \
  --enable-auto-tool-choice \
  --tool-call-parser gemma4
