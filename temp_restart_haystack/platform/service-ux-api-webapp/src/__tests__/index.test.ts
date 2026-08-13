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

  it('exposes /metrics and includes HTTP request series after a business endpoint call', async () => {
    const businessResponse = await request(expressApp).get('/auth/logout')
    expect(businessResponse.status).toBe(204)

    const metricsResponse = await request(expressApp).get('/metrics')
    expect(metricsResponse.status).toBe(200)
    expect(metricsResponse.text).toMatch(/\b\w+_http_requests_total\b/)
  })

  it('counts parser-originated 500 responses in http_requests_total', async () => {
    const parserErrorResponse = await request(expressApp)
      .put('/organizations/org_123')
      .set('Content-Type', 'application/json')
      .send('{"name2":"Updated Healthcare Center",}')

    expect(parserErrorResponse.status).toBe(500)

    const metricsResponse = await request(expressApp).get('/metrics')
    expect(metricsResponse.status).toBe(200)
    expect(metricsResponse.text).toMatch(
      /service_ux_api_webapp_http_requests_total\{[^}]*method="PUT"[^}]*status="500"[^}]*route="\/organizations"[^}]*\}\s+[1-9]\d*(?:\.\d+)?/
    )
  })
})
