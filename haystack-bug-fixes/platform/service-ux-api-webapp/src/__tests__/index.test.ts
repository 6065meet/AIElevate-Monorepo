import type { Express } from 'express'
import request from 'supertest'
import { TestUtils } from '@/src/lib/tests/TestUtils'

describe('Express App', () => {
  const testEnvironmentContainer = TestUtils.createTestEnvironment()
  let expressApp: Express

  beforeEach(() => {
    expressApp = TestUtils.createTestApp(testEnvironmentContainer).expressApp
  })

  afterEach(() => {
    testEnvironmentContainer.mockClear()
  })

  it('express is listening and using middleware', async () => {
    const response = await request(expressApp).get('/')
    expect(response.status).toBe(200)
    expect(response.text).toBe('Express + TypeScript Server')
  })

  // it('returns metrics in prometheus format', async () => {
  //   const response = await request(expressApp).get('/metrics')
  //   expect(response.status).toBe(200)
  //   expect(response.text).toContain('http_requests_total')
  //   expect(response.text).toContain('http_request_duration_seconds')
  // })

  // it('returns default message on root path', async () => {
  //   const response = await request(expressApp).get('/')
  //   expect(response.status).toBe(200)
  //   expect(response.text).toBe('Express + TypeScript Server')
  // })

  // it('returns status 200 and expected body for /health', async () => {
  //   const response = await request(expressApp).get('/health')
  //   expect(response.status).toBe(200)
  //   expect(response.body.status).toBe('healthy')
  //   expect(response.body.service).toBe('service-ux-api-webapp')
  //   expect(typeof response.body.uptime).toBe('string')
  //   expect(response.body.uptime.length).toBeGreaterThan(0)
  // })

  // it('logs configuration at startup', () => {
  //   logConfiguration()
  //   expect(logger.info).toHaveBeenCalledWith(
  //     expect.objectContaining({
  //       message: '[CONFIG LOADED]',
  //       requestId: 'startup',
  //       metadata: expect.objectContaining({
  //         port: 3000,
  //         nodeEnv: 'prod' // Updated to match mocked config
  //       })
  //     })
  //   )
  // })

  // it('logs "/metrics enabled" at startup', () => {
  //   expect(logger.info).toHaveBeenCalledWith({
  //     message: '/metrics enabled',
  //     requestId: 'startup'
  //   })
  // })

  // it('handles missing environment variables gracefully', () => {
  //   // Save the original value
  //   const originalApiGatewayUrl = process.env.API_GATEWAY_URL

  //   // Temporarily remove the API_GATEWAY_URL for this test
  //   process.env.API_GATEWAY_URL = undefined

  //   // Clear previous logger calls
  //   jest.clearAllMocks()

  //   logConfiguration()

  //   expect(logger.info).toHaveBeenCalledWith(
  //     expect.objectContaining({
  //       message: '[CONFIG LOADED]',
  //       requestId: 'startup',
  //       metadata: expect.not.objectContaining({
  //         API_GATEWAY_URL: expect.any(String)
  //       })
  //     })
  //   )

  //   // Restore the environment variable
  //   process.env.API_GATEWAY_URL = originalApiGatewayUrl
  // })

  // it('not serves swagger in prod environment', async () => {
  //   const swaggerUiResponse = await request(expressApp).get('/swagger')
  //   expect(swaggerUiResponse.status).toBe(404)
  // })
})
