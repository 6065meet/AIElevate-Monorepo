/**
 * All valid AKV (Azure Key Vault) secret keys used across the platform.
 * Use this enum instead of raw strings for type safety and discoverability.
 */
export const AkvKey = {
  EsAdminEmail: 'es-admin-email',
  EsHttpCa: 'es-http-ca',
  EsPassword: 'es-password',
  EsUrl: 'es-url',
  EsUser: 'es-user',
  KeyVaultName: 'key-vault-name',
  EntraClientId: 'entra-client-id',
  EntraClientSecret: 'entra-client-secret',
  EntraTenantId: 'entra-tenant-id',
  PlatformAksEgressIp: 'platform-aks-egress-ip',
  PolicyBotApiKey: 'policy-bot-api-key',
  PostgresHost: 'postgres-host',
  PostgresPassword: 'postgres-password',
  PostgresPort: 'postgres-port',
  PostgresUser: 'postgres-user',
  RedisPassword: 'redis-password',
  SamlSpPrivateKey: 'saml-sp-private-key'
} as const

export type AkvKey = (typeof AkvKey)[keyof typeof AkvKey]
