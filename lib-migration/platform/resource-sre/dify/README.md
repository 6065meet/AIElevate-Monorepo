# dify Kubernetes Manifests

This folder contains the Kubernetes manifests used to deploy the [Dify](https://github.com/langgenius/dify) platform in our environment.

Dify is an open-source LLM app development platform. While it provides Docker-based deployment, it does **not provide official Kubernetes manifests**.
This repository fills that gap with a clean, maintainable, production-ready K8S setup adjusted to our needs.

---

## 📁 Directory Structure

The manifests are split into **infrastructure** (SRE-managed) and **services** (Dev-managed):

    dify/
    ├── infrastructure/         # SRE-owned: storage, RBAC, ConfigMaps, Secrets
    │   ├── postgres-pvc.yaml
    │   ├── redis-pvc.yaml
    │   ├── weaviate-pvc.yaml
    │   ├── plugin-daemon-pvc.yaml
    │   ├── dify-nginx-config.yaml
    │   ├── ssrf-proxy-config.yaml
    │   ├── ssrf-proxy-entrypoint.yaml
    │   └── ... (RBAC, Secrets, etc.)
    │
    ├── services/               # Dev-owned: Deployments, StatefulSets, Services
    │   ├── api.yaml
    │   ├── worker.yaml
    │   ├── redis.yaml
    │   ├── postgres.yaml
    │   ├── plugin-daemon.yaml
    │   ├── weaviate.yaml
    │   ├── nginx.yaml
    │   ├── ssrf.yaml
    │   ├── sandbox.yaml
    │   └── web.yaml


## 🚀 Deployment Workflow

### 🛠️ First-time Infrastructure Setup (SRE responsibility)

    kubectl apply -f infrastructure


### 🧑‍💻 Day-to-Day Service Updates (Dev responsibility)

Using [Deploy2Dev](https://ailevate.atlassian.net/wiki/spaces/eng/pages/204701698/Deploy+2+Dev+Platform) tool

You can bump images, update env vars, tweak probes, etc.  
Infra changes (PVCs, RBAC, Secrets) must be handled separately and with care.


## 🔐 Responsibilities Breakdown

| Area                      | Folder              | Owner         |
|---------------------------|---------------------|---------------|
| Persistent Volume Claims  | `infrastructure/`   | SRE Team      |
| RBAC (Roles, Bindings)    | `infrastructure/`   | SRE Team      |
| Shared Secrets / Configs  | `infrastructure/`   | SRE Team      |
| Deployments, Services     | `services/`         | Dev Team      |


## 🧭 Staying In Sync with Upstream

This setup is **opinionated** and customized for our cluster, but it tracks [Dify upstream](https://github.com/langgenius/dify) closely.

Please remember:
- The `dify/` folder is *just* Kubernetes orchestration.
- The actual Dify application source code and its fast-moving changes live in their [GitHub repo](https://github.com/langgenius/dify/tree/main).
- You’ll need to check their changelog/releases to stay on top of:
  - Breaking changes in container images
  - Required new env vars
  - API changes or module shifts

We aim to **keep our manifests aligned** with upstream as much as possible — but validation and compatibility checks are on us as users.


## 🌱 Future Enhancements

- GitOps tooling (ArgoCD, FluxCD, Kustomize)
- RBAC scope tightening
- HTTPS in nginx
- Backup/restore automation (DB, vector store)
- Environment overlays (dev/stage/prod)


## 🙌 Contributing

- ✅ **Dev changes**: update anything in `services/`
- ❌ **Infra changes**: coordinate with SRE before editing `infrastructure/`
- Always test changes with:

    kubectl apply --dry-run=client -f <file>.yaml
