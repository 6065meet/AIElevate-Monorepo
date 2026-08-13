import type { Express } from 'express'
import { createApp } from '@/api/app/createApp'
import type { LocalAkvConfig } from '@/api/config'
import { InMemorySecretRepository } from '@/api/repositories/InMemorySecretRepository'
import type { SecretRepository } from '@/api/repositories/SecretRepository'
import { SecretService } from '@/api/services/SecretService'

/**
 * Logger contract used by integration tests.
 */
type Logger = {
  info: (params: {
    message: string
    metadata?: Record<string, unknown>
  }) => void
  error: (params: {
    message: string
    metadata?: Record<string, unknown>
  }) => void
}

/**
 * Test environment container for API integration tests.
 */
export type TestEnvironment = {
  app: Express
  config: LocalAkvConfig
  logger: Logger
  repository: SecretRepository
  secretService: SecretService
}

/**
 * Creates an API test environment with overridable dependencies.
 */
export function createTestEnvironment(params?: {
  config?: Partial<LocalAkvConfig>
  logger?: Logger
  repository?: SecretRepository
}): TestEnvironment {
  const configOverrides = params?.config

  const config: LocalAkvConfig = {
    host: configOverrides?.host ?? '127.0.0.1',
    port: configOverrides?.port ?? 0,
    storage: configOverrides?.storage ?? 'memory',
    dataFile: configOverrides?.dataFile ?? '.data/test-secrets.json',
    logLevel: configOverrides?.logLevel ?? 'error',
    seedSecrets: configOverrides?.seedSecrets ?? {},
    seedStrategy: configOverrides?.seedStrategy ?? 'if-missing'
  }

  const logger: Logger =
    params?.logger ||
    ({
      info: () => {},
      error: () => {}
    } as const)

  const repository = params?.repository || new InMemorySecretRepository()
  const secretService = new SecretService(repository)
  const app = createApp({ config, secretService, logger })

  return {
    app,
    config,
    logger,
    repository,
    secretService
  }
}
