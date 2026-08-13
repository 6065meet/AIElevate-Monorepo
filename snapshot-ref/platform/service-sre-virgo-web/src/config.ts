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
 * Runtime config injected by docker/env.sh at container startup.
 * In local dev this will be undefined (config.js 404s silently).
 */
const runtimeConfig =
  ((window as any).__VIRGO_CONFIG__ as Record<string, string> | undefined) ?? {};

/**
 * Configuration of the application.
 * Priority: Runtime (K8s env) > Build-time (Vite env) > Default Config
 */
const baseConfig = {
  API_URL:
    runtimeConfig.VITE_API_URL ||
    import.meta.env.VITE_API_URL ||
    DEFAULT_CONFIG.API_URL,
  API_VERSION_URL:
    runtimeConfig.VITE_API_VERSION_URL ||
    import.meta.env.VITE_API_VERSION_URL ||
    DEFAULT_CONFIG.API_VERSION_URL,
  ENVIRONMENT:
    getEnvironment(runtimeConfig.VITE_NODE_ENV) ||
    getEnvironment(import.meta.env.VITE_NODE_ENV) ||
    DEFAULT_CONFIG.ENVIRONMENT,
  AUTH_TOKEN_KEY: DEFAULT_CONFIG.AUTH_TOKEN_KEY,
  tracing: {
    otelEndpoint:
      runtimeConfig.VITE_OTEL_EXPORTER_OTLP_ENDPOINT ||
      import.meta.env.VITE_OTEL_EXPORTER_OTLP_ENDPOINT ||
      undefined,
    serviceName:
      runtimeConfig.VITE_SERVICE_NAME ||
      import.meta.env.VITE_SERVICE_NAME ||
      DEFAULT_CONFIG.TRACING.SERVICE_NAME,
    serviceNamespace:
      runtimeConfig.VITE_SERVICE_NAMESPACE ||
      import.meta.env.VITE_SERVICE_NAMESPACE ||
      DEFAULT_CONFIG.TRACING.SERVICE_NAMESPACE,
  },
} as const;

export type Config = typeof baseConfig;

export const config = createConfiguration();
