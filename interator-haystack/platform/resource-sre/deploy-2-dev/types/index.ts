/**
 * Deploy2Dev Slack App Type Definitions
 */

export interface DeploymentPayload {
  service: string;
  prNumber: string;
  who: string;
  buildId?: string;
  commitSha?: string;
  branchName?: string;
}

export interface ServiceInfo {
  name: string;
  displayName?: string;
}

export interface PRInfo {
  number: string;
  displayName?: string;
}

export interface DeploymentResult {
  success: boolean;
  message: string;
  statusCode?: number;
}

export interface ErrorResponse {
  error: string;
  details?: string;
}

export interface SlackUserInfo {
  id: string;
  username: string;
  email?: string;
}

export interface DeploymentContext {
  user: SlackUserInfo;
  channel?: string;
  timestamp?: string;
}
