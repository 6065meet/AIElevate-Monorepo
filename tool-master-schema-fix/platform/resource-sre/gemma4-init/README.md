# Gemma 4 31B - Azure ML Deployment Runbook

**Model:** `google/gemma-4-31b-it`  
**Serving:** vLLM (`vllm/vllm-openai:gemma4`) via Azure ML Managed Online Endpoint   
**Hardware:** `Standard_NC48ads_A100_v4` - 2x NVIDIA A100 PCIe 80 GB (160 GB total VRAM)  
**Region:** East US 2  
**API:** OpenAI-compatible at `https://ep-gemma4-31b.eastus2.inference.ml.azure.com/v1`  

---

## Table of Contents

1. [Why This Approach](#why-this-approach)
2. [Foundry Catalog vs Self-Hosted](#foundry-catalog-vs-self-hosted)
3. [Architecture Overview](#architecture-overview)
4. [Prerequisites](#prerequisites)
5. [Resource Naming Convention](#resource-naming-convention)
6. [Phase 1 - Foundation Infrastructure](#phase-1---foundation-infrastructure)
7. [Phase 2 - Model Weights](#phase-2---model-weights)
8. [Phase 3 - vLLM Container](#phase-3---vllm-container)
9. [Phase 4 - Endpoint and Deployment](#phase-4---endpoint-and-deployment)
10. [vLLM Configuration Explained](#vllm-configuration-explained)
11. [Testing the Endpoint](#testing-the-endpoint)
12. [Start / Stop Procedures](#start--stop-procedures)
13. [Building a New Container Image](#building-a-new-container-image)
14. [Promoting to Production](#promoting-to-production)
15. [Cost Reference](#cost-reference)
16. [Troubleshooting](#troubleshooting)
17. [File Reference](#file-reference)

---

## Why This Approach

`google/gemma-4-31b-it` is not yet available in the Azure AI Foundry model catalog.
Foundry is Azure's managed model marketplace where models like Llama, Mistral, and
older Gemma versions can be deployed with a few clicks. When a model is not in the
catalog, you have two options: wait, or deploy it yourself.

This runbook documents the self-hosted path using Azure ML Managed Online Endpoints
with a custom vLLM container. This is not a workaround or a hack - it is the
production-grade path for any open-weight model that requires full control over
serving configuration, hardware selection, and inference parameters.

Once Gemma 4 appears in the Foundry catalog, a decision will need to be made on
whether to migrate. See the next section for that analysis.

---

## Foundry Catalog vs Self-Hosted

This is an important architectural decision, especially for the data science and
platform teams. Here is an honest comparison.

### Foundry Catalog (managed)

When a model is available in the Foundry catalog, Microsoft manages the entire
serving stack. You pick the model, pick a SKU, and get an endpoint. No container
to build, no vLLM configuration to tune.

**Advantages:**
- Zero infrastructure to maintain - Microsoft owns the serving stack, updates, and patches
- SLA-backed endpoint with built-in monitoring
- Faster to deploy - no container build, no model registration
- Pay-per-token pricing available on some models (serverless) - no idle GPU cost
- Integrated with Azure AI Studio for prompt testing and evaluation

**Disadvantages:**
- No control over inference parameters - you cannot tune KV cache, context length,
  batching behavior, or quantization
- No control over the vLLM or TGI version being used
- Cannot enable or disable specific vLLM features like chunked prefill or
  speculative decoding
- Black box for the data science team - you cannot see or influence how the model
  is being served
- Serverless pay-per-token is only available for select models and may not include
  Gemma 4 31B due to its size
- Dedicated deployment pricing on Foundry is similar to self-hosted but with less
  control
- Foundry has its own routing layer, load balancer, and authentication middleware
  sitting in front of the inference container. The raw inference latency is identical
  to self-hosted since the same GPU hardware and vLLM engine are used underneath.
  However, the inability to tune serving parameters like chunked prefill, max
  concurrent sequences, and KV cache size has far more impact on real-world latency
  and throughput than any routing overhead.

### Self-Hosted (this approach)

You bring the model, build the container, configure vLLM, and Azure ML manages
the endpoint infrastructure on top of your configuration.

**Advantages:**
- Full control over every inference parameter - context length, KV cache size,
  quantization, batching, speculative decoding, chunked prefill
- Pinned vLLM version - you control when you upgrade and can test before upgrading
- Data science team can tune serving behavior directly (see vLLM configuration section)
- Model weights live in your own Azure storage - no dependency on external registries
  at inference time
- OpenAI-compatible API out of the box - any existing OpenAI SDK integration works
  with zero code changes
- Full observability into the serving process via logs
- Can serve any open-weight model regardless of catalog availability

**Disadvantages:**
- Container must be built and maintained when vLLM releases updates
- Model weights must be downloaded and registered manually for each new model version
- More initial setup time
- You own the serving configuration - misconfiguration is your problem, not Microsoft's
- Can quickly become a full-time job if not managed carefully

---

## Architecture Overview

```
Your App
   |
   | HTTPS + Bearer Key
   v
Azure ML Managed Online Endpoint (ep-gemma4-31b)
   |  TLS terminated by Azure
   |  Key-based auth managed by Azure ML
   v
Azure ML Deployment (dep-gemma4-31b-v1)
   |  Standard_NC48ads_A100_v4
   |  1 fixed instance, always warm
   v
vLLM Container (acrgemma4playground.azurecr.io/gemma4-vllm:v7)
   |  vllm/vllm-openai:gemma4 base image
   |  tensor-parallel-size 2 (both A100s used in parallel)
   |  BF16 precision, 64K context window
   v
Model Weights (Azure ML Model Registry -> Blob Storage)
   azureml:gemma-4-31b-it:1
   stgemma4playground / azureml-blobstore-* / models/gemma-4-31b-it/
```

**Why Azure ML Managed Online Endpoint rather than a raw VM:**

A raw VM with Docker and vLLM would serve requests, but you would own everything:
TLS certificates, health checks, restart policies, authentication, and scaling.
Azure ML Managed Online Endpoints handle all of that automatically. The endpoint
gets a stable HTTPS URL with a Microsoft-managed certificate, key-based
authentication built in, automatic container restarts on crash, and infrastructure
health monitoring. For a small SRE team, this eliminates the most time-consuming
Day 2 operational work.

**Why a custom container rather than Azure ML scoring script:**

Azure ML also supports a Python scoring script (`score.py`) that wraps your model.
This adds an extra translation layer between the caller and vLLM, requires
implementing streaming correctly in Python, and adds latency. vLLM already exposes
a production-grade OpenAI-compatible HTTP API. Using a custom container bypasses
the scoring script entirely and lets the caller talk directly to vLLM. Less code,
less latency, less to maintain.

**Why model weights in Azure blob storage rather than pulling from HuggingFace at startup:**

Pulling 62 GB from HuggingFace at every container start would add 15-20 minutes to
cold start time, create an external dependency that can fail or be rate-limited, and
expose your HuggingFace token to the runtime environment. Registering the weights
in Azure ML Model Registry means they are stored in your own tenant, versioned,
and mounted directly into the container at startup from Azure-internal storage.
The HuggingFace token is only needed once during the initial download.

---

## Prerequisites

### Local machine

| Tool | Minimum Version | Check |
|---|---|---|
| Azure CLI | 2.50+ | `az --version` |
| Azure ML CLI extension | any | `az extension show --name ml` |
| Docker | latest | `docker --version` |
| Python | 3.9+ | `python --version` |

Install Azure ML extension if missing:
```bash
az extension add --name ml
```

### Azure
- Owner or Contributor role on the target subscription
- NC48ads_A100_v4 quota approved in East US 2
- HuggingFace account with Gemma 4 license accepted at https://huggingface.co/google/gemma-4-31b-it
- HuggingFace read token from https://huggingface.co/settings/tokens

---

## Resource Naming Convention

All permanent resources live in a single resource group. Nothing outside this
resource group is created or modified by this deployment.

| Resource | Name |
|---|---|
| Resource Group | `gemma-4-31b-playground` |
| Storage Account | `stgemma4playground` |
| Container Registry | `acrgemma4playground` |
| Key Vault | `kv-gemma-4-playground` |
| Log Analytics Workspace | `law-gemma4-playground` |
| Application Insights | `appi-gemma4-playground` |
| Azure ML Workspace | `mlw-gemma4-play` |
| ML Endpoint | `ep-gemma4-31b` |
| ML Deployment | `dep-gemma4-31b-v1` |
| Temp Resource Group (download VM) | `gemma-4-31b-temp-download` |

---

## Phase 1 (SRE) - Foundation Infrastructure

Set variables once. All subsequent commands derive from these.

```bash
export SUBSCRIPTION_ID=$(az account show --query id -o tsv)
export LOCATION="eastus2"
export RG="gemma-4-31b-playground"
export STORAGE="stgemma4playground"
export ACR="acrgemma4playground"
export KV="kv-gemma-4-playground"
export LAW="law-gemma4-playground"
export APPI="appi-gemma4-playground"
export MLW="mlw-gemma4-play"
```

Create resources in this exact order. Log Analytics Workspace must exist before
Application Insights. Application Insights must exist before the ML Workspace.
Creating Application Insights without an explicit Log Analytics Workspace causes
Azure to create a hidden managed resource group in your subscription, which
pollutes your tenant and is difficult to clean up.

```bash
# 1. Resource Group
az group create \
  --name $RG \
  --location $LOCATION

# 2. Storage Account
az storage account create \
  --name $STORAGE \
  --resource-group $RG \
  --location $LOCATION \
  --sku Standard_LRS \
  --kind StorageV2 \
  --allow-blob-public-access false

# 3. Azure Container Registry (Premium for future geo-replication)
az acr create \
  --name $ACR \
  --resource-group $RG \
  --location $LOCATION \
  --sku Premium \
  --admin-enabled true

# 4. Key Vault
az keyvault create \
  --name $KV \
  --resource-group $RG \
  --location $LOCATION \
  --sku standard

# 5. Log Analytics Workspace - explicit creation keeps everything in one RG
az monitor log-analytics workspace create \
  --workspace-name $LAW \
  --resource-group $RG \
  --location $LOCATION \
  --sku PerGB2018

# 6. Application Insights - linked to the LAW above
az monitor app-insights component create \
  --app $APPI \
  --resource-group $RG \
  --location $LOCATION \
  --kind web \
  --workspace $(az monitor log-analytics workspace show \
      --workspace-name $LAW \
      --resource-group $RG \
      --query id -o tsv)

# 7. Azure ML Workspace
az ml workspace create \
  --name $MLW \
  --resource-group $RG \
  --location $LOCATION \
  --storage-account $(az storage account show \
      --name $STORAGE \
      --resource-group $RG \
      --query id -o tsv) \
  --container-registry $(az acr show \
      --name $ACR \
      --resource-group $RG \
      --query id -o tsv) \
  --key-vault $(az keyvault show \
      --name $KV \
      --resource-group $RG \
      --query id -o tsv) \
  --application-insights $(az monitor app-insights component show \
      --app $APPI \
      --resource-group $RG \
      --query id -o tsv)
```

> **Note on soft-delete:** Azure ML workspaces have soft-delete enabled by default,
> similar to Key Vault. If you delete a workspace and try to recreate it with the
> same name, the creation will fail. Purge the soft-deleted workspace first, or use
> a different name.

**Expected result:** 7 resources visible in `gemma-4-31b-playground`, no additional
resource groups created anywhere in your subscription.

---

## Phase 2 (SRE) - Model Weights

### 2.1 - Store HuggingFace Token in Key Vault

The token is stored in Key Vault and retrieved at runtime. It never touches disk
or shell history in plain text.

```bash
az keyvault secret set \
  --vault-name $KV \
  --name "hf-token" \
  --value "YOUR_HF_TOKEN_HERE"
```

### 2.2 - Spin Up Temp Download VM

The temp VM downloads weights from HuggingFace and uploads them directly to Azure
blob storage. It lives in its own temporary resource group and is deleted after
the upload completes. Using a VM in the same Azure region means the upload from
the VM to blob storage is an Azure-internal transfer - fast and free.

```bash
export TEMP_RG="gemma-4-31b-temp-download"
export TEMP_VM="vm-gemma4-download"

az group create --name $TEMP_RG --location $LOCATION

az vm create \
  --resource-group $TEMP_RG \
  --name $TEMP_VM \
  --size Standard_D8s_v3 \
  --image Ubuntu2204 \
  --admin-username YOUR_USERNAME \
  --admin-password YOUR_PASSWORD \
  --authentication-type password \
  --os-disk-size-gb 128 \
  --public-ip-sku Standard \
  --no-wait

az vm open-port \
  --resource-group $TEMP_RG \
  --name $TEMP_VM \
  --port 22 \
  --priority 1001
```

### 2.3 - SSH Into VM and Prepare

```bash
PUBLIC_IP=$(az vm show -d -g $TEMP_RG -n $TEMP_VM --query publicIps -o tsv)
ssh YOUR_USERNAME@$PUBLIC_IP

# On the VM
sudo apt-get update && sudo apt-get install -y python3-pip screen
curl -sL https://aka.ms/InstallAzureCLIDeb | sudo bash
pip3 install huggingface_hub

az login

export SUBSCRIPTION_ID=$(az account show --query id -o tsv)
export LOCATION="eastus2"
export RG="gemma-4-31b-playground"
export STORAGE="stgemma4playground"
export KV="kv-gemma-4-playground"
export MLW="mlw-gemma4-play"

export HF_TOKEN=$(az keyvault secret show \
  --vault-name $KV \
  --name "hf-token" \
  --query value -o tsv)
```

### 2.4 - Download Weights

Run inside screen to survive SSH disconnection. If the connection drops,
reconnect and run `screen -r download` to reattach to the running session.

```bash
screen -S download

# Re-export vars inside screen
export HF_TOKEN=$(az keyvault secret show \
  --vault-name kv-gemma-4-playground \
  --name "hf-token" \
  --query value -o tsv)

python3 - <<EOF
from huggingface_hub import snapshot_download
import os

snapshot_download(
    repo_id="google/gemma-4-31b-it",
    local_dir=os.path.expanduser("~/gemma-4-31b-it"),
    token="$HF_TOKEN",
    ignore_patterns=["*.msgpack", "*.h5", "flax_model*"]
)
print("Download complete")
EOF
```

The `ignore_patterns` skips JAX and Flax weight formats. Only PyTorch safetensors
files are needed for vLLM.

Expected files (~62 GB total):
```
gemma-4-31b-it/
├── config.json
├── generation_config.json
├── chat_template.jinja
├── model-00001-of-00002.safetensors   (~46 GB)
├── model-00002-of-00002.safetensors   (~12 GB)
├── model.safetensors.index.json
├── processor_config.json
├── tokenizer.json
└── tokenizer_config.json
```

### 2.5 - Upload to Azure ML Datastore

Get the default blob container name for your ML workspace:

```bash
az ml datastore show \
  --name workspaceblobstore \
  --workspace-name $MLW \
  --resource-group $RG \
  --query "{container:container_name, account:account_name}" \
  -o table
```

Upload (replace `YOUR_CONTAINER` with the container name from above):

```bash
az storage blob upload-batch \
  --account-name $STORAGE \
  --destination "YOUR_CONTAINER" \
  --destination-path "models/gemma-4-31b-it" \
  --source ~/gemma-4-31b-it \
  --auth-mode login \
  --no-progress
```

### 2.6 - Register Model in Azure ML

```bash
az ml model create \
  --name gemma-4-31b-it \
  --version 1 \
  --path azureml://datastores/workspaceblobstore/paths/models/gemma-4-31b-it \
  --type custom_model \
  --workspace-name $MLW \
  --resource-group $RG
```

Verify in Azure ML Studio under Models. You should see `gemma-4-31b-it` version 1.
This is the model artifact that will be mounted into the container at deployment time.

### 2.7 - Delete Temp VM

```bash
az group delete --name gemma-4-31b-temp-download --yes --no-wait
```

---

## Phase 3 (SRE or DS) - vLLM Container

All container work is done from your local machine using ACR Build Tasks.
No local Docker disk space is required - the build runs entirely in Azure and
the resulting image is stored directly in your ACR.

This approach also becomes the standard pattern for future model updates:
update the entrypoint, bump the image tag, run one command. For day-to-day
parameter changes by the data science team, use the `build-gemma-4` pipeline
instead - see the Building a New Container Image section.

### 3.1 - Create Working Directory

```bash
mkdir -p ~/gemma4-deploy && cd ~/gemma4-deploy
```

### 3.2 - entrypoint.sh

Azure ML mounts registered model weights into the container at runtime and sets
the `AZUREML_MODEL_DIR` environment variable pointing to the mount path.
The entrypoint reads this variable and passes the correct path to vLLM.

```bash
cat > ~/gemma4-deploy/entrypoint.sh <<'EOF'
#!/bin/bash
set -e

if [ -z "$AZUREML_MODEL_DIR" ]; then
  echo "ERROR: AZUREML_MODEL_DIR is not set"
  exit 1
fi

# Azure ML mounts weights at $AZUREML_MODEL_DIR/gemma-4-31b-it/
# because that was the folder name used during blob upload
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
  --served-model-name gemma-4-31b-it
EOF

chmod +x ~/gemma4-deploy/entrypoint.sh
```

### 3.3 - Dockerfile

```bash
cat > ~/gemma4-deploy/Dockerfile <<'EOF'
FROM vllm/vllm-openai:gemma4

WORKDIR /app
COPY entrypoint.sh .

EXPOSE 8000

ENTRYPOINT ["/app/entrypoint.sh"]
EOF
```

> **Critical:** The base image must be `vllm/vllm-openai:gemma4`, not `latest`.
> The `gemma4` tag is the official vLLM release build with Gemma 4 architecture
> support and `transformers>=5.5.0` included. The `latest` tag predates Gemma 4
> and will fail at startup with an architecture not recognized error.

### 3.4 - Build and Push via ACR Build Tasks

```bash
az acr build \
  --registry $ACR \
  --resource-group $RG \
  --image gemma4-vllm:v7 \
  --file ~/gemma4-deploy/Dockerfile \
  ~/gemma4-deploy
```

Build takes approximately 20 minutes. Final image:
`acrgemma4playground.azurecr.io/gemma4-vllm:v7`

---

## Phase 4 (SRE) - Endpoint and Deployment

### 4.1 - endpoint.yml

```yaml
$schema: https://azuremlschemas.azureedge.net/latest/managedOnlineEndpoint.schema.json
name: ep-gemma4-31b
location: eastus2
auth_mode: key
public_network_access: enabled
```

### 4.2 - deployment.yml

```yaml
$schema: https://azuremlschemas.azureedge.net/latest/managedOnlineDeployment.schema.json
name: dep-gemma4-31b-v1
endpoint_name: ep-gemma4-31b
model: azureml:gemma-4-31b-it:1
environment:
  image: acrgemma4playground.azurecr.io/gemma4-vllm:v7
  inference_config:
    liveness_route:
      port: 8000
      path: /health
    readiness_route:
      port: 8000
      path: /health
    scoring_route:
      port: 8000
      path: /v1
instance_type: Standard_NC48ads_A100_v4
instance_count: 1
request_settings:
  request_timeout_ms: 180000
  max_concurrent_requests_per_instance: 64
liveness_probe:
  initial_delay: 600
  period: 30
  timeout: 10
  failure_threshold: 3
readiness_probe:
  initial_delay: 600
  period: 30
  timeout: 10
  failure_threshold: 10
```

**Deployment settings explained:**

`model: azureml:gemma-4-31b-it:1` references the registered model by name and
version. Azure ML mounts the weights from blob storage into the container before
startup. This is why no HuggingFace token is needed at runtime.

`inference_config` tells Azure ML how to communicate with the container.
The `liveness_route` is checked periodically - if it fails, the container is
restarted. The `readiness_route` is checked before traffic is sent - the endpoint
will not receive requests until this returns 200. The `scoring_route` defines the
base path prefixed to the endpoint URL, which is why the endpoint URL ends in `/v1`.

`liveness_probe initial_delay: 600` gives vLLM 10 minutes before the first health
check. This is necessary because loading 62 GB of BF16 weights into GPU memory
takes several minutes on startup.

`readiness_probe failure_threshold: 10` allows 10 consecutive failures before
marking the deployment as unhealthy. Combined with the 600 second initial delay
and 30 second period, this gives vLLM up to 10 additional minutes of warmup time
after the initial delay.

`request_timeout_ms: 180000` sets a 3 minute timeout per request. A 31B model
generating long responses on complex prompts can take significant time, especially
under concurrent load.

### 4.3 - Create Endpoint

```bash
az ml online-endpoint create \
  --file ~/gemma4-deploy/endpoint.yml \
  --workspace-name $MLW \
  --resource-group $RG
```

### 4.4 - Create Deployment

```bash
az ml online-deployment create \
  --file ~/gemma4-deploy/deployment.yml \
  --workspace-name $MLW \
  --resource-group $RG \
  --no-wait
```

Takes 15-25 minutes. Poll for status:

```bash
az ml online-deployment show \
  --name dep-gemma4-31b-v1 \
  --endpoint-name ep-gemma4-31b \
  --workspace-name $MLW \
  --resource-group $RG \
  --query provisioning_state
```

> **Note:** Use `--no-wait` to avoid the Azure ML CLI hanging bug where the command
> does not return even after the deployment has succeeded. Poll for state manually
> or use the start pipeline which handles this correctly.

### 4.5 - Verify Traffic Assignment

```bash
az ml online-endpoint show \
  --name ep-gemma4-31b \
  --workspace-name $MLW \
  --resource-group $RG \
  --query traffic
```

Expected: `{"dep-gemma4-31b-v1": 100}`

If traffic shows 0 or empty, set it manually:
```bash
az ml online-endpoint update \
  --name ep-gemma4-31b \
  --workspace-name $MLW \
  --resource-group $RG \
  --traffic "dep-gemma4-31b-v1=100"
```

---

## vLLM Configuration Explained

This section is primarily for the data science team. Each flag passed to vLLM
has a direct impact on model behavior, memory usage, throughput, and latency.

```bash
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
  --tool-call-parser gemma3
```

**`--tensor-parallel-size 2`**

Mandatory for the NC48ads_A100_v4 which has two A100 GPUs. Tensor parallelism
splits the model weight matrices across both GPUs so that each matrix multiplication
is performed in parallel. Without this flag, vLLM would try to load the entire model
onto a single GPU, which would fail because Gemma 4 31B in BF16 requires approximately
62 GB and each GPU has 80 GB. With tensor parallelism, each GPU holds approximately
31 GB of weights, leaving roughly 49 GB per GPU for the KV cache.

For the data science team: tensor parallelism does not split the model into two
separate models. Both GPUs collaborate on every single forward pass, communicating
intermediate results via NVLink. This is completely transparent to callers.

**`--dtype bfloat16`**

BF16 is a 16-bit floating point format that preserves the same dynamic range as
32-bit float while halving memory usage. The A100 has native hardware support for
BF16 matrix multiplications, meaning there is no performance penalty compared to
FP32. For Gemma 4, BF16 is the recommended precision - it preserves full model
quality while keeping the memory footprint at approximately 62 GB.

Alternatives: INT8 (~31 GB, minor quality loss) or INT4/AWQ (~16 GB, more
noticeable quality loss). For this deployment we prioritize quality over memory
savings given the available 160 GB VRAM.

**`--max-model-len 65536`**

Sets the maximum context window to 64K tokens. Gemma 4 31B supports up to 256K
tokens natively, but the KV cache required to support 256K tokens for multiple
concurrent requests would exhaust GPU memory. The KV cache scales linearly with
context length and with the number of concurrent requests. At 65536 tokens with
the current memory budget, the deployment handles multiple concurrent long-context
requests comfortably.

This value can be increased cautiously if your workload requires longer contexts,
but you must reduce `--max-num-seqs` proportionally to compensate. The context
length limit applies per request, not globally. A single request can use up to
64K tokens of combined prompt and completion.

**`--gpu-memory-utilization 0.90`**

vLLM pre-allocates GPU memory for the KV cache at startup based on this fraction
of available VRAM. At 0.90, 90% of VRAM is available for model weights and KV
cache combined, with 10% reserved for CUDA kernels and runtime overhead. Setting
this too high causes out-of-memory crashes on long requests. Setting it too low
wastes KV cache capacity and reduces throughput. 0.90 is the standard production value.

**`--enable-chunked-prefill`**

During inference, processing the input prompt (prefill phase) is compute-intensive
and can take several seconds for long prompts. Without chunked prefill, a long
prefill operation blocks all other requests from generating new tokens during that
time, causing latency spikes for concurrent users.

Chunked prefill breaks the prefill computation into smaller chunks that are
interleaved with decode steps from other in-flight requests. This significantly
improves tail latency under concurrent load at a negligible cost to single-request
throughput. Always recommended for multi-user serving scenarios.

**`--max-num-seqs 64`**

Limits the number of requests vLLM processes concurrently. vLLM uses continuous
batching, meaning it processes multiple requests simultaneously by batching their
decode steps together. Each concurrent request consumes KV cache memory proportional
to its current sequence length. Setting this too high risks memory exhaustion under
load. 64 concurrent sequences is appropriate for this memory budget and expected
workload.

This is not a queue limit. Requests beyond this limit are queued internally and
served as slots become available.

**`--served-model-name gemma-4-31b-it`**

The model name that callers must use in the `"model"` field of their API requests.
This does not need to match the HuggingFace repository name. Using a stable name
here means that if the underlying model version or path changes in a future
deployment, callers do not need to update their code.

**`--enable-auto-tool-choice` and `--tool-call-parser gemma3`**

Required for any pipeline that sends requests with `tool_choice="auto"`. Without
these flags, vLLM rejects tool-calling requests with HTTP 424. The parser name
`gemma3` is correct for Gemma 4 — vLLM's parser registry kept the `gemma3` name
when Gemma 4 support was added to the `gemma4` image tag.

### Tuning Guidance for Data Science Team

**To increase context length:** Increase `--max-model-len` and decrease
`--max-num-seqs` proportionally. The KV cache budget is shared across all
concurrent sequences.

**To improve throughput under load:** Increase `--max-num-seqs` if GPU memory
allows. Monitor `vllm:gpu_cache_usage_perc` via Application Insights. If it
consistently hits 100%, the KV cache is the bottleneck.

**To enable thinking mode:** Add `<|think|>` to the system prompt. This is a
Gemma 4 native feature requiring no vLLM configuration changes. The model outputs
its internal reasoning inside structured tags before the final answer.

**To use multimodal inputs (images):** The current configuration supports image
inputs natively. Pass base64-encoded images in the message content array using
the standard OpenAI vision format.

**To reduce latency on short requests:** Consider enabling speculative decoding
in a future iteration. This is not currently configured but is supported by the
`gemma4` vLLM build.

**To change any of the above parameters:** Edit `entrypoint.sh`, build a new
container image using the `build-gemma-4` pipeline, update `deployment.yml` with
the new image tag, and redeploy using the stop and start pipelines.

---

## Testing the Endpoint

### Get Credentials

```bash
export ENDPOINT_URL=$(az ml online-endpoint show \
  --name ep-gemma4-31b \
  --workspace-name $MLW \
  --resource-group $RG \
  --query scoring_uri -o tsv)

export ENDPOINT_KEY=$(az ml online-endpoint get-credentials \
  --name ep-gemma4-31b \
  --workspace-name $MLW \
  --resource-group $RG \
  --query primaryKey -o tsv)
```

> **Important:** `$ENDPOINT_URL` already ends with `/v1` because of how
> `scoring_route` is configured in deployment.yml. The full chat completions
> URL is `$ENDPOINT_URL/chat/completions`, not `$ENDPOINT_URL/v1/chat/completions`.

### Smoke Test

```bash
curl -s "$ENDPOINT_URL/chat/completions" \
  -H "Authorization: Bearer $ENDPOINT_KEY" \
  -H "Content-Type: application/json" \
  -d '{
    "model": "gemma-4-31b-it",
    "messages": [
      {"role": "user", "content": "Reply with only the words: I am Gemma 4 and I am working."}
    ],
    "max_tokens": 20,
    "temperature": 1.0
  }' | python3 -m json.tool
```

### Recommended Inference Parameters

Per Google official guidance for Gemma 4:

```json
{
  "temperature": 1.0,
  "top_p": 0.95,
  "top_k": 64
}
```

Keep `presence_penalty` and `frequency_penalty` at 0 unless you observe
repetition loops in outputs.

### Enable Thinking Mode

Gemma 4 has a built-in reasoning mode. Enable by adding `<|think|>` to the
system prompt. The model outputs its internal reasoning inside
`<|channel>thought\n...<channel|>` tags before the final answer.

```json
{
  "model": "gemma-4-31b-it",
  "messages": [
    {"role": "system", "content": "<|think|>You are a helpful assistant."},
    {"role": "user", "content": "Your question here"}
  ]
}
```

---

## Start / Stop Procedures

The GPU instance costs approximately $7.35/hour. When the endpoint is not needed,
delete the deployment to stop billing. The endpoint URL, auth keys, model registry
entry, and container image are all preserved. Only the GPU instance is released.

Start and stop are operated via Azure Pipelines. Manual commands are documented
below as a fallback for emergency use or local troubleshooting only.

All gemma self-serving pipelines are in the [gemma-4 ADO folder](https://dev.azure.com/ailevate/Platform/_build?definitionScope=%5Cplaygrounds%5Cgemma-4).

### Stop - via Pipeline

Run the `stop-gemma-4` pipeline in Azure DevOps. No parameters required beyond
the default arm connection and region. The pipeline sets traffic to 0 and deletes
the deployment in sequence, with a verification step confirming the deployment
is gone and billing has stopped.

### Start - via Pipeline

Run the `start-gemma-4` pipeline in Azure DevOps. The pipeline creates the
deployment, polls every 60 seconds for up to 40 minutes for provisioning state
to reach `Succeeded`, and verifies traffic is correctly assigned to 100% before
completing. Cold start time is approximately 15-20 minutes.

### Status - via Pipeline

Run the `status-gemma-4` pipeline in Azure DevOps at any time to check whether
the endpoint is currently running or stopped, and what action to take next.


## Building a New Container Image

When the data science team needs to change vLLM parameters, the workflow is:

1. Edit `entrypoint.sh` with the new parameters
2. Commit the change to the repository
3. Run the `build-gemma-4` pipeline in Azure DevOps, providing the new image tag
   (e.g. `v8`)
4. The pipeline builds and pushes `acrgemma4playground.azurecr.io/gemma4-vllm:v8`
   to ACR, validates the push succeeded, and prints the next steps
5. Update `deployment.yml` - change the image tag from `v7` to `v8` on the image line
6. Commit the change to the repository
7. Run the `stop-gemma-4` pipeline if the endpoint is currently running
8. Run the `start-gemma-4` pipeline to deploy with the new image

> **Why manual update of deployment.yml:** Automatically patching and committing
> deployment.yml from the pipeline would require write permissions on the repo,
> a git identity in the pipeline, and risks automated commits conflicting with
> in-progress edits. The manual one-line edit keeps every change to what runs in
> production traceable to a deliberate commit.

> **Image tag validation:** The build pipeline checks that the requested tag does
> not already exist in ACR before building. This prevents accidentally overwriting
> an existing production image.

---

## Promoting to Production

The endpoint URL and auth key never change. Promotion is done by creating a
second deployment on the same endpoint and shifting traffic. The application
requires zero reconfiguration.

### Step 1 - Create Production Deployment with Zero Traffic

```bash
sed 's/dep-gemma4-31b-v1/dep-gemma4-31b-prod/' \
  ~/gemma4-deploy/deployment.yml > ~/gemma4-deploy/deployment-prod.yml

az ml online-deployment create \
  --file ~/gemma4-deploy/deployment-prod.yml \
  --workspace-name $MLW \
  --resource-group $RG
```

No `--all-traffic` flag. The new deployment warms up with 0% traffic while
the existing deployment continues serving 100% of requests.

### Step 2 - Wait for New Deployment to Be Ready

```bash
az ml online-deployment show \
  --name dep-gemma4-31b-prod \
  --endpoint-name ep-gemma4-31b \
  --workspace-name $MLW \
  --resource-group $RG \
  --query provisioning_state
```

Wait for `Succeeded` before shifting traffic.

### Step 3 - Shift Traffic

```bash
az ml online-endpoint update \
  --name ep-gemma4-31b \
  --workspace-name $MLW \
  --resource-group $RG \
  --traffic "dep-gemma4-31b-v1=0,dep-gemma4-31b-prod=100"
```

### Step 4 - Delete Old Deployment

```bash
az ml online-deployment delete \
  --name dep-gemma4-31b-v1 \
  --endpoint-name ep-gemma4-31b \
  --workspace-name $MLW \
  --resource-group $RG \
  --yes
```

---

## Cost Reference

| Resource | Cost |
|---|---|
| `Standard_NC48ads_A100_v4` (1 instance) | ~$7.35/hr on-demand |
| Blob Storage (~62 GB weights) | ~$1-2/month |
| ACR Premium | ~$5/month |
| Log Analytics, App Insights | minimal |
| **Running 8hr/day** | ~$1,764/month |
| **Running 24/7** | ~$5,292/month |

Storage and ACR continue to accrue at negligible rates when the deployment
is stopped. The GPU instance cost stops immediately on deployment deletion.

---

## Troubleshooting

### Get Deployment Logs

```bash
az ml online-deployment get-logs \
  --name dep-gemma4-31b-v1 \
  --endpoint-name ep-gemma4-31b \
  --workspace-name $MLW \
  --resource-group $RG \
  --lines 500
```

### Common Errors

**`gemma4 architecture not recognized`**
The vLLM base image is too old. Must use `vllm/vllm-openai:gemma4`, not `latest`.
Rebuild the container with the correct base image.

**`Invalid repository ID or local directory`**
The model path passed to vLLM does not contain a `config.json`. Azure ML mounts
weights at `$AZUREML_MODEL_DIR/gemma-4-31b-it/` with an extra subdirectory level
because that was the folder name used during blob upload. The entrypoint.sh handles
this by appending `/gemma-4-31b-it` to `$AZUREML_MODEL_DIR`. Verify this line is
present and correct in your entrypoint.

**`exec: python: not found`**
The vLLM image uses `python3`, not `python`. Use `python3` in entrypoint.sh.

**`HTTP 404 - No valid deployments to route`**
Traffic is not assigned to any deployment. Check and fix with section 4.5.

**`/v1/v1/chat/completions returning 404`**
The scoring_uri from Azure ML already ends in `/v1`. Do not prepend `/v1` again.
Correct path: `$ENDPOINT_URL/chat/completions`

**`Can't delete deployment with non-zero traffic weight`**
You must set traffic to 0 before deleting a deployment. Run Step 1 of the
stop procedure before Step 2.

**`Azure ML CLI hangs after deployment create`**
The CLI has a known bug where it does not return after deployment creation even
when the deployment has succeeded. Use `--no-wait` and poll for state manually,
or use the start pipeline which handles this correctly.

**`Soft-deleted workspace exists`**
Purge with:
```bash
az rest \
  --method delete \
  --url "https://management.azure.com/subscriptions/${SUBSCRIPTION_ID}/providers/Microsoft.MachineLearningServices/locations/${LOCATION}/deletedWorkspaces/${MLW}/purge?api-version=2023-10-01"
```
If not found via REST, use a different workspace name.

**Container OOM / GPU out of memory**
Reduce `--max-model-len` or `--max-num-seqs` in entrypoint.sh, rebuild the
container with a new tag using the build pipeline, and redeploy.

---

## File Reference

```
~/gemma4-deploy/
├── Dockerfile              Container definition, uses vllm/vllm-openai:gemma4 base
├── entrypoint.sh           Reads AZUREML_MODEL_DIR, starts vLLM with correct flags
├── endpoint.yml            Azure ML endpoint definition (URL, auth mode)
├── deployment.yml          Azure ML deployment definition (VM size, model, probes)
├── deployment-prod.yml     Generated at promotion time from deployment.yml
├── build-gemma-4.yml       ADO pipeline - builds and pushes a new container image
├── start-gemma-4.yml       ADO pipeline - creates the deployment and sets traffic
├── stop-gemma-4.yml        ADO pipeline - removes traffic and deletes the deployment
└── status-gemma-4.yml      ADO pipeline - prints current endpoint status
```

Container image history in ACR:
```
acrgemma4playground.azurecr.io/gemma4-vllm:v1   initial build
acrgemma4playground.azurecr.io/gemma4-vllm:v2   python3 fix
acrgemma4playground.azurecr.io/gemma4-vllm:v3   path debug
acrgemma4playground.azurecr.io/gemma4-vllm:v4   correct model path
acrgemma4playground.azurecr.io/gemma4-vllm:v5   transformers upgrade attempt
acrgemma4playground.azurecr.io/gemma4-vllm:v6   transformers pin attempt
acrgemma4playground.azurecr.io/gemma4-vllm:v7   correct base image
acrgemma4playground.azurecr.io/gemma4-vllm:v8   enable-auto-tool-choice + tool-call-parser gemma3 (PRODUCTION)
```
