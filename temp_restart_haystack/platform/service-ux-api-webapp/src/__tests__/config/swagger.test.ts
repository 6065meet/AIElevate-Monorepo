// __tests__/config/swagger.test.ts
describe('Swagger Config', () => {
  const originalEnv = process.env

  beforeEach(() => {
    jest.resetModules()
    process.env = { ...originalEnv }
  })

  afterAll(() => {
    process.env = originalEnv
  })

  it.each([
    ['local', 'http://localhost:3000'],
    ['dev', 'https://app.dev-env.eng.ailevate.com/api'],
    ['test', 'https://app.test-env.eng.ailevate.com/api'],
    ['staging', 'https://app.staging-env.eng.ailevate.com/api'],
    [undefined, 'https://app.dev-env.eng.ailevate.com/api'],
    ['prod', 'http://localhost:3000']
  ])('should set server URL correctly for %s environment', (env, expectedUrl) => {
    jest.resetModules()

    jest.doMock('../../config', () => ({
      appConfig: { nodeEnv: env }
    }))

    const mockSwaggerJSDoc = jest.fn().mockReturnValue({ mocked: true })
    jest.doMock('swagger-jsdoc', () => mockSwaggerJSDoc)

    const { swaggerSpec } = require('../../config/swagger')

    expect(mockSwaggerJSDoc).toHaveBeenCalledWith(
      expect.objectContaining({
        definition: expect.objectContaining({
          servers: [
            expect.objectContaining({
              url: expectedUrl,
              description: `${(env || 'dev').toUpperCase()} Environment`
            })
          ],
          info: expect.objectContaining({
            title: 'UX API Service',
            version: '1.0.0',
            description: 'API Documentation for UX API Service'
          }),
          components: expect.objectContaining({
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
          }),
          security: [
            {
              bearerAuth: []
            },
            {
              cookieAuth: []
            }
          ]
        }),
        apis: ['src/**/*.ts']
      })
    )

    expect(swaggerSpec).toEqual({ mocked: true })
  })
})
