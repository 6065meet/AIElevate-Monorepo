/**
 * Environment Management Utilities
 *
 * Handles environment variable access for both Slack ROSI runtime and local development.
 * This module provides a consistent interface for accessing environment variables regardless
 * of the deployment environment.
 */

// Type for Slack function environment context
export interface SlackEnvContext {
  get(key: string): string | undefined;
}

// Type for globalThis with optional Deno
interface GlobalWithDeno {
  Deno?: {
    env?: {
      get?(key: string): string | undefined;
    };
    readTextFile?(path: string): Promise<string>;
  };
}

/**
 * Environment manager that handles both ROSI and local development scenarios
 */
export class EnvManager {
  private env: SlackEnvContext;

  constructor(env: SlackEnvContext | Record<string, string> = {}) {
    // Use provided env context from Slack function
    // In ROSI, these come from the env parameter: new EnvManager(env)
    // Fallback for testing with a basic object that has a get method
    if (env && typeof env.get === "function") {
      this.env = env as SlackEnvContext;
    } else {
      // Create a basic env wrapper that supports both direct values and .env loading
      this.env = {
        get: (key: string) => {
          // First try the provided env object
          const directValue = (env as Record<string, string>)[key];
          if (directValue) return directValue;

          // For local development, try to read from Deno.env (if .env is loaded)
          try {
            const denoEnvValue = (globalThis as GlobalWithDeno).Deno?.env?.get?.(key);
            if (denoEnvValue) return denoEnvValue;
          } catch {
            // Ignore errors (expected in ROSI)
          }

          return undefined;
        },
      };
    }
  }

  /**
   * Get environment variable from the context
   */
  get(key: string): string | undefined {
    return this.env.get(key);
  }

  /**
   * Get environment variable with fallback
   */
  getWithFallback(key: string, fallback: string): string {
    return this.env.get(key) || fallback;
  }

  /**
   * Get required environment variable (throws if not found)
   */
  getRequired(key: string): string {
    const value = this.env.get(key);
    if (!value) {
      throw new Error(`Required environment variable ${key} is not set`);
    }
    return value;
  }

  /**
   * Static method to create EnvManager with local .env support for development
   */
  static async createWithLocalEnv(runtimeEnv?: SlackEnvContext | Record<string, string>): Promise<EnvManager> {
    // If we have ROSI env context, use it directly
    if (runtimeEnv && typeof runtimeEnv.get === "function") {
      return new EnvManager(runtimeEnv);
    }

    // For local development, try to load .env file
    const localEnv: Record<string, string> = {};

    try {
      // Try to read .env file (only works locally)
      const envContent = await (globalThis as GlobalWithDeno).Deno?.readTextFile?.(".env");
      if (envContent) {
        for (const line of envContent.split("\n")) {
          const trimmed = line.trim();

          // Skip comments and empty lines
          if (!trimmed || trimmed.startsWith("#")) continue;

          const [key, ...valueParts] = trimmed.split("=");
          if (key && valueParts.length > 0) {
            localEnv[key.trim()] = valueParts.join("=").trim();
          }
        }
        console.log("Loaded local .env file for development");
      }
    } catch {
      // This is expected in ROSI environment where file system access is restricted
      console.log("Running in ROSI environment (no .env file access)");
    }

    // Merge runtime env with local env (runtime env takes precedence)
    const mergedEnv = { ...localEnv, ...(runtimeEnv || {}) };
    return new EnvManager(mergedEnv);
  }
}

/**
 * Application-specific environment variable accessors
 */
export class AppEnv {
  private envManager: EnvManager;

  constructor(envManager: EnvManager) {
    this.envManager = envManager;
  }

  /**
   * Get the Logic App URL from environment
   */
  getLogicAppUrl(): string | null {
    const url = this.envManager.get("LOGIC_APP_URL");

    if (!url) {
      return null;
    }

    return url;
  }

  /**
   * Get the GitHub token from environment
   */
  getGitHubToken(): string | null {
    const token = this.envManager.get("GITHUB_TOKEN_PLATFORM_REPO");

    if (!token) {
      console.error("❌ GITHUB_TOKEN_PLATFORM_REPO environment variable not found");
      return null;
    }

    return token;
  }

  /**
   * Get the Azure DevOps PAT from environment
   */
  getAzdoToken(): string | null {
    const token = this.envManager.get("AZDO_PAT");

    if (!token) {
      console.error("❌ AZDO_PAT environment variable not found");
      return null;
    }

    return token;
  }

  /**
   * Get the Azure DevOps organization from environment
   * Defaults to 'ailevate' if not specified
   */
  getAzdoOrg(): string {
    return this.envManager.getWithFallback("AZDO_ORG", "ailevate");
  }

  /**
   * Get the Azure DevOps project from environment
   * Defaults to 'Platform' if not specified
   */
  getAzdoProject(): string {
    return this.envManager.getWithFallback("AZDO_PROJECT", "Platform");
  }

  /**
   * Create AppEnv with local .env support for development
   */
  static async createWithLocalEnv(runtimeEnv?: SlackEnvContext | Record<string, string>): Promise<AppEnv> {
    const envManager = await EnvManager.createWithLocalEnv(runtimeEnv);
    return new AppEnv(envManager);
  }
}
