/**
 * Azure Table Storage Client
 *
 * Handles queries to Azure Storage Account Tables for build tracking information.
 * Supports querying AilevateEnvironments, AilevateServices, and AilevateBuildPerEnvironment tables.
 */

import { AzureClientConfig, AzureTableResponse, Build, BuildInfo, Environment, Service } from "../types/index.ts";
import { AppEnv, SlackEnvContext } from "./env.ts";

export class AzureTableClient {
  private config: AzureClientConfig;

  constructor(config: AzureClientConfig) {
    this.config = config;
  }

  /**
   * Static factory method to create client with environment variables
   */
  static async createWithLocalEnv(runtimeEnv?: SlackEnvContext | Record<string, string>): Promise<AzureTableClient> {
    const appEnv = await AppEnv.createWithLocalEnv(runtimeEnv);

    const config: AzureClientConfig = {
      storageAccountName: appEnv.getStorageAccountName(),
      sasTokenEnvironments: appEnv.getSasTokenEnvironments(),
      sasTokenServices: appEnv.getSasTokenServices(),
      sasTokenBuilds: appEnv.getSasTokenBuilds(),
    };

    return new AzureTableClient(config);
  }

  /**
   * Query an Azure Table Storage table with optional filter
   */
  private async queryTable<T>(
    tableName: string,
    sasToken: string,
    filter?: string,
  ): Promise<T[]> {
    const baseUri = `https://${this.config.storageAccountName}.table.core.windows.net/${tableName}`;

    let uri = baseUri;
    if (filter) {
      const encodedFilter = encodeURIComponent(filter);
      uri += `()?$filter=${encodedFilter}&${sasToken}`;
    } else {
      uri += `?${sasToken}`;
    }

    try {
      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), 10000); // 10 second timeout

      const response = await fetch(uri, {
        method: "GET",
        headers: {
          "Accept": "application/json;odata=nometadata",
        },
        signal: controller.signal,
      });

      clearTimeout(timeout);

      if (!response.ok) {
        throw new Error(`Azure Table query failed: ${response.status} - ${response.statusText}`);
      }

      const data: AzureTableResponse<T> = await response.json();
      return data.value || [];
    } catch (err) {
      console.error(`Error querying table ${tableName}:`, err);

      if (err instanceof Error) {
        if (err.name === "AbortError") {
          throw new Error(`Query to ${tableName} timed out`);
        }
        throw new Error(`Failed to query ${tableName}: ${err.message}`);
      }

      throw new Error(`Failed to query ${tableName}: Unknown error`);
    }
  }

  /**
   * Fetch all environments from AilevateEnvironments table
   */
  async fetchEnvironments(): Promise<Environment[]> {
    return await this.queryTable<Environment>(
      "AilevateEnvironments",
      this.config.sasTokenEnvironments,
    );
  }

  /**
   * Fetch all services from AilevateServices table
   */
  async fetchServices(): Promise<Service[]> {
    return await this.queryTable<Service>(
      "AilevateServices",
      this.config.sasTokenServices,
    );
  }

  /**
   * Fetch all builds from AilevateBuildPerEnvironment table
   */
  async fetchBuilds(): Promise<Build[]> {
    return await this.queryTable<Build>(
      "AilevateBuildPerEnvironment",
      this.config.sasTokenBuilds,
    );
  }

  /**
   * Fetch builds for a specific environment
   */
  async fetchBuildsByEnvironment(environmentPartitionKey: string): Promise<Build[]> {
    const filter = `Environment eq '${environmentPartitionKey}'`;
    return await this.queryTable<Build>(
      "AilevateBuildPerEnvironment",
      this.config.sasTokenBuilds,
      filter,
    );
  }

  /**
   * Aggregate build information with environment and service names
   */
  async getBuildInfos(environmentFilter?: string): Promise<BuildInfo[]> {
    try {
      // Fetch all data in parallel
      const [environments, services, builds] = await Promise.all([
        this.fetchEnvironments(),
        this.fetchServices(),
        this.fetchBuilds(),
      ]);

      // Create lookup maps for quick access
      const envMap = new Map<string, string>();
      for (const env of environments) {
        envMap.set(env.PartitionKey, env.Name);
      }

      const serviceMap = new Map<string, string>();
      for (const service of services) {
        serviceMap.set(service.PartitionKey, service.Name);
      }

      // Filter environments if specified
      const filteredEnvironments = environmentFilter
        ? environments.filter((env) => env.Name.toLowerCase() === environmentFilter.toLowerCase())
        : environments;

      // Build the result array
      const buildInfos: BuildInfo[] = [];

      for (const env of filteredEnvironments) {
        for (const service of services) {
          // Find matching build
          const build = builds.find(
            (b) => b.Environment === env.PartitionKey && b.Service === service.PartitionKey,
          );

          buildInfos.push({
            environmentName: env.Name,
            serviceName: service.Name,
            buildId: build?.Build || null,
            commitSha: build?.Commit || null,
            prNumber: build?.PullRequest || null,
          });
        }
      }

      return buildInfos;
    } catch (err) {
      console.error("Error aggregating build information:", err);
      throw err;
    }
  }
}
