import cors from 'cors'
import express from 'express'
import type { LocalAkvConfig } from '@/api/config'
import { errorHandler } from '@/api/middlewares/errorHandler'
import { requestIdMiddleware } from '@/api/middlewares/requestId'
import { registerWebAppServing } from '@/api/middlewares/serveWebApp'
import { createSecretsRouter } from '@/api/routes/secrets'
import type { SecretService } from '@/api/services/SecretService'

/**
 * Logger contract used by the API app.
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
 * Creates the configured Express application.
 */
export function createApp(params: {
  config: LocalAkvConfig
  secretService: SecretService
  logger: Logger
}) {
  const app = express()

  app.use(cors())
  app.use(express.json())
  app.use(requestIdMiddleware)

  app.use((req, res, next) => {
    res.locals.logger = params.logger
    params.logger.info({
      message: 'Incoming request',
      metadata: {
        method: req.method,
        path: req.path,
        requestId: res.locals.requestId
      }
    })
    next()
  })

  app.get('/api/health', (_req, res) => {
    res.json({
      data: {
        status: 'ok',
        service: 'localakv'
      },
      meta: {
        requestId: res.locals.requestId
      },
      error: null
    })
  })

  app.use('/api', createSecretsRouter(params.secretService))

  registerWebAppServing(app)
  app.use(errorHandler)

  return app
}
