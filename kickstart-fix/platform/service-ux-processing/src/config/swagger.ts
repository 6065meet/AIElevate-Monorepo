import swaggerJSDoc from 'swagger-jsdoc'
import { appConfig } from '.'

const currentEnv = appConfig.nodeEnv || 'dev'

const envToUrl: Record<string, string> = {
  local: 'http://localhost:4001',
  dev: 'https://app.dev-env.eng.ailevate.com/api',
  test: 'https://app.test-env.eng.ailevate.com/api',
  staging: 'https://app.staging-env.eng.ailevate.com/api'
}

const serverUrl = envToUrl[currentEnv] || 'http://localhost:4001'

const options: swaggerJSDoc.Options = {
  definition: {
    openapi: '3.0.0',
    info: {
      title: 'UX API Service',
      version: '1.0.0',
      description: 'API Documentation for UX API Service'
    },
    servers: [
      {
        url: serverUrl,
        description: `${currentEnv.toUpperCase()} Environment`
      }
    ],
    components: {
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
