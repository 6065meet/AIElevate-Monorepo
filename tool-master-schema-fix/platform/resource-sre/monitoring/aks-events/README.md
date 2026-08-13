# Kubernetes Events → Grafana Cloud Loki

Lightweight pod-failure detection for single-tenant AKS clusters, built on
Grafana Alloy and Kubernetes control-plane Events. No kube-state-metrics, no
application stdout, no Azure Diagnostic logs - **events only**, near-zero cost.

---

## Table of contents

1. [Overview](#overview)
2. [Architecture](#architecture)
3. [What this does and does NOT do](#what-this-does-and-does-not-do)
4. [Files](#files)
5. [Prerequisites](#prerequisites)
6. [Configuration](#configuration)
7. [Deployment](#deployment)
8. [Verification](#verification)
9. [Querying & alerting](#querying--alerting)
10. [Known limitations](#known-limitations)
11. [Extending the allowlist](#extending-the-allowlist)
12. [Fleet rollout](#fleet-rollout)
13. [Troubleshooting](#troubleshooting)

---

## Overview

Each cluster runs a single Grafana Alloy instance that watches the Kubernetes
Events API, filters down to failure-relevant events, labels them with the
customer (`platform`), and ships them to Grafana Cloud Loki. From there we detect
and alert on pods that are not in a `Running` state - primarily Pending pods and
CrashLoopBackOff pods, plus mount/OOM/eviction/node failures.

**Design priorities, in order:** correctness of the failure signal, minimal cost
and footprint, operational simplicity. We explicitly accept a narrow
availability gap (below) in exchange for that simplicity.

---

## Architecture

```
Kubernetes Events API
        │  (watch, all namespaces)
        ▼
loki.source.kubernetes_events   ── one watcher, single-replica Deployment
        │  JSON event lines
        ▼
loki.process
   • parse reason/type/kind/message
   • drop all Normal events
   • promote reason/type/kind to labels
   • allowlist: keep only failure reasons
   • drop the `instance` label
        │
        ▼
loki.write  ── stamps platform=<customer>, pushes to Grafana Cloud Loki
```

- **Deployment, not DaemonSet.** Events are cluster-wide; one watcher produces
  exactly one copy of each event. A DaemonSet would duplicate every event per
  node.
- **Single replica + `Recreate`.** Guarantees there is never more than one
  watcher (no duplication). The brief gap during a rollout is acceptable.
- **System node pool.** Pinned via `nodeSelector` + toleration; a PriorityClass
  ensures fast rescheduling.

### Labels

| Label      | Source                         | Cardinality | Notes |
|------------|--------------------------------|-------------|-------|
| `platform` | `PLATFORM` env var (per-cluster) | 1 per cluster | The customer ID. Primary query dimension. |
| `reason`   | event JSON                     | bounded (~12) | Failure class. |
| `type`     | event JSON                     | 1 (`Warning`) | Normal is dropped. |
| `kind`     | event JSON                     | small | `Pod` vs `Node` - separates pod failures from node-infra events. |
| `namespace`| event source                  | small | |
| `job`      | `job_name`                     | 1 | `kubernetes-events`. |

The **pod name is intentionally not a label** (high cardinality, churns as failing
pods are recreated). It lives in the JSON line and is queried with `| json`.

> Grafana Cloud may auto-derive a `service_name` label from `job`. This is
> Grafana Cloud's automatic service detection, not set by this pipeline; it is
> harmless and can be ignored.

---

## What this does and does NOT do

**Does:**
- Detects pod failures at **onset** - when a pod first goes Pending, starts
  crashlooping, fails to mount, etc.
- Reliably tracks CrashLoopBackOff for as long as it persists (the `BackOff`
  event recurs roughly every minute while the pod keeps failing).
- Provides a node-infra lens (`kind=Node`: `OOMKilling`, `NodeNotReady`).

**Does NOT:**
- **Continuously assert current state.** Events are a *change* stream, not a
  *state* stream. A pod stuck Pending for hours emits a burst of
  `FailedScheduling` events, then the scheduler backs off and goes quiet - so
  "is pod X *still* Pending right now?" cannot be answered reliably from events
  alone. There is also no "resolved" event when a pod recovers.
- **Attribute OOM to a pod directly.** `OOMKilling` is emitted against the
  **node** (`kind=Node`, `name=<node>`); the pod name is only in the free-text
  message. The pod-level signal for an OOM is the accompanying `BackOff` event
  (`kind=Pod`, `name=<pod>`).

This pipeline is **failure notification**, not a state oracle. Closing the
"current state" gap would require a state source (kube-state-metrics or
equivalent), which we have deliberately excluded for cost. See
[Known limitations](#known-limitations).

---

## Files

Apply order matters only for the PriorityClass (must exist before the
Deployment references it).

| File | Kind | Scope |
|------|------|-------|
| `priorityclass.yaml` | PriorityClass | cluster |
| `clusterrole.yaml`   | ClusterRole   | cluster |
| `configmap.yaml`     | ConfigMap     | `monitoring` |
| `deployment.yaml`    | Deployment    | `monitoring` |

---

## Prerequisites

- **AKS cluster** with a system node pool labelled `kubernetes.azure.com/mode=system`
  (the default on AKS) and the `CriticalAddonsOnly` taint (also default).
- **`monitoring` namespace** exists.
- **`grafana-alloy` ServiceAccount + ClusterRoleBinding** - these are created by
  the existing pod-log DaemonSet manifests and are **not** included here. On a
  cluster that already runs that DaemonSet they are present. On a fresh cluster,
  create them (the binding must bind the `grafana-alloy` ClusterRole to the
  `grafana-alloy` ServiceAccount in `monitoring`).
- **Grafana Cloud Loki** push endpoint + credentials (URL ending in
  `/loki/api/v1/push`, numeric user/instance ID, and an access token with
  `logs:write`).

---

## Configuration

### `PLATFORM` (required, per-cluster)

Set in `deployment.yaml` (`env.PLATFORM`) or injected by the deploy pipeline. It
is the customer identifier and the primary query label. If unset, Alloy fails to
start (`sys.env` requires it) - this is intentional, to avoid shipping clusters
with an empty `platform`.

### Credentials (production)

`configmap.yaml` ships with **placeholder** Loki credentials. For production, do
**not** commit real credentials. Move them to a Secret and reference via env:

```yaml
# secret.yaml (do not commit real values; use your secret manager / sealed secrets)
apiVersion: v1
kind: Secret
metadata:
  name: grafana-cloud-loki
  namespace: monitoring
type: Opaque
stringData:
  url:      "https://logs-prod-XXX.grafana.net/loki/api/v1/push"
  username: "123456"
  password: "glc_..."
```

```yaml
# deployment.yaml - add to the container env:
            - name: LOKI_URL
              valueFrom: { secretKeyRef: { name: grafana-cloud-loki, key: url } }
            - name: LOKI_USER
              valueFrom: { secretKeyRef: { name: grafana-cloud-loki, key: username } }
            - name: LOKI_KEY
              valueFrom: { secretKeyRef: { name: grafana-cloud-loki, key: password } }
```

```alloy
// configmap.yaml - loki.write endpoint becomes:
      endpoint {
        url = sys.env("LOKI_URL")
        basic_auth {
          username = sys.env("LOKI_USER")
          password = sys.env("LOKI_KEY")
        }
      }
```

---

## Deployment

```bash
# 1. PriorityClass first (Deployment references it).
kubectl apply -f priorityclass.yaml

# 2. RBAC (replaces the shared grafana-alloy ClusterRole - see file header).
kubectl apply -f clusterrole.yaml

# 3. Pipeline config.
kubectl -n monitoring apply -f configmap.yaml

# 4. The watcher.
kubectl -n monitoring apply -f deployment.yaml

# Wait for rollout.
kubectl -n monitoring rollout status deploy/grafana-alloy-events
```

Validate the config parses before/after applying:

```bash
kubectl -n monitoring exec deploy/grafana-alloy-events -- alloy fmt /etc/alloy/config.alloy
```

A clean echo of the formatted config means it loaded successfully.

---

## Verification

### 1. Agent healthy

```bash
kubectl -n monitoring logs deploy/grafana-alloy-events --tail=30
```

Expect component startup and `watching events for namespace namespace=""` (empty
string = all namespaces). A `403` / `cannot list events` means RBAC is wrong.

### 2. Push path working

The agent being healthy only means the config loaded - not that pushes succeed.
On a **healthy** cluster the filter may legitimately drop everything, so an empty
Loki result is ambiguous. To prove the path, manufacture a failure (below) and
confirm it lands.

### 3. Manufacture failures (test cluster only)

```bash
# CrashLoopBackOff -> reason="BackOff"
kubectl run crash-test --image=busybox -- /bin/sh -c "exit 1"

# Unschedulable -> reason="FailedScheduling"
kubectl run pending-test --image=nginx \
  --overrides='{"spec":{"nodeSelector":{"doesnot":"exist"}}}'

# FailedMount -> reason="FailedMount"
kubectl run mount-test --image=nginx --overrides='
{"spec":{"containers":[{"name":"mount-test","image":"nginx",
"volumeMounts":[{"name":"missing","mountPath":"/data"}]}],
"volumes":[{"name":"missing","secret":{"secretName":"does-not-exist"}}]}}'
```

Confirm Kubernetes emitted them (ground truth):

```bash
kubectl get events --field-selector reason=BackOff
kubectl get events --field-selector reason=FailedScheduling
kubectl get events --field-selector reason=FailedMount
```

### 4. Confirm they reached Loki

```logql
{job="kubernetes-events", platform="<your-platform>"}
```

Each event should carry `reason`, `type`, `kind`, `namespace`, `platform` labels,
with the pod name inside the JSON line.

### 5. Confirm noise is dropped (negative test)

```
loki_process_dropped_lines_total
```

`normal_event` and `reason_not_allowlisted` counters climbing = the filter is
discarding Normal and non-allowlisted events as designed.

### Cleanup

```bash
kubectl delete pod crash-test pending-test mount-test
```

---

## Querying & alerting

### Detection (panels)

```logql
# CrashLoopBackOff (message filter isolates crash-restart from image-pull backoff)
sum by (platform, name) (
  count_over_time({job="kubernetes-events", reason="BackOff"} | json
    | message =~ `.*restarting failed container.*` [5m]))

# Pending / unschedulable
sum by (platform, name) (
  count_over_time({job="kubernetes-events", reason="FailedScheduling"} | json [5m]))

# Fleet rollup of all active failures
sum by (platform, reason) (count_over_time({job="kubernetes-events"} [15m]))

# Node-infra lens (separate from pod failures)
sum by (platform, reason, name) (
  count_over_time({job="kubernetes-events", kind="Node"} | json [15m]))
```

### Alerting - push duration into `for:`, not LogQL

Do not compute "Pending > 5m" inside LogQL. Detect *that* a failure is occurring,
and let the Grafana alert rule's `for:` clause enforce the duration:

```logql
# Alert expression, with rule `for: 5m`
sum by (platform, name) (
  count_over_time({job="kubernetes-events", reason="FailedScheduling"} | json [2m])) > 0
```

The alert fires only if `FailedScheduling` keeps occurring for 5 minutes.

> Caveat for Pending: the scheduler backs off and stops re-emitting
> `FailedScheduling` for a long-parked pod, so a pod stuck for hours can be
> silent. The `for:` approach catches sustained *onset*; it is not a guarantee
> of detecting a long-stuck pod. See [Known limitations](#known-limitations).

For CrashLoopBackOff, a short `for: 2m` is enough (the event recurs reliably).

---

## Known limitations

These are accepted trade-offs of the events-only, single-replica design.

1. **Onset, not state.** Events fire on change. A pod that has been Pending for
   hours stops producing `FailedScheduling` events once the scheduler backs off,
   and there is no "resolved" event. Good for "tell me when something breaks";
   not authoritative for "what is broken *right now*".

2. **The `>1h` gap.** The watcher is a single replica; while it is down, events
   that fire and then age out of the Kubernetes API (~1h default) are never read
   and never reach Loki. Normal restarts are seconds (helped by the
   PriorityClass + short grace period), so this only bites if the watcher is down
   for over an hour *and* a relevant event fires and expires entirely within that
   window - e.g. an extended system-pool capacity loss. Once an event reaches
   Loki it is governed by Loki retention, not Kubernetes' age-out.

3. **OOM attribution.** `OOMKilling` is node-scoped (`kind=Node`). Pod-level OOM
   visibility comes from the paired `BackOff` event, not the OOM event itself.

**If "current state" ever becomes a hard requirement** (SLOs, automated
remediation), the fix is a state source - kube-state-metrics (or an equivalent
in-house exporter) scraped into Prometheus/Mimir. That reintroduces the metrics
footprint this design avoids; treat it as a deliberate, separate decision, not a
tweak to this pipeline. To merely shrink the `>1h` gap without a state source,
run 2 replicas with Alloy clustering enabled (built-in leader election; only one
replica collects when watching all namespaces).

---

## Extending the allowlist

The allowlist lives in `configmap.yaml` → `stage.match` selector. To add a
reason:

1. Add the exact reason token to the `reason!~"..."` selector.
2. **Verify the exact string** by triggering the condition on a test cluster and
   checking `kubectl get events` - reason strings are easy to get wrong
   (e.g. `OOMKilled` is a pod *status*, `OOMKilling` is the node *event*). A typo
   is a permanent silent miss.
3. Note the event's `kind`: `Pod` reasons are pod-attributable by `name`; `Node`
   reasons are not.
4. Re-run `alloy fmt` and redeploy.

Current allowlist: `FailedScheduling`, `BackOff`, `Failed`, `FailedMount`,
`FailedAttachVolume`, `FailedCreatePodSandBox`, `NetworkNotReady`, `Preempted`,
`Evicted`, `OOMKilling`, `NodeNotReady`.

---

## Fleet rollout

- **Per-cluster value:** only `PLATFORM` differs between clusters. Everything
  else is identical.
- **Credentials:** use the Secret pattern ([Configuration](#configuration)); do
  not bake credentials into per-cluster manifests.
- **Pin the Alloy version** and keep test and fleet on the same one. Validate any
  upgrade by re-running [Verification](#verification) on one cluster first.
- **CI gate:** run `alloy fmt` (and ideally `kubectl apply --dry-run=server`) in
  the pipeline so a malformed config can't reach a cluster.
- **Cost expectation:** a healthy cluster produces near-zero event volume and a
  handful of streams; verify with
  `count by (reason, type, kind, namespace, platform) ({job="kubernetes-events"})`.

---

## Troubleshooting

| Symptom | Likely cause | Check / fix |
|---------|--------------|-------------|
| Loki empty, agent healthy, **healthy cluster** | Nothing failing → filter (correctly) dropped everything | Manufacture a failure (Verification §3); not a bug |
| Loki empty + log `unsupported protocol scheme ""` | Loki URL still a placeholder | Set real `loki.write` URL / creds |
| Loki empty + `401`/`403` in logs | Wrong Loki credentials | Fix username/token (`logs:write` scope) |
| `403 cannot list events` at startup | RBAC missing | Apply `clusterrole.yaml`; confirm SA + ClusterRoleBinding exist |
| Events present but `platform=REPLACE_VIA_PIPELINE` / empty | `PLATFORM` env not set | Set `PLATFORM`, restart; old streams age out |
| Config won't load after edit | Syntax / wrong stage token | `alloy fmt /etc/alloy/config.alloy` |
| Duplicate events in Loki | replicas > 1 without clustering, or components on a DaemonSet | Keep single replica; do not put these components on a DaemonSet |
| Pod stuck Pending for hours but no recent events | Scheduler backed off (expected) | See [Known limitations](#known-limitations) |

Useful commands:

```bash
# What the live ConfigMap actually contains:
kubectl -n monitoring get cm grafana-alloy-events-config -o jsonpath='{.data.config\.alloy}'

# Push / drop activity (port-forward the agent's metrics):
kubectl -n monitoring port-forward deploy/grafana-alloy-events 12345:12345
curl -s localhost:12345/metrics | grep -E 'loki_write|loki_process_dropped'
```
