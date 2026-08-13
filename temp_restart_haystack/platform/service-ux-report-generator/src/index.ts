import 'dotenv/config' // Load environment variables at the very beginning

// Initialize tracing before any other imports
import { initializeTracing, shutdownTracing } from './lib/tracing'

initializeTracing()

import { createApp } from './App/createApp'
import { EnvironmentContainer } from './environment/EnvironmentContainer'
import { logger } from './lib/logger'

async function main() {
  // Create and initialize environment container
  const environmentContainer = new EnvironmentContainer()
  await environmentContainer.init()

  // Create and start the app
  const { server } = await createApp(environmentContainer)

  // Graceful shutdown handling
  const gracefulShutdown = async (signal: string) => {
    logger.info({
      message: `Received ${signal}, shutting down gracefully`,
      requestId: 'shutdown'
    })

    // Shutdown environment container (includes cron)
    await environmentContainer.shutdown()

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

main().catch(error => {
  logger.error({
    message: 'Failed to start application',
    requestId: 'startup',
    metadata: { error: error.message, stack: error.stack }
  })
  process.exit(1)
})
