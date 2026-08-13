import { initializeTracing, shutdownTracing } from './lib/tracing'

// Express *must* be imported (via App) after OpenTelemetry to avoid issues with instrumentation
initializeTracing()

import { createApp } from '@/src/App/createApp'
import { EnvironmentContainer } from '@/src/environment/EnvironmentContainer'
import { logger } from './lib/logger'
import { obfuscateSecrets } from './lib/obfuscateSecrets'
import { registerProcessWarningLogging } from './lib/processWarnings'

registerProcessWarningLogging(logger)

/**
 * Main application entry point
 */
async function main() {
  const environmentContainer = new EnvironmentContainer()
  await environmentContainer.init()

  logger.info({
    message: '[CONFIG LOADED]',
    requestId: 'startup',
    metadata: obfuscateSecrets(environmentContainer.appConfig)
  })

  const { server } = await createApp(environmentContainer)

  // Graceful shutdown handling
  const gracefulShutdown = async (signal: string) => {
    logger.info({
      message: `Received ${signal}, shutting down gracefully`,
      requestId: 'shutdown'
    })

    // Shutdown cron service
    await environmentContainer.cronService.shutdown()

    server.close(() => {
      logger.info({
        message: 'HTTP server closed',
        requestId: 'shutdown'
      })
    })

    // Shutdown tracing
    await shutdownTracing()

    process.exit(0)
  }

  process.on('SIGTERM', () => gracefulShutdown('SIGTERM'))
  process.on('SIGINT', () => gracefulShutdown('SIGINT'))
}

if (require.main === module) {
  main()
}
