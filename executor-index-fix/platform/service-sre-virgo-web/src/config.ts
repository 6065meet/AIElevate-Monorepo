/**
 * Create a new configuration.
 */
export function createConfiguration(): Config {
  return baseConfig;
}

export enum EnvironmentEnum {
  PRODUCTION = "prod",
  DEVELOPMENT = "dev",
  TEST = "test",
  STAGING = "staging",
  LOCAL = "local",
}

export const DEFAULT_CONFIG = {
  API_URL: "http://localhost:3000",
  API_VERSION_URL: "/api/v1",
  ENVIRONMENT: "local" as EnvironmentEnum,
  AUTH_TOKEN_KEY: "virgo-auth-token-key",
  ENTRA_ID: {
    TENANT_ID: "your_tenant_id",
    CLIENT_ID: "your_client_id",
    REDIRECT_URI: "http://localhost:5173/auth/callback",
    AUTHORITY: "https://login.microsoftonline.com/your_tenant_id",
  },
  TRACING: {
    SERVICE_NAME: "service-sre-virgo-web" as string,
    SERVICE_NAMESPACE: "sre" as string,
  },
} as const;

export const getEnvironment = (
  env: string | undefined
): EnvironmentEnum | undefined => {
  if (!env) return undefined;
  switch (env.toLowerCase()) {
    case "prod":
      return EnvironmentEnum.PRODUCTION;
    case "dev":
      return EnvironmentEnum.DEVELOPMENT;
    case "test":
      return EnvironmentEnum.TEST;
    case "staging":
      return EnvironmentEnum.STAGING;
    case "local":
      return EnvironmentEnum.LOCAL;
    default:
      console.warn(`Unknown environment: ${env}. using default environment.`);
      return undefined;
  }
};

/**
 * Configuration of the application.
 * Priority: Environment Variables > .env file > Default Config
 */
const baseConfig = {
  API_URL: import.meta.env.VITE_API_URL || DEFAULT_CONFIG.API_URL,
  API_VERSION_URL: import.meta.env.VITE_API_VERSION_URL || DEFAULT_CONFIG.API_VERSION_URL,
  ENVIRONMENT:
    getEnvironment(import.meta.env.VITE_NODE_ENV) || DEFAULT_CONFIG.ENVIRONMENT,
  AUTH_TOKEN_KEY: DEFAULT_CONFIG.AUTH_TOKEN_KEY,
  ENTRA_ID: {
    TENANT_ID: import.meta.env.VITE_ENTRA_TENANT_ID || DEFAULT_CONFIG.ENTRA_ID.TENANT_ID,
    CLIENT_ID: import.meta.env.VITE_ENTRA_CLIENT_ID || DEFAULT_CONFIG.ENTRA_ID.CLIENT_ID,
    REDIRECT_URI: import.meta.env.VITE_ENTRA_REDIRECT_URI || DEFAULT_CONFIG.ENTRA_ID.REDIRECT_URI,
    AUTHORITY: import.meta.env.VITE_ENTRA_AUTHORITY || 
      `https://login.microsoftonline.com/${import.meta.env.VITE_ENTRA_TENANT_ID || DEFAULT_CONFIG.ENTRA_ID.TENANT_ID}`,
  },
  tracing: {
    otelEndpoint: import.meta.env.VITE_OTEL_EXPORTER_OTLP_ENDPOINT || undefined,
    serviceName:
      import.meta.env.VITE_SERVICE_NAME || DEFAULT_CONFIG.TRACING.SERVICE_NAME,
    serviceNamespace:
      import.meta.env.VITE_SERVICE_NAMESPACE ||
      DEFAULT_CONFIG.TRACING.SERVICE_NAMESPACE,
  },
} as const;

export type Config = typeof baseConfig;

export const config = createConfiguration();
