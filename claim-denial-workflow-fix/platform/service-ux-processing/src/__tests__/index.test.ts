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
    expect(response.body).toMatchObject({
      status: 'healthy',
      service: 'service-ux-processing'
    })
    expect(response.body.uptime).toBeDefined()
  })
})
