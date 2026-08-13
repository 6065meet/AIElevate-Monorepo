import request from 'supertest'
import { TestUtils } from '@/src/lib/tests/TestUtils'

describe('feature-flags routes', () => {
  const testEnvironment = TestUtils.createTestEnvironment()

  beforeEach(() => {
    testEnvironment.mockClear()
  })

  it('bypasses passport session middleware on /feature-flags', async () => {
    let sessionMiddlewareInvoked = false

    testEnvironment.spies.passport
      .spyFor('session')
      .mockReturnValue((_req: any, _res: any, _next: any) => {
        sessionMiddlewareInvoked = true
        throw new Error('passport.session should be skipped for feature-flags')
      })

    testEnvironment.spies.launchDarklyClient
      .spyFor('allFlags')
      .mockResolvedValue({ 'sample-flag': true })

    const app = TestUtils.createTestApp(testEnvironment).expressApp

    const res = await request(app)
      .get('/feature-flags')
      .set('x-request-id', 'test-req-id')

    expect(res.status).toBe(200)
    expect(res.body).toEqual({ 'sample-flag': true })
    expect(sessionMiddlewareInvoked).toBe(false)
  })

  it('bypasses passport session middleware on /health', async () => {
    let sessionMiddlewareInvoked = false

    testEnvironment.spies.passport
      .spyFor('session')
      .mockReturnValue((_req: any, _res: any, _next: any) => {
        sessionMiddlewareInvoked = true
        throw new Error('passport.session should be skipped for health')
      })

    const app = TestUtils.createTestApp(testEnvironment).expressApp

    const res = await request(app)
      .get('/health')
      .set('x-request-id', 'test-req-id')

    expect(res.status).toBe(200)
    expect(sessionMiddlewareInvoked).toBe(false)
  })

  it('bypasses passport session middleware on /metrics', async () => {
    let sessionMiddlewareInvoked = false

    testEnvironment.spies.passport
      .spyFor('session')
      .mockReturnValue((_req: any, _res: any, _next: any) => {
        sessionMiddlewareInvoked = true
        throw new Error('passport.session should be skipped for metrics')
      })

    const app = TestUtils.createTestApp(testEnvironment).expressApp

    const res = await request(app)
      .get('/metrics')
      .set('x-request-id', 'test-req-id')

    expect(res.status).toBe(200)
    expect(sessionMiddlewareInvoked).toBe(false)
  })

  it('still runs passport session middleware on non-whitelisted routes', async () => {
    let sessionMiddlewareInvoked = false

    testEnvironment.spies.passport
      .spyFor('session')
      .mockReturnValue((_req: any, _res: any, _next: any) => {
        sessionMiddlewareInvoked = true
        throw new Error('session middleware executed')
      })

    const app = TestUtils.createTestApp(testEnvironment).expressApp

    const res = await request(app)
      .get('/users/profile')
      .set('x-request-id', 'test-req-id')

    expect(res.status).toBe(500)
    expect(sessionMiddlewareInvoked).toBe(true)
  })
})
