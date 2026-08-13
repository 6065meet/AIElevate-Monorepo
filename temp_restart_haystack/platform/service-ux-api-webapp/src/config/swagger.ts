import swaggerJSDoc from 'swagger-jsdoc'
import { appConfig } from '.'

const currentEnv = appConfig.nodeEnv || 'dev'

const envToUrl: Record<string, string> = {
  local: 'http://localhost:3000',
  dev: 'https://app.dev-env.eng.ailevate.com/api',
  test: 'https://app.test-env.eng.ailevate.com/api',
  staging: 'https://app.staging-env.eng.ailevate.com/api'
}

const serverUrl = envToUrl[currentEnv] || 'http://localhost:3000'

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
        apiWebappKey: {
          type: 'apiKey',
          in: 'header',
          name: 'x-api-webapp-key',
          description:
            'Internal API webapp key for protected internal endpoints'
        },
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
