import { logger } from '../internal/logger'

jest.mock('../internal/logger', () => ({
  logger: {
    info: jest.fn(),
    error: jest.fn(),
    warn: jest.fn(),
    debug: jest.fn()
  },
  serviceName: 'service-ux-client-msteams'
}))

import request from 'supertest'
import { app, register, startServer, stopServer } from '../observability'

describe('Observability Middleware', () => {
  let serverCloseSpy: jest.SpyInstance
  let mockServer: any

  beforeEach(() => {
    // Reset mocks and server state before each test
    jest.clearAllMocks()
    mockServer = null

    serverCloseSpy = jest
      .spyOn(app, 'listen')
      .mockImplementation((_port: number, callback?: () => void) => {
        if (callback) {
          callback()
        }
        mockServer = {
          close: jest.fn((cb?: () => void) => {
            mockServer = null
            cb?.()
          })
        }
        return mockServer
      })
  })

  beforeAll(() => {
    jest.spyOn(register, 'metrics').mockResolvedValue('mocked_metrics')
    serverCloseSpy = jest.spyOn(app, 'listen')
  })

  afterAll(async () => {
    await stopServer()
    jest.restoreAllMocks()
  })

  it('should return mocked root', async () => {
    const response = await request(app).get('/')
    expect(response.status).toBe(200)
    expect(response.text).toBe(
      'Express + TypeScript Server -- service-ux-client-msteams'
    )
  })

  it('should return mocked health', async () => {
    const response = await request(app).get('/health')
    expect(response.status).toBe(200)
    expect(response.text).toBe(
      '{"status":"healthy","service":"service-ux-client-msteams"}'
    )
  })

  it('should return mocked metrics', async () => {
    const response = await request(app).get('/metrics')
    expect(response.status).toBe(200)
    expect(response.text).toBe('mocked_metrics')
  })

  it('should start the server on the specified port', () => {
    startServer(4000)
    expect(serverCloseSpy).toHaveBeenCalledWith(4000, expect.any(Function))
    expect(logger.info).toHaveBeenCalledWith({
      message: 'Server is running at http://localhost:4000',
      requestId: 'startup'
    })
  })

  it('should not start the server if it is already running', () => {
    startServer(4000)
    const firstCallCount = serverCloseSpy.mock.calls.length

    startServer(4000)
    expect(serverCloseSpy.mock.calls.length).toBe(firstCallCount)
  })

  it('should resolve immediately if the server is not running', async () => {
    mockServer = null
    await stopServer()
    expect(serverCloseSpy).not.toHaveBeenCalled()
  })

  it('should increment metrics on request', async () => {
    jest.restoreAllMocks()
    const response = await request(app).get('/metrics')
    expect(response.status).toBe(200)
    expect(response.text).toContain('http_requests_total')
    expect(response.text).toContain('http_request_duration_seconds')
  })
})
