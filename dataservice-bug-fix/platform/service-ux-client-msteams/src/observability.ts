import express, {
  type NextFunction,
  type Request,
  type Response
} from 'express'
import client from 'prom-client'
import { logger, serviceName } from './internal/logger'

const app = express()
let server: any = null

// Create a registry and define metrics
const register = new client.Registry()
client.collectDefaultMetrics({ register })

const httpRequestCounter = new client.Counter({
  name: 'http_requests_total',
  help: 'Total number of requests',
  labelNames: ['method', 'endpoint', 'status_code'] as const
})
register.registerMetric(httpRequestCounter)

const httpRequestDuration = new client.Histogram({
  name: 'http_request_duration_seconds',
  help: 'Request processing time',
  labelNames: ['method', 'endpoint'] as const
})
register.registerMetric(httpRequestDuration)

// Middleware for collecting metrics
app.use((req: Request, res: Response, next: NextFunction) => {
  const end = httpRequestDuration.labels(req.method, req.path).startTimer()
  res.on('finish', () => {
    end()
    httpRequestCounter
      .labels(req.method, req.path, res.statusCode.toString())
      .inc()

    logger.info({
      message: 'Request completed',
      metadata: {
        method: req.method,
        path: req.path,
        statusCode: res.statusCode
      }
    })
  })

  next()
})

logger.info({
  message: '/metrics enabled',
  requestId: 'startup'
})

app.get('/', (_req, res) => {
  res.send(`Express + TypeScript Server -- ${serviceName}`)
})

app.get('/health', (_req, res) => {
  res.send({ status: 'healthy', service: serviceName })
})

// Expose /metrics endpoint
app.get('/metrics', async (_req: Request, res: Response) => {
  res.set('Content-Type', register.contentType)
  res.end(await register.metrics())
})

const PORT: number = Number.parseInt(process.env.PORT || '3000', 10)
export function startServer(port = PORT): void {
  if (!server) {
    server = app.listen(port, () => {
      logger.info({
        message: `Server is running at http://localhost:${port}`,
        requestId: 'startup'
      })
    })
  }
}

export function stopServer(): Promise<void> {
  return new Promise(resolve => {
    if (server) {
      server.close(() => {
        server = null
        resolve()
      })
    } else {
      resolve()
    }
  })
}

export { app, register }
