import { createApp } from '@/api/app/createApp'
import { getConfig } from '@/api/config'
import { FileSecretRepository } from '@/api/repositories/FileSecretRepository'
import { InMemorySecretRepository } from '@/api/repositories/InMemorySecretRepository'
import { SecretService } from '@/api/services/SecretService'
import { seedSecretsFromConfig } from '@/api/startup/seedSecretsFromConfig'

/**
 * Service runtime configuration.
 */
const config = getConfig()

/**
 * Console-backed logger for local runtime.
 */
const logger = {
  info: (params: { message: string; metadata?: Record<string, unknown> }) => {
    console.log(`[INFO] ${params.message}`, params.metadata || {})
  },
  error: (params: { message: string; metadata?: Record<string, unknown> }) => {
    console.error(`[ERROR] ${params.message}`, params.metadata || {})
  }
}

/**
 * Selected secret repository implementation.
 */
const repository =
  config.storage === 'memory'
    ? new InMemorySecretRepository()
    : new FileSecretRepository(config.dataFile)

const secretService = new SecretService(repository)

/**
 * Configured Express application instance.
 */
const app = createApp({ config, secretService, logger })

/**
 * Starts the service after optional secret seeding.
 */
async function startService() {
  await seedSecretsFromConfig({
    config,
    secretService,
    logger
  })

  app.listen(config.port, config.host, () => {
    logger.info({
      message: `LocalAKV API listening on http://${config.host}:${config.port}`,
      metadata: {
        apiBase: `http://${config.host}:${config.port}/api`,
        webBase: `http://${config.host}:${config.port}/`
      }
    })
  })
}

/**
 * Top-level startup with fatal error handling.
 */
startService().catch(error => {
  const message =
    error instanceof Error ? error.message : 'Failed to start LocalAKV'

  logger.error({
    message: 'Failed to start LocalAKV service',
    metadata: {
      error: message
    }
  })

  process.exit(1)
})
