"""Client for Deploy2Dev external integrations: GitHub, Azure DevOps, Logic App.

Ports the logic from `resource-sre/deploy-2-dev/utils/api_client.ts` to async
Python and adds repository introspection used to compute the set of services
impacted by a given pull request.
"""

from __future__ import annotations

import base64
import re
from typing import Any

import httpx
import yaml
from library_ai_logging import setup_logging

from app.core.config import settings

logger = setup_logging(settings.service_name)

GITHUB_API_BASE = "https://api.github.com"
GITHUB_REPO = "Ailevate-LLC/platform"
HTTP_TIMEOUT_SECONDS = 5.0
LOGIC_APP_TIMEOUT_SECONDS = 8.0


class Deploy2DevClient:
    """Async client for Deploy2Dev's GitHub, AzDO, and Logic App calls."""

    def __init__(
        self,
        logic_app_url: str | None = None,
        github_token: str | None = None,
        azdo_pat: str | None = None,
        azdo_org: str | None = None,
        azdo_project: str | None = None,
    ) -> None:
        self.logic_app_url = logic_app_url or settings.deploy2dev_logic_app_url
        self.github_token = github_token or settings.github_token_read_pr_token
        self.azdo_pat = azdo_pat or settings.azdo_read_pipeline_exec
        self.azdo_org = azdo_org or settings.deploy2dev_azdo_org
        self.azdo_project = azdo_project or settings.deploy2dev_azdo_project

    # ------------------------------------------------------------------
    # GitHub helpers
    # ------------------------------------------------------------------

    def _github_headers(self) -> dict[str, str]:
        return {
            "Authorization": f"Bearer {self.github_token}",
            "Accept": "application/vnd.github.v3+json",
            "User-Agent": "Virgo-Deploy2Dev",
        }

    async def fetch_open_prs(self) -> list[dict[str, Any]]:
        """Return open PRs from the platform repo as `[{number, title, branch}]`.

        Always appends the synthetic `{"number": "main", "branch": "main"}` entry.
        Returns just the synthetic main entry on any error (matches Slack fallback).
        """
        result: list[dict[str, Any]] = []
        try:
            async with httpx.AsyncClient(timeout=HTTP_TIMEOUT_SECONDS) as client:
                resp = await client.get(
                    f"{GITHUB_API_BASE}/repos/{GITHUB_REPO}/pulls",
                    headers=self._github_headers(),
                    params={"state": "open", "per_page": 100},
                )
                resp.raise_for_status()
                for pr in resp.json():
                    if isinstance(pr, dict) and isinstance(pr.get("number"), int):
                        result.append(
                            {
                                "number": str(pr["number"]),
                                "title": pr.get("title", ""),
                                "branch": (pr.get("head") or {}).get("ref", ""),
                            }
                        )
        except Exception:
            logger.warning("Failed to fetch open PRs from GitHub", exc_info=True)
        result.append({"number": "main", "title": "main branch", "branch": "main"})
        return result

    async def get_pr(self, pr_number: str) -> dict[str, Any] | None:
        """Return the full PR object from GitHub, or None on failure."""
        try:
            async with httpx.AsyncClient(timeout=HTTP_TIMEOUT_SECONDS) as client:
                resp = await client.get(
                    f"{GITHUB_API_BASE}/repos/{GITHUB_REPO}/pulls/{pr_number}",
                    headers=self._github_headers(),
                )
                if resp.status_code == 404:
                    return None
                resp.raise_for_status()
                return resp.json()
        except Exception:
            logger.warning(
                "Failed to fetch PR from GitHub", pr_number=pr_number, exc_info=True
            )
            return None

    async def is_pr_open(self, pr_number: str) -> bool:
        """Return True if the PR is currently open. `main` is always considered open."""
        if pr_number == "main":
            return True
        pr = await self.get_pr(pr_number)
        return bool(pr and pr.get("state") == "open")

    async def get_pr_branch(self, pr_number: str) -> str | None:
        """Return the head branch ref of a PR, or None on failure."""
        pr = await self.get_pr(pr_number)
        if pr and isinstance(pr.get("head"), dict):
            return pr["head"].get("ref")
        return None

    async def get_pr_files(self, pr_number: str) -> list[str]:
        """Return the list of file paths changed in a PR."""
        files: list[str] = []
        try:
            async with httpx.AsyncClient(timeout=HTTP_TIMEOUT_SECONDS) as client:
                # GitHub paginates files; cap at the first 300 to keep latency bounded.
                for page in range(1, 4):
                    resp = await client.get(
                        f"{GITHUB_API_BASE}/repos/{GITHUB_REPO}/pulls/{pr_number}/files",
                        headers=self._github_headers(),
                        params={"per_page": 100, "page": page},
                    )
                    resp.raise_for_status()
                    batch = resp.json()
                    if not isinstance(batch, list) or not batch:
                        break
                    for entry in batch:
                        if isinstance(entry, dict) and entry.get("filename"):
                            files.append(entry["filename"])
                    if len(batch) < 100:
                        break
        except Exception:
            logger.warning(
                "Failed to fetch PR files from GitHub",
                pr_number=pr_number,
                exc_info=True,
            )
        return files

    async def get_main_head_sha(self) -> str:
        """Return the current HEAD commit SHA of `main`, or '1' on failure."""
        try:
            async with httpx.AsyncClient(timeout=HTTP_TIMEOUT_SECONDS) as client:
                resp = await client.get(
                    f"{GITHUB_API_BASE}/repos/{GITHUB_REPO}/branches/main",
                    headers=self._github_headers(),
                )
                resp.raise_for_status()
                data = resp.json()
                sha = (data.get("commit") or {}).get("sha")
                if isinstance(sha, str) and sha:
                    return sha
        except Exception:
            logger.warning("Failed to fetch main HEAD sha from GitHub", exc_info=True)
        return "1"

    async def list_service_directories(self) -> list[str]:
        """Return top-level `service-*` directory names in the platform repo."""
        services: list[str] = []
        try:
            async with httpx.AsyncClient(timeout=HTTP_TIMEOUT_SECONDS) as client:
                resp = await client.get(
                    f"{GITHUB_API_BASE}/repos/{GITHUB_REPO}/contents/",
                    headers=self._github_headers(),
                )
                resp.raise_for_status()
                for entry in resp.json():
                    if (
                        isinstance(entry, dict)
                        and entry.get("type") == "dir"
                        and isinstance(entry.get("name"), str)
                        and entry["name"].startswith("service-")
                    ):
                        services.append(entry["name"])
        except Exception:
            logger.warning("Failed to list service directories", exc_info=True)
        services.sort()
        return services

    async def fetch_service_ci_yaml(self, service: str) -> dict[str, Any] | None:
        """Fetch and parse `<service>/<service>.ci.yaml` from main, or None."""
        path = f"{service}/{service}.ci.yaml"
        try:
            async with httpx.AsyncClient(timeout=HTTP_TIMEOUT_SECONDS) as client:
                resp = await client.get(
                    f"{GITHUB_API_BASE}/repos/{GITHUB_REPO}/contents/{path}",
                    headers=self._github_headers(),
                )
                if resp.status_code == 404:
                    return None
                resp.raise_for_status()
                payload = resp.json()
                content_b64 = payload.get("content", "")
                if not content_b64:
                    return None
                decoded = base64.b64decode(content_b64).decode("utf-8", errors="ignore")
                return yaml.safe_load(decoded)
        except Exception:
            logger.warning(
                "Failed to fetch ci.yaml for service",
                service=service,
                path=path,
                exc_info=True,
            )
            return None

    async def discover_services_with_triggers(self) -> dict[str, list[str]]:
        """Return `{service_name: [trigger_paths]}` parsed from each service's ci.yaml.

        A service whose ci.yaml is missing or unparseable is omitted.
        """
        services = await self.list_service_directories()
        trigger_map: dict[str, list[str]] = {}
        for service in services:
            ci = await self.fetch_service_ci_yaml(service)
            if not isinstance(ci, dict):
                continue
            paths = _extract_pr_trigger_paths(ci)
            if paths:
                trigger_map[service] = paths
        return trigger_map

    # ------------------------------------------------------------------
    # Azure DevOps helpers
    # ------------------------------------------------------------------

    def _azdo_headers(self) -> dict[str, str]:
        token = base64.b64encode(f":{self.azdo_pat}".encode()).decode()
        return {
            "Authorization": f"Basic {token}",
            "Content-Type": "application/json",
        }

    async def get_azdo_pipeline_id(self, service: str) -> int | None:
        """Resolve the Azure DevOps pipeline definition ID for a service name."""
        if not self.azdo_pat:
            return None
        url = (
            f"https://dev.azure.com/{self.azdo_org}/{self.azdo_project}"
            f"/_apis/build/definitions"
        )
        try:
            async with httpx.AsyncClient(timeout=HTTP_TIMEOUT_SECONDS) as client:
                resp = await client.get(
                    url,
                    headers=self._azdo_headers(),
                    params={"name": service, "api-version": "7.0"},
                )
                if resp.status_code >= 400:
                    logger.warning(
                        "AzDO pipeline lookup returned error status",
                        service=service,
                        url=url,
                        status_code=resp.status_code,
                        body=(resp.text or "")[:500],
                    )
                    return None
                data = resp.json()
                values = data.get("value") or []
                if values:
                    return int(values[0].get("id"))
                logger.info(
                    "AzDO pipeline lookup returned no definitions",
                    service=service,
                    url=url,
                )
        except Exception:
            logger.warning(
                "Failed to fetch AzDO pipeline id",
                service=service,
                url=url,
                exc_info=True,
            )
        return None

    async def get_latest_successful_build(
        self, pipeline_id: int, pr_number: str
    ) -> dict[str, str] | None:
        """Return `{build_id, commit_sha, branch_name}` for the latest succeeded run."""
        if not self.azdo_pat:
            return None
        source_branch = (
            "refs/heads/main" if pr_number == "main" else f"refs/pull/{pr_number}/merge"
        )
        try:
            url = (
                f"https://dev.azure.com/{self.azdo_org}/{self.azdo_project}"
                f"/_apis/build/builds"
            )
            async with httpx.AsyncClient(timeout=HTTP_TIMEOUT_SECONDS) as client:
                resp = await client.get(
                    url,
                    headers=self._azdo_headers(),
                    params={
                        "definitions": pipeline_id,
                        "branchName": source_branch,
                        "statusFilter": "completed",
                        "resultFilter": "succeeded",
                        "$top": 1,
                        "api-version": "7.0",
                    },
                )
                resp.raise_for_status()
                data = resp.json()
                values = data.get("value") or []
                if not values:
                    return None
                build = values[0]
                raw_branch = build.get("sourceBranch") or ""
                branch_name = (
                    raw_branch.removeprefix("refs/heads/")
                    if raw_branch.startswith("refs/heads/")
                    else raw_branch
                )
                pipeline_run_url = ""
                links = build.get("_links") or {}
                web = links.get("web") if isinstance(links, dict) else None
                if isinstance(web, dict):
                    pipeline_run_url = web.get("href", "")
                return {
                    "build_id": str(build.get("id", "")),
                    "commit_sha": build.get("sourceVersion") or "",
                    "branch_name": branch_name,
                    "pipeline_run_url": pipeline_run_url,
                }
        except Exception:
            logger.warning(
                "Failed to fetch latest successful AzDO build",
                pipeline_id=pipeline_id,
                pr_number=pr_number,
                exc_info=True,
            )
        return None

    async def fetch_build_info(self, service: str, pr_number: str) -> dict[str, Any]:
        """Resolve build info for `service`@`pr_number` with main-branch fallback.

        Returns a dict with `build_id`, `commit_sha`, `branch_name`, `pipeline_run_url`,
        `used_fallback`, and `resolution`. `resolution` is one of:

        - ``"pr_build"`` — found a successful build for the PR's merge ref.
        - ``"main_fallback"`` — no PR build, but found a successful main build.
        - ``"no_pipeline"`` — no AzDO pipeline definition matches the service name.
        - ``"no_build"`` — pipeline exists but no successful build on PR or main.

        When no successful build is found we still resolve a real branch ref (the
        PR's source branch via GitHub, or `main`) so the downstream Logic App /
        Azure DevOps pipeline does not get fed an invalid `refs/heads/unknown`
        reference (causes a 502 from the LA). `used_fallback` is True for any
        resolution other than ``"pr_build"`` (kept for backwards compatibility).
        """
        # Resolve the best-effort branch name up front so every fallback path
        # returns a valid git ref instead of the literal string "unknown".
        # If the PR source branch cannot be resolved, keep the known-good
        # fallback branch `main` instead of synthesizing a non-existent branch
        # name like `PR-123`.
        branch_name = "main"
        if pr_number != "main":
            pr_branch = await self.get_pr_branch(pr_number)
            if pr_branch:
                branch_name = pr_branch

        defaults: dict[str, Any] = {
            "build_id": "1",
            "commit_sha": "1",
            "branch_name": branch_name,
            "pipeline_run_url": "",
            "used_fallback": True,
            "resolution": "no_pipeline",
        }

        pipeline_id = await self.get_azdo_pipeline_id(service)
        if not pipeline_id:
            return defaults

        build = await self.get_latest_successful_build(pipeline_id, pr_number)
        if build:
            return {
                "build_id": build["build_id"],
                "commit_sha": build["commit_sha"],
                "branch_name": branch_name,
                "pipeline_run_url": build.get("pipeline_run_url", ""),
                "used_fallback": False,
                "resolution": "pr_build",
            }

        if pr_number != "main":
            main_build = await self.get_latest_successful_build(pipeline_id, "main")
            if main_build:
                return {
                    "build_id": main_build["build_id"],
                    "commit_sha": main_build["commit_sha"],
                    "branch_name": "main",
                    "pipeline_run_url": main_build.get("pipeline_run_url", ""),
                    "used_fallback": True,
                    "resolution": "main_fallback",
                }

        return {**defaults, "resolution": "no_build"}

    # ------------------------------------------------------------------
    # Logic App
    # ------------------------------------------------------------------

    async def trigger_logic_app(
        self, payload: dict[str, Any]
    ) -> tuple[int, str, str | None]:
        """POST `payload` to the Logic App.

        Returns `(status_code, response_body, error_message)`. `error_message` is
        non-None on transport / timeout failures. Status codes outside 2xx are
        not raised; the caller decides how to interpret them.
        """
        if not self.logic_app_url:
            return 0, "", "Logic App URL not configured"
        try:
            async with httpx.AsyncClient(timeout=LOGIC_APP_TIMEOUT_SECONDS) as client:
                resp = await client.post(self.logic_app_url, json=payload)
                body = resp.text or ""
                if len(body) > 4000:
                    body = body[:4000]
                return resp.status_code, body, None
        except httpx.TimeoutException:
            return 0, "", "Logic App request timed out"
        except Exception as exc:
            logger.error("Logic App call failed", exc_info=True)
            return 0, "", f"Logic App call failed: {exc}"


