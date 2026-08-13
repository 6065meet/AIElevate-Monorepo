/**
 * TypeScript type definitions for DepSee Slackbot
 */

/**
 * Azure Table Storage entity base properties
 */
export interface AzureTableEntity {
  PartitionKey: string;
  RowKey: string;
  Timestamp?: string;
  [key: string]: string | undefined;
}

/**
 * Response from Azure Table Storage API
 */
export interface AzureTableResponse<T> {
  value: T[];
}

/**
 * Environment entity from AilevateEnvironments table
 */
export interface Environment extends AzureTableEntity {
  Name: string;
}

/**
 * Service entity from AilevateServices table
 */
export interface Service extends AzureTableEntity {
  Name: string;
}

/**
 * Build entity from AilevateBuildPerEnvironment table
 */
export interface Build extends AzureTableEntity {
  Environment: string; // Environment PartitionKey
  Service: string; // Service PartitionKey
  Build: string; // Build ID
  Commit: string; // Commit SHA
  PullRequest: string; // PR number or "Unknown"
}

/**
 * Aggregated build information for display
 */
export interface BuildInfo {
  environmentName: string;
  serviceName: string;
  buildId: string | null;
  commitSha: string | null;
  prNumber: string | null;
}

/**
 * Azure client configuration
 */
export interface AzureClientConfig {
  storageAccountName: string;
  sasTokenEnvironments: string;
  sasTokenServices: string;
  sasTokenBuilds: string;
}

/**
 * Result from list builds operation
 */
export interface ListBuildsResult {
  success: boolean;
  message: string;
  buildInfos?: BuildInfo[];
}
