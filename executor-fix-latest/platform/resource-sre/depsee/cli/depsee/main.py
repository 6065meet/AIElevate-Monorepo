import argparse
import sys
from kubernetes import config, client
from kubernetes.client.rest import ApiException
from rich.console import Console
from rich.table import Table
from rich.panel import Panel
from rich.align import Align


def fetch_annotations(namespace, name, kind):
    config.load_kube_config()
    apps_v1 = client.AppsV1Api()
    batch_v1 = client.BatchV1Api()

    kind = kind.lower()
    try:
        if kind == "deployment":
            obj = apps_v1.read_namespaced_deployment(name, namespace)
        elif kind == "statefulset":
            obj = apps_v1.read_namespaced_stateful_set(name, namespace)
        elif kind == "daemonset":
            obj = apps_v1.read_namespaced_daemon_set(name, namespace)
        elif kind == "job":
            obj = batch_v1.read_namespaced_job(name, namespace)
        elif kind == "cronjob":
            obj = batch_v1.read_namespaced_cron_job(name, namespace)
        else:
            raise ValueError(f"Unsupported kind: {kind}")
    except ApiException as e:
        Console().print(f"[red]Error fetching {kind} '{name}':[/red] {e}")
        sys.exit(1)

    return obj.metadata.annotations or {}


def get_current_context_name():
    try:
        _, current_context = config.list_kube_config_contexts()
        return current_context["name"]
    except Exception:
        return "<unknown>"


def main():
    parser = argparse.ArgumentParser(
        description="depsee: Inspect Kubernetes workload annotations (Git SHA, Build ID)"
    )
    parser.add_argument(
        "-n", "--namespace", required=True, help="Kubernetes namespace"
    )
    parser.add_argument(
        "-d", "--deployment", required=True, help="Name of the workload (Deployment, StatefulSet, etc.)"
    )
    parser.add_argument(
        "-k", "--kind", default="deployment",
        help="Resource kind: deployment (default), statefulset, job, cronjob, daemonset"
    )
    parser.add_argument(
        "--version", action="version", version="depsee 0.1.0"
    )

    args = parser.parse_args()

    annotations = fetch_annotations(args.namespace, args.deployment, args.kind)
    context_name = get_current_context_name()

    console = Console()
    console.print(f"[bold]Context:[/bold] {context_name}")
    console.print(f"[bold]Namespace:[/bold] {args.namespace}")
    console.print(f"[bold]Kind:[/bold] {args.kind}")
    console.print(f"[bold]Name:[/bold] {args.deployment}\n")

    header_text = f"Metadata Annotations: {args.deployment}"
    header = Panel(
        Align.left(header_text),
        style="bold cyan",
        width=len(header_text) + 4,  # Add some padding
        padding=(0, 1),
        expand=False
    )
    console.print(header)

    table = Table(show_header=True, header_style="bold cyan")
    table.add_column("Annotation Key", style="dim")
    table.add_column("Value")

    success = True
    for key in ["build/git-sha", "build/build-id"]:
        value = annotations.get(key)
        if value:
            table.add_row(key, value)
        else:
            table.add_row(key, "[red]<missing>[/red]")
            success = False

    console.print(table)
    sys.exit(0 if success else 1)


if __name__ == "__main__":
    main()
