/**
 * API Client for Logic App and GitHub Pull Request services
 *
 * IMPORTANT: This client is designed to work with Slack's hosted runtime (ROSI)
 * where Deno.env.get() is not available. Environment variables must be passed
 * through the constructor from the Slack function's env context.
 */

import { DeploymentPayload, DeploymentResult } from "../types/index.ts";
import { AppEnv, SlackEnvContext } from "./env.ts";

export class ApiClient {
  private appEnv: AppEnv;

  constructor(appEnv: AppEnv) {
    this.appEnv = appEnv;
  }

  /**
   * Fetches build information from Azure DevOps with automatic fallback to main branch
   * Returns build info and a flag indicating if fallback was used
   */
  async fetchBuildInfo(
    service: string,
    prNumber: string,
  ): Promise<{ buildId: string; commitSha: string; branchName: string; usedFallback: boolean }> {
    const defaultBuildInfo = { buildId: "1", commitSha: "1", branchName: "unknown", usedFallback: false };

    try {
      const pipelineId = await this.getAzdoPipelineId(service);
      if (!pipelineId) {
        console.warn(`Pipeline not found for ${service}. Using default build info.`);
        return defaultBuildInfo;
      }

      // Determine branch name from GitHub if PR number, otherwise use "main"
      let branchName = "main";
      if (prNumber !== "main") {
        const prBranchName = await this.getPRBranchName(prNumber);
        if (prBranchName) {
          branchName = prBranchName;
        } else {
          console.warn(`Could not fetch branch name for PR ${prNumber}, using PR number as fallback`);
          branchName = `PR-${prNumber}`;
        }
      }

      // Try to get build info for requested PR/branch
      const buildInfo = await this.getLatestSuccessfulBuild(pipelineId, prNumber);
      if (buildInfo) {
        console.log(
          `Using build info for ${service}: buildId=${buildInfo.buildId}, commit=${buildInfo.commitSha}, branch=${branchName}`,
        );
        return { buildId: buildInfo.buildId, commitSha: buildInfo.commitSha, branchName, usedFallback: false };
      }

      // If not found and not already main, fallback to main branch
      if (prNumber !== "main") {
        console.log(`No build found for ${service} on PR ${prNumber}, falling back to main branch`);
        const mainBuildInfo = await this.getLatestSuccessfulBuild(pipelineId, "main");

        if (mainBuildInfo) {
          console.log(
            `Using main branch build: buildId=${mainBuildInfo.buildId}, commit=${mainBuildInfo.commitSha}, branch=main`,
          );
          return {
            buildId: mainBuildInfo.buildId,
            commitSha: mainBuildInfo.commitSha,
            branchName: "main",
            usedFallback: true,
          };
        }
      }

      console.warn(`No successful build found for ${service} on ${prNumber} or main. Using defaults.`);
      return defaultBuildInfo;
    } catch (error) {
      console.error("Error fetching build info:", error);
      console.warn("Proceeding with default build info (buildId=1, commitSha=1)");
      return defaultBuildInfo;
    }
  }

  /**
   * Static method to create ApiClient with local .env support for development
   */
  static async createWithLocalEnv(runtimeEnv?: SlackEnvContext | Record<string, string>): Promise<ApiClient> {
    const appEnv = await AppEnv.createWithLocalEnv(runtimeEnv);
    return new ApiClient(appEnv);
  }

  /**
   * Deploy a service via the Logic App
   */
  async deployService(payload: DeploymentPayload): Promise<DeploymentResult> {
    const LOGIC_APP_URL = this.appEnv.getLogicAppUrl();

    if (!LOGIC_APP_URL) {
      return {
        success: false,
        message: "❌ Logic App URL not configured",
      };
    }

    try {
      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), 8000);