# ----------------------------------------------------------------------
# Pure helpers
# ----------------------------------------------------------------------

_PATH_NORMALIZE_RE = re.compile(r"^/+")


def _normalize_trigger_path(raw: Any) -> str | None:
    """Normalize an Azure DevOps `paths.include` entry to a comparable prefix."""
    if not isinstance(raw, str):
        return None
    cleaned = _PATH_NORMALIZE_RE.sub("", raw.strip())
    return cleaned or None


def _extract_pr_trigger_paths(ci_yaml: dict[str, Any]) -> list[str]:
    """Pull the `pr.paths.include` list out of an AzDO ci.yaml dict."""
    pr_section = ci_yaml.get("pr")
    if not isinstance(pr_section, dict):
        return []
    paths = pr_section.get("paths")
    if not isinstance(paths, dict):
        return []
    raw_include = paths.get("include") or []
    if not isinstance(raw_include, list):
        return []
    out: list[str] = []
    for entry in raw_include:
        norm = _normalize_trigger_path(entry)
        if norm:
            out.append(norm)
    return out


def compute_impacted_services(
    pr_files: list[str],
    trigger_map: dict[str, list[str]],
) -> list[str]:
    """Return the sorted list of services impacted by a PR's file changes.

    A service is impacted when at least one of its `pr.paths.include` entries is
    a path prefix of one of the PR's changed files. Comparison is path-segment
    aware so `library-python-common` does not falsely match `library-python-common-foo`.
    """
    if not pr_files or not trigger_map:
        return []
    normalized_files = [
        _PATH_NORMALIZE_RE.sub("", f.strip()) for f in pr_files if isinstance(f, str)
    ]
    normalized_files = [f for f in normalized_files if f]

    impacted: set[str] = set()
    for service, prefixes in trigger_map.items():
        for prefix in prefixes:
            if _any_file_under(normalized_files, prefix):
                impacted.add(service)
                break
    return sorted(impacted)


def _any_file_under(files: list[str], prefix: str) -> bool:
    """Return True if any file path is equal to or a descendant of `prefix`."""
    return any(f == prefix or f.startswith(prefix + "/") for f in files)


# ----------------------------------------------------------------------
# Dependency injection
# ----------------------------------------------------------------------

_singleton: Deploy2DevClient | None = None


def get_deploy2dev_client() -> Deploy2DevClient:
    """FastAPI dependency returning a singleton Deploy2DevClient."""
    global _singleton
    if _singleton is None:
        _singleton = Deploy2DevClient()
    return _singleton
