import cors from 'cors'
import 'dotenv/config'; // Load environment variables at the very beginning

// Initialize tracing before any other imports
import { initializeTracing, shutdownTracing } from './lib/tracing'
initializeTracing()

import express, { Request, Response } from 'express';
import { PDFGenerator } from './services/pdfGenerator';
import { createEnvironment } from './environment';
import swaggerUi from 'swagger-ui-express';
import { swaggerSpec } from './swagger';
import client from 'prom-client'
import { httpLogger, logger } from './lib/logger'

const env = createEnvironment();
const app = express();
  // Only log in non-test environments
  if (env.config.ENVIRONMENT !== 'test') {
    logger.info({
      message: '[CONFIG LOADED]',
      requestId: 'startup',
      metadata: {
        PORT: env.config.PORT,
        ENVIRONMENT: env.config.ENVIRONMENT,
        ALLOWED_DOMAINS: env.config.ALLOWED_DOMAINS.join(', '),
        NODE_ENV: env.config.ENVIRONMENT,
      }
    })
  }

  if (env.config.ENVIRONMENT !== 'test') {
    app.use(httpLogger)
  }

  app.set('trust proxy', true)

  app.use(cors())

  app.options('*', cors())
app.use(express.json());

const register = new client.Registry()
client.collectDefaultMetrics({ register })

const httpRequestCounter = new client.Counter({
  name: 'http_requests_total',
  help: 'Total number of requests',
  labelNames: ['method', 'endpoint', 'status_code'],
  registers: [register]
})

const httpRequestDuration = new client.Histogram({
  name: 'http_request_duration_seconds',
  help: 'Request processing time',
  labelNames: ['method', 'endpoint'],
  registers: [register]
})
  app.use((req, res, next) => {
    const end = httpRequestDuration.labels(req.method, req.path).startTimer()

    res.on('finish', () => {
      end()
      httpRequestCounter
        .labels(req.method, req.path, res.statusCode.toString())
        .inc()
    })

    next()
  })

  logger.info({
    message: '/metrics enabled',
    requestId: 'startup'
  })


// Setup Swagger
app.use('/api-docs', swaggerUi.serve, swaggerUi.setup(swaggerSpec));
app.get('/swagger.json', (req, res) => {
  res.setHeader('Content-Type', 'application/json');
  res.send(swaggerSpec);
});

// Root route redirects to API documentation
app.get('/', (req, res) => {
  res.redirect('/api-docs');
});

/**
 * @swagger
 * /health:
 *   get:
 *     summary: Get service health status
 *     description: Returns the health status of the service
 *     tags:
 *       - Monitoring
 *     responses:
 *       200:
 *         description: Service is healthy
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 status:
 *                   type: string
 *                   example: healthy
 *                 service:
 *                   type: string
 *                   example: service-ux-report-generator
 */
app.get('/health', (_req, res) => {
  res.send({ status: 'healthy', service: 'service-ux-report-generator' })
})

/**
 * @swagger
 * /metrics:
 *   get:
 *     summary: Get service metrics
 *     description: Returns Prometheus-formatted metrics for the service
 *     tags:
 *       - Monitoring
 *     responses:
 *       200:
 *         description: Metrics successfully retrieved
 *         content:
 *           text/plain:
 *             schema:
 *               type: string
 *               example: |
 *                 # HELP http_requests_total Total number of requests
 *                 # TYPE http_requests_total counter
 *                 http_requests_total{method="GET",endpoint="/health",status_code="200"} 5
 *                 # HELP http_request_duration_seconds Request processing time
 *                 # TYPE http_request_duration_seconds histogram
 *                 http_request_duration_seconds_bucket{method="GET",endpoint="/health",le="0.1"} 5
 */
app.get('/metrics', async (_req, res) => {
  res.setHeader('Content-Type', register.contentType)
  res.end(await register.metrics())
})

const pdfGenerator = new PDFGenerator();

/**
 * @swagger
 * /generate-pdf:
 *   post:
 *     summary: Generate a PDF from a URL
 *     description: Takes a URL and returns a generated PDF document. The URL domain must be in the allowed domains list.
 *     tags:
 *       - PDF Generation
 *     security:
 *       - cookieAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             $ref: '#/components/schemas/GeneratePdfRequest'
 *     responses:
 *       200:
 *         description: PDF generated successfully
 *         content:
 *           application/pdf:
 *             schema:
 *               type: string
 *               format: binary
 *       400:
 *         description: Bad request - URL is required
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/ErrorResponse'
 *       401:
 *         description: Unauthorized - Must be authenticated
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/ErrorResponse'
 *       403:
 *         description: Forbidden - Domain not allowed
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/ErrorResponse'
 *       500:
 *         description: Internal server error
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/ErrorResponse'
 */
app.post('/generate-pdf', async (req: Request, res: Response) => {
  const tryLogError = (message: string, status: number) => {
    try {
      logger.error({
        message: `HTTP ${status} ${message}`,
        requestId: req.headers['x-request-id'] || 'unknown',
        metadata: {
          url: req.body.url,
          headers: req.headers,
          cookie: req.headers.cookie
        }
      });
    } catch (loggingError) {
      console.error('Failed to log error:', loggingError, `HTTP ${status} ${message}`);
    }
  };
  const handleError = (message: string, status: number) => {
      tryLogError(message, status);
      return res.status(status).json({ error: message, success: false });
  }
  try {
    let { url } = req.body;
    if (!url) {
      return handleError('URL is required', 400);
    }

    if (!req.headers.cookie) {
      return handleError('Must be authenticated', 401);
    }

    const cookie: Record<string, string> = { "cookie": req.headers.cookie }

    try {
      const pdfBuffer = await pdfGenerator.generatePDF(cookie, url);
      
      // Set explicit Content-Type for PDF
      res.setHeader('Content-Type', 'application/pdf');
      res.setHeader('Content-Disposition', 'attachment; filename=generated.pdf');
      // Ensure the data is treated as binary
      res.setHeader('Content-Transfer-Encoding', 'binary');
      
      // For binary data in Express, use res.end() to send raw buffer
      res.end(pdfBuffer);
    } catch (err) {
      // Check specifically for domain whitelist errors
      if (err instanceof Error && err.message.includes('Domain not allowed')) {
        return handleError(err.message, 403);
      }
      // Re-throw for general error handling
      throw err;
    }
  } catch (error: unknown) {
    if(env.config.DEBUG) console.error('Error generating PDF:', error);
    
    // Provide more detailed error message when possible
    let errorMessage = 'Failed to generate PDF';
    if (error instanceof Error) {
      errorMessage = `Failed to generate PDF: ${error.message}`;
    }
    return handleError(errorMessage, 500);
  }
});

const server = app.listen(env.config.PORT, () => {
  logger.info({
    message: `PDF Generator service is running on port ${env.config.PORT}`,
    requestId: 'startup',
    metadata: {
      port: env.config.PORT,
      environment: env.config.ENVIRONMENT
    }
  })
})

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