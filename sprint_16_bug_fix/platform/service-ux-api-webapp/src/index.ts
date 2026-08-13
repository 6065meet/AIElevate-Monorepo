import { initializeTracing, shutdownTracing } from './lib/tracing'

// Express *must* be imported (via App) after OpenTelemetry to avoid issues with instrumentation
initializeTracing()

import { createApp } from '@/src/App/createApp'
import { appConfig } from '@/src/config'
import { EnvironmentContainer } from '@/src/environment/EnvironmentContainer'
import { logger } from './lib/logger'

export const logConfiguration = (): void => {
  logger.info({
    message: '[CONFIG LOADED]',
    requestId: 'startup',
    metadata: appConfig
  })
}

/**
 * Main application entry point
 */
async function main() {
  logConfiguration()

  const environmentContainer = new EnvironmentContainer()
  await environmentContainer.init()

  const { server } = await createApp(environmentContainer)

  // Graceful shutdown handling
  const gracefulShutdown = async (signal: string) => {
    logger.info({
      message: `Received ${signal}, shutting down gracefully`,
      requestId: 'shutdown'
    })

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