      const response = await fetch(LOGIC_APP_URL, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
        signal: controller.signal,
      });

      clearTimeout(timeout);

      const statusCode = response.status;
      const responseText = await response.text();

      if (response.ok) {
        return {
          success: true,
          message: "✅ Deployment triggered successfully!",
          statusCode,
        };
      } else {
        return {
          success: false,
          message: `❌ Failed [${statusCode}]: ${responseText}`,
          statusCode,
        };
      }
    } catch (err) {
      console.error("Deployment failed:", err);

      let message = "❌ Something went wrong. Please try again later.";

      if (err instanceof Error) {
        if (err.name === "AbortError") {
          message = "❌ Deployment timed out. Service might be unreachable.";
        } else if (err.name === "TypeError" && err.message.includes("fetch")) {
          message = "❌ Cannot reach deployment service. Check your connection or try again later.";
        }
      }

      return {
        success: false,
        message,
      };
    }
  }

  /**
   * Get branch name for a given PR number from GitHub API
   * @param prNumber - PR number
   * @returns Branch name or null if not found
   */
  async getPRBranchName(prNumber: string): Promise<string | null> {
    const GITHUB_TOKEN = this.appEnv.getGitHubToken();

    if (!GITHUB_TOKEN) {
      console.warn("⚠️ GitHub token not configured, cannot fetch PR branch name");
      return null;
    }

    try {
      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), 5000);

      const response = await fetch(`https://api.github.com/repos/Ailevate-LLC/platform/pulls/${prNumber}`, {
        headers: {
          "Authorization": `Bearer ${GITHUB_TOKEN}`,
          "Accept": "application/vnd.github.v3+json",
          "User-Agent": "Deploy2Dev-Slack-App",
        },
        signal: controller.signal,
      });

      clearTimeout(timeout);

      if (!response.ok) {
        console.error(`GitHub API error: ${response.status} - ${response.statusText}`);
        return null;
      }

      const pullRequest = await response.json();

      if (pullRequest && pullRequest.head && pullRequest.head.ref) {
        const branchName = pullRequest.head.ref;
        console.log(`Found branch name for PR #${prNumber}: ${branchName}`);
        return branchName;
      }

      console.warn(`No branch name found for PR #${prNumber}`);
      return null;
    } catch (err) {
      console.error(`Failed to fetch branch name for PR #${prNumber}:`, err);
      return null;
    }
  }

  /**
   * Fetch available PR numbers from GitHub API
   */
  async fetchPRs(): Promise<string[]> {
    const GITHUB_TOKEN = this.appEnv.getGitHubToken();

    if (!GITHUB_TOKEN) {
      console.warn("⚠️ GitHub token not configured, falling back to main");
      return ["main"];
    }

    try {
      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), 5000);

      const response = await fetch("https://api.github.com/repos/Ailevate-LLC/platform/pulls?state=open", {
        headers: {
          "Authorization": `Bearer ${GITHUB_TOKEN}`,
          "Accept": "application/vnd.github.v3+json",
          "User-Agent": "Deploy2Dev-Slack-App",
        },
        signal: controller.signal,
      });

      clearTimeout(timeout);

      if (!response.ok) {
        console.error(`GitHub API error: ${response.status} - ${response.statusText}`);
        return ["main"];
      }

      const pullRequests = await response.json();

      // Extract PR numbers and convert to strings
      const prNumbers: string[] = [];
      if (Array.isArray(pullRequests)) {
        for (const pr of pullRequests) {
          if (pr && typeof pr.number === "number") {
            prNumbers.push(String(pr.number));
          }
        }
      }

      // Always include 'main' as an option
      prNumbers.push("main");

      console.log(`Found ${prNumbers.length - 1} open PRs from GitHub`);
      return prNumbers;
    } catch (err) {
      console.error("Failed to fetch PRs from GitHub:", err);

      // Fallback to main on any error
      return ["main"];
    }
  }

  /**
   * Get Azure DevOps pipeline ID for a given service name
   * @param serviceName - Name of the service (e.g., 'service-ai-data')
   * @returns Pipeline ID or null if not found
   */
  async getAzdoPipelineId(serviceName: string): Promise<number | null> {
    const AZDO_PAT = this.appEnv.getAzdoToken();
    const org = this.appEnv.getAzdoOrg();
    const project = this.appEnv.getAzdoProject();

    if (!AZDO_PAT) {
      console.warn("⚠️ AZDO_PAT not configured, cannot fetch pipeline ID");
      return null;
    }

    try {
      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), 5000);

      const url = `https://dev.azure.com/${org}/${project}/_apis/build/definitions?name=${
        encodeURIComponent(serviceName)
      }&api-version=7.0`;

      const response = await fetch(url, {
        headers: {
          "Authorization": `Basic ${btoa(`:${AZDO_PAT}`)}`,
          "Content-Type": "application/json",
        },
        signal: controller.signal,
      });

      clearTimeout(timeout);

      if (!response.ok) {
        console.error(`Azure DevOps API error: ${response.status} - ${response.statusText}`);
        return null;
      }

      const data = await response.json();

      if (data.value && Array.isArray(data.value) && data.value.length > 0) {
        const pipelineId = data.value[0].id;
        console.log(`Found pipeline ID ${pipelineId} for service: ${serviceName}`);
        return pipelineId;
      }

      console.warn(`No pipeline found for service: ${serviceName}`);
      return null;
    } catch (err) {
      console.error(`Failed to fetch pipeline ID for ${serviceName}:`, err);
      return null;
    }
  }

  /**
   * Get the latest successful build for a given pipeline and PR
   * @param pipelineId - Azure DevOps pipeline ID
   * @param prNumber - PR number or 'main'
   * @returns Build ID and commit SHA, or null if not found
   */
  async getLatestSuccessfulBuild(
    pipelineId: number,
    prNumber: string,
  ): Promise<{ buildId: string; commitSha: string; branchName: string } | null> {
    const AZDO_PAT = this.appEnv.getAzdoToken();
    const org = this.appEnv.getAzdoOrg();
    const project = this.appEnv.getAzdoProject();

    if (!AZDO_PAT) {
      console.warn("⚠️ AZDO_PAT not configured, cannot fetch build info");
      return null;
    }

    // Determine sourceBranch based on PR number
    const sourceBranch = prNumber === "main" ? "refs/heads/main" : `refs/pull/${prNumber}/merge`;

    try {
      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), 5000);

      const url = `https://dev.azure.com/${org}/${project}/_apis/build/builds?definitions=${pipelineId}&branchName=${
        encodeURIComponent(sourceBranch)
      }&statusFilter=completed&resultFilter=succeeded&$top=1&api-version=7.0`;

      const response = await fetch(url, {
        headers: {
          "Authorization": `Basic ${btoa(`:${AZDO_PAT}`)}`,
          "Content-Type": "application/json",
        },
        signal: controller.signal,
      });

      clearTimeout(timeout);

      if (!response.ok) {
        console.error(`Azure DevOps API error: ${response.status} - ${response.statusText}`);
        return null;
      }

      const data = await response.json();

      if (data.value && Array.isArray(data.value) && data.value.length > 0) {
        const build = data.value[0];
        const buildId = String(build.id);
        const commitSha = build.sourceVersion || "";
        // Extract branch name from sourceBranch (e.g., refs/heads/main -> main, refs/pull/123/merge -> refs/pull/123/merge)
        const sourceBranchRaw = build.sourceBranch || "";
        const branchName = sourceBranchRaw.startsWith("refs/heads/")
          ? sourceBranchRaw.replace("refs/heads/", "")
          : sourceBranchRaw;

        console.log(
          `Found latest build for pipeline ${pipelineId}, PR ${prNumber}: buildId=${buildId}, commit=${commitSha}, branch=${branchName}`,
        );

        return { buildId, commitSha, branchName };
      }

      console.warn(`No successful builds found for pipeline ${pipelineId} on branch ${sourceBranch}`);
      return null;
    } catch (err) {
      console.error(`Failed to fetch latest build for pipeline ${pipelineId}:`, err);
      return null;
    }
  }
}
