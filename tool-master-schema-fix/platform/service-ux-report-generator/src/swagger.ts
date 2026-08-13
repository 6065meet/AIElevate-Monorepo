import swaggerJSDoc from 'swagger-jsdoc'
import { appConfig } from '@/src/config'

const currentEnv = appConfig.nodeEnv || 'dev'

const envToUrl: Record<string, string> = {
  local: 'http://localhost:4000',
  dev: 'https://app.dev-env.eng.ailevate.com/api',
  test: 'https://app.test-env.eng.ailevate.com/api',
  staging: 'https://app.staging-env.eng.ailevate.com/api'
}

const serverUrl = envToUrl[currentEnv] || 'http://localhost:4000'

const options: swaggerJSDoc.Options = {
  definition: {
    openapi: '3.0.0',
    info: {
      title: 'UX Report Generator Service',
      version: '1.0.0',
      description: 'API Documentation for UX Report Generator Service'
    },
    servers: [
      {
        url: serverUrl,
        description: `${currentEnv.toUpperCase()} Environment`
      }
    ],
    components: {
      schemas: {
        GeneratePdfRequest: {
          type: 'object',
          required: ['url'],
          properties: {
            url: {
              type: 'string',
              description: 'The URL to generate a PDF from',
              example: 'https://ailevate.com'
            }
          }
        },
        ErrorResponse: {
          type: 'object',
          properties: {
            success: {
              type: 'boolean',
              example: false
            },
            error: {
              type: 'string',
              example: 'Failed to generate PDF: Domain not allowed'
            }
          }
        }
      },
      securitySchemes: {
        bearerAuth: {
          type: 'http',
          scheme: 'bearer',
          bearerFormat: 'JWT'
        },
        cookieAuth: {
          type: 'apiKey',
          in: 'cookie',
          name: 'connect.sid',
          description: 'Session ID for cookie-based authentication'
        }
      }
    },
    security: [
      {
        bearerAuth: []
      },
      {
        cookieAuth: []
      }
    ]
  },
  apis: ['src/**/*.ts']
}

export const swaggerSpec = swaggerJSDoc(options)
