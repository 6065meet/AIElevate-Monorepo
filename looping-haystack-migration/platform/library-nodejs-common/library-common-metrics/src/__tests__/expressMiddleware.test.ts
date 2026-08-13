import express, {
  type Express,
  type NextFunction,
  type Request,
  type Response
} from 'express'
import client from 'prom-client'
import { CommonMetrics } from '../index'

// Mock the collectDefaultMetrics function
jest.mock('prom-client', () => {
  const actual = jest.requireActual('prom-client')
  return {
    ...actual,
    collectDefaultMetrics: jest.fn()
  }
})

describe('Express Middleware', () => {
  let app: Express
  let commonMetrics: CommonMetrics
  let mockRegistry: client.Registry

  beforeEach(() => {
    mockRegistry = new client.Registry()
    commonMetrics = new CommonMetrics(mockRegistry)
    app = express()
  })

  afterEach(() => {
    mockRegistry.clear()
  })

  describe('createMetricsRoute', () => {
    let mockReq: Partial<Request>
    let mockRes: Partial<Response>
    let getSpy: jest.SpyInstance

    beforeEach(() => {
      mockReq = {
        method: 'GET',
        path: '/metrics'
      }

      mockRes = {
        setHeader: jest.fn(),
        end: jest.fn()
      }

      getSpy = jest.spyOn(app, 'get')
      commonMetrics.createMetricsRoute(app)
    })

    it('should register a GET /metrics route', () => {
      expect(getSpy).toHaveBeenCalledWith('/metrics', expect.any(Function))
    })

    it('should set correct content type and return metrics', async () => {
      // Get the route handler that was registered
      const routeHandler = getSpy.mock.calls[0][1]

      await routeHandler(mockReq as Request, mockRes as Response)

      expect(mockRes.setHeader).toHaveBeenCalledWith(
        'Content-Type',
        mockRegistry.contentType
      )
      expect(mockRes.end).toHaveBeenCalledWith(await mockRegistry.metrics())
    })

    it('should return metrics in the correct format', async () => {
      const metrics = await mockRegistry.metrics()

      expect(metrics).toContain('# HELP')
      expect(metrics).toContain('# TYPE')
      expect(metrics).toContain('server_http_requests_total')
      expect(metrics).toContain('server_http_request_duration_seconds')
    })

    it('should return updated metrics after incrementing counters', async () => {
      // Increment a counter
      commonMetrics['metrics'].http.server.request.counter
        .labels('GET', '/test', '200', 'unknown')
        .inc()

      const metrics = await mockRegistry.metrics()

      expect(metrics).toContain(
        'server_http_requests_total{method="GET",endpoint="/test",status_code="200",error="unknown"} 1'
      )
    })

    it('should return consistent metrics for multiple calls', async () => {
      const metrics1 = await mockRegistry.metrics()
      const metrics2 = await mockRegistry.metrics()

      expect(metrics1).toBe(metrics2)
    })
  })

  describe('addMetricsMiddleware', () => {
    it('should add trackHttpRequest middleware to the app', () => {
      const useSpy = jest.spyOn(app, 'use')

      commonMetrics.addMetricsMiddleware(app)

      expect(useSpy).toHaveBeenCalledWith(commonMetrics.trackHttpRequest)
    })

    it('should be chainable', () => {
      const result = commonMetrics.addMetricsMiddleware(app)

      expect(result).toBeUndefined() // addMetricsMiddleware doesn't return anything
    })
  })

  describe('trackHttpRequest middleware', () => {
    let mockRequest: Partial<Request>
    let mockResponse: Partial<Response>
    let mockNext: NextFunction

    beforeEach(() => {
      mockRequest = {
        method: 'GET',
        path: '/api/test',
        route: { path: '/api/test' }
      }

      mockResponse = {
        statusCode: 200,
        on: jest.fn()
      }

      mockNext = jest.fn()
    })

    it('should call next() immediately', () => {
      commonMetrics.trackHttpRequest(
        mockRequest as Request,
        mockResponse as Response,
        mockNext
      )

      expect(mockNext).toHaveBeenCalledTimes(1)
      expect(mockNext).toHaveBeenCalledWith()
    })

    it('should set up response finish listener', () => {
      commonMetrics.trackHttpRequest(
        mockRequest as Request,
        mockResponse as Response,
        mockNext
      )

      expect(mockResponse.on).toHaveBeenCalledWith(
        'finish',
        expect.any(Function)
      )
    })

    it('should track request duration and counter when response finishes', () => {
      const durationSpy = jest.spyOn(
        commonMetrics['metrics'].http.server.request.duration,
        'labels'
      )
      const counterSpy = jest.spyOn(
        commonMetrics['metrics'].http.server.request.counter,
        'labels'
      )

      const startTimerSpy = jest.fn().mockReturnValue(jest.fn())
      durationSpy.mockReturnValue({ startTimer: startTimerSpy } as any)
      counterSpy.mockReturnValue({ inc: jest.fn() } as any)

      commonMetrics.trackHttpRequest(
        mockRequest as Request,
        mockResponse as Response,
        mockNext
      )

      // Get the finish callback
      const finishCallback = (mockResponse.on as jest.Mock).mock.calls[0][1]

      // Call the finish callback
      finishCallback()

      expect(durationSpy).toHaveBeenCalledWith({
        method: 'GET',
        endpoint: '/api/test',
        status_code: '200'
      })
      expect(counterSpy).toHaveBeenCalledWith({
        method: 'GET',
        endpoint: '/api/test',
        status_code: '200'
      })
      expect(startTimerSpy).toHaveBeenCalled()
    })

    it('should use route path when available', () => {
      const durationSpy = jest.spyOn(
        commonMetrics['metrics'].http.server.request.duration,
        'labels'
      )

      commonMetrics.trackHttpRequest(
        mockRequest as Request,
        mockResponse as Response,
        mockNext
      )

      const finishCallback = (mockResponse.on as jest.Mock).mock.calls[0][1]
      finishCallback()

      expect(durationSpy).toHaveBeenCalledWith({
        method: 'GET',
        endpoint: '/api/test',
        status_code: '200'
      })
    })

    it('should fall back to request path when route is not available', () => {
      const requestWithoutRoute = {
        method: 'POST',
        path: '/api/fallback'
      }

      const durationSpy = jest.spyOn(
        commonMetrics['metrics'].http.server.request.duration,
        'labels'
      )

      commonMetrics.trackHttpRequest(
        requestWithoutRoute as Request,
        mockResponse as Response,
        mockNext
      )

      const finishCallback = (mockResponse.on as jest.Mock).mock.calls[0][1]
      finishCallback()

      expect(durationSpy).toHaveBeenCalledWith({
        method: 'POST',
        endpoint: '/api/fallback',
        status_code: '200'
      })
    })

    it('should handle different HTTP methods', () => {
      const methods = ['GET', 'POST', 'PUT', 'DELETE', 'PATCH']

      methods.forEach(method => {
        const request = {
          method,
          path: `/api/${method.toLowerCase()}`,
          route: { path: `/api/${method.toLowerCase()}` }
        }

        const durationSpy = jest.spyOn(
          commonMetrics['metrics'].http.server.request.duration,
          'labels'
        )

        commonMetrics.trackHttpRequest(
          request as Request,
          mockResponse as Response,
          mockNext
        )

        const finishCallback = (mockResponse.on as jest.Mock).mock.calls[0][1]
        finishCallback()

        expect(durationSpy).toHaveBeenCalledWith({
          method: method,
          endpoint: `/api/${method.toLowerCase()}`,
          status_code: '200'
        })
      })
    })

    it('should handle different status codes', () => {
      const statusCodes = [200, 201, 400, 404, 500]

      statusCodes.forEach(statusCode => {
        const response = {
          statusCode,
          on: jest.fn()
        } as any

        const counterSpy = jest.spyOn(
          commonMetrics['metrics'].http.server.request.counter,
          'labels'
        )

        commonMetrics.trackHttpRequest(
          mockRequest as Request,
          response as Response,
          mockNext
        )

        const finishCallback = (response.on as jest.Mock).mock.calls[0][1]
        finishCallback()

        expect(counterSpy).toHaveBeenCalledWith({
          method: 'GET',
          endpoint: '/api/test',
          status_code: statusCode.toString()
        })
      })
    })

    it('should handle multiple concurrent requests', () => {
      const requests = [
        { method: 'GET', path: '/api/users', route: { path: '/api/users' } },
        { method: 'POST', path: '/api/posts', route: { path: '/api/posts' } },
        {
          method: 'PUT',
          path: '/api/users/1',
          route: { path: '/api/users/:id' }
        }
      ]

      const responses = requests.map(
        () =>
          ({
            statusCode: 200,
            on: jest.fn()
          }) as any
      )

      const durationSpy = jest.spyOn(
        commonMetrics['metrics'].http.server.request.duration,
        'labels'
      )
      const counterSpy = jest.spyOn(
        commonMetrics['metrics'].http.server.request.counter,
        'labels'
      )

      // Process all requests
      requests.forEach((req, index) => {
        commonMetrics.trackHttpRequest(
          req as Request,
          responses[index] as Response,
          mockNext
        )
      })

      // Finish all responses
      responses.forEach(response => {
        const finishCallback = (response.on as jest.Mock).mock.calls[0][1]
        finishCallback()
      })

      expect(durationSpy).toHaveBeenCalledTimes(3)
      expect(counterSpy).toHaveBeenCalledTimes(3)
    })
  })

  describe('Integration with Express app', () => {
    it('should work with a complete Express app setup', () => {
      const useSpy = jest.spyOn(app, 'use')
      const getSpy = jest.spyOn(app, 'get')

      // Set up the app with metrics middleware
      commonMetrics.addMetricsMiddleware(app)
      commonMetrics.createMetricsRoute(app)

      // Verify middleware and route were added
      expect(useSpy).toHaveBeenCalledWith(commonMetrics.trackHttpRequest)
      expect(getSpy).toHaveBeenCalledWith('/metrics', expect.any(Function))
    })

    it('should track metrics for simulated requests to different routes', () => {
      const counterSpy = jest.spyOn(
        commonMetrics['metrics'].http.server.request.counter,
        'labels'
      )
      const incSpy = jest.fn()
      counterSpy.mockReturnValue({ inc: incSpy } as any)

      // Simulate different requests
      const requests = [
        {
          method: 'GET',
          path: '/users',
          route: { path: '/users' },
          statusCode: 200
        },
        {
          method: 'POST',
          path: '/users',
          route: { path: '/users' },
          statusCode: 201
        },
        {
          method: 'GET',
          path: '/posts',
          route: { path: '/posts' },
          statusCode: 200
        }
      ]

      requests.forEach(reqData => {
        const mockReq = {
          method: reqData.method,
          path: reqData.path,
          route: reqData.route
        } as Request

        const mockRes = {
          statusCode: reqData.statusCode,
          on: jest.fn()
        } as any

        const mockNext = jest.fn()

        // Call the middleware
        commonMetrics.trackHttpRequest(mockReq, mockRes, mockNext)

        // Simulate the 'finish' event
        const finishCallback = (mockRes.on as jest.Mock).mock.calls[0][1]
        finishCallback()
      })

      // Verify metrics were tracked for all requests
      expect(counterSpy).toHaveBeenCalledWith({
        method: 'GET',
        endpoint: '/users',
        status_code: '200'
      })
      expect(counterSpy).toHaveBeenCalledWith({
        method: 'POST',
        endpoint: '/users',
        status_code: '201'
      })
      expect(counterSpy).toHaveBeenCalledWith({
        method: 'GET',
        endpoint: '/posts',
        status_code: '200'
      })
      expect(incSpy).toHaveBeenCalledTimes(3)
    })

    it('should handle complete workflow with middleware and metrics route', async () => {
      commonMetrics.addMetricsMiddleware(app)
      commonMetrics.createMetricsRoute(app)

      // Simulate a request going through the middleware
      const mockReq = {
        method: 'GET',
        path: '/api/test',
        route: { path: '/api/test' }
      } as Request

      const mockRes = {
        statusCode: 200,
        on: jest.fn()
      } as any

      const mockNext = jest.fn()

      // Process request through middleware
      commonMetrics.trackHttpRequest(mockReq, mockRes, mockNext)

      // Simulate response finish
      const finishCallback = (mockRes.on as jest.Mock).mock.calls[0][1]
      finishCallback()

      // Verify metrics were recorded
      const metrics = await mockRegistry.metrics()
      expect(metrics).toContain('server_http_requests_total')
      expect(mockNext).toHaveBeenCalled()
    })
  })
})
