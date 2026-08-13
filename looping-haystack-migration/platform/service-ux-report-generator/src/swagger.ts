import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import swaggerJSDoc from 'swagger-jsdoc'

/**
 * @swagger
 * tags:
 *   - name: Documentation
 *     description: API Documentation related endpoints
 *   - name: PDF Generation
 *     description: PDF generation services
 *   - name: Monitoring
 *     description: Health and metrics endpoints for monitoring the service
 */

// Manually get the version from package.json
const packageJson = JSON.parse(
  readFileSync(join(__dirname, '..', 'package.json'), 'utf8')
)
const version = packageJson.version

const options: swaggerJSDoc.Options = {
  definition: {
    openapi: '3.0.0',
    info: {
      title: 'UX Report Generator API',
      version,
      description: 'API documentation for the UX Report Generator service',
      contact: {
        name: 'AILevate'
      }
    },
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
        cookieAuth: {
          type: 'apiKey',
          in: 'cookie',
          name: 'cookie'
        }
      }
    },
    security: [
      {
        cookieAuth: []
      }
    ]
  },
  apis: ['./src/**/*.ts'] // Path to the API docs
}

export const swaggerSpec = swaggerJSDoc(options)
