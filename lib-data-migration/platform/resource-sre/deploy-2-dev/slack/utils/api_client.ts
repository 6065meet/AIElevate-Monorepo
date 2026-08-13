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
}
