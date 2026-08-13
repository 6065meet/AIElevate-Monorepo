# 🔍 depsee CLI

A short, punchy CLI tool to inspect Kubernetes workloads and reveal Git SHA & Build ID annotations.


## 🚀 Features

- Reads `build/git-sha` and `build/build-id` annotations from Kubernetes Deployments  
- Works across environments and OSes via kubeconfig context  
- Colorized terminal output using Rich  


## 📦 Installation

### Option 1: pipx (recommended)
From inside depsee-cli/, run:
```
pipx install .
```

### Option 2: Name it
Whatever Python woodoo you prefer

## 🛠 Usage

```
# Using full flags (default kind is deployment, no need to specify if you query Deployment)
depsee --namespace ai --deployment service-ai-llm

# Using short flags (kind defaults to deployment)
depsee -n front -d service-ux-client-webapp

# Specifying kind with short flag
depsee -n ai -d something -k statefulset

# Checking a cronjob
depsee -n ai --d service-ai-executor -k cronjob
```

## ⚙️ Options

| Flag             | Description                                                      | Required | Default    |
|------------------|------------------------------------------------------------------|----------|------------|
| `-n`, `--namespace`   | Kubernetes namespace                                              | Yes      | —          |
| `-d`, `--deployment`  | Name of the workload (Deployment, StatefulSet, etc.)              | Yes      | —          |
| `-k`, `--kind`        | Resource kind: deployment, statefulset, job, cronjob, daemonset   | No       | deployment |
| `--version`           | Show CLI version                                                  | No       | —          |
| `--help`              | Show Help                                                         | No       | —          |


## 🔐 Assumptions

- CI/CD injects Git SHA and Build ID as annotations  
- You are on the right `kubeconfig` context and have acces to the cluster


## 🧪 Roadmap Ideas

- ReplicaSet fallback  
- SRE DB integration  
- Auto-update support

## 🤝 Contributing

Pull requests and issues are welcome.
