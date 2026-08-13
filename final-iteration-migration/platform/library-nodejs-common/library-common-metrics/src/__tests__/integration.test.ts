import axios, { type AxiosInstance } from 'axios'
import express, { type Express } from 'express'
import client from 'prom-client'
import request from 'supertest'
import { z } from 'zod'
import { CommonMetrics, commonMetrics } from '../index'

// Mock the collectDefaultMetrics function
jest.mock('prom-client', () => {
  const actual = jest.requireActual('prom-client')
  return {
    ...actual,
    collectDefaultMetrics: jest.fn()
  }
})

// Mock axios
jest.mock('axios')
const mockedAxios = axios as jest.Mocked<typeof axios>

describe('Integration Tests', () => {
  let app: Express
  let commonMetricsInstance: CommonMetrics
  let mockRegistry: client.Registry
  let axiosInstance: AxiosInstance

  beforeEach(() => {
    mockRegistry = new client.Registry()
    commonMetricsInstance = new CommonMetrics(mockRegistry)
    app = express()
    app.use(express.json())

    // Create a real axios instance for testing
    axiosInstance = {
      interceptors: {
        request: {
          use: jest.fn()
        },
        response: {
          use: jest.fn()
        }
      },
      request: jest.fn(),
      get: jest.fn(),
      post: jest.fn(),
      put: jest.fn(),
      delete: jest.fn()
    } as any
  })

  afterEach(() => {
    mockRegistry.clear()
    jest.clearAllMocks()
  })

  describe('Complete Express App Integration', () => {
    beforeEach(() => {
      // Set up the complete Express app with all metrics middleware
      commonMetricsInstance.addMetricsMiddleware(app)
      commonMetricsInstance.createMetricsRoute(app)
    })

    it('should track metrics for a complete request lifecycle', async () => {
      // Add a test route
      app.get('/api/users', (req, res) => {
        res.json({ users: [] })
      })

      // Make a request
      const response = await request(app).get('/api/users')

      expect(response.status).toBe(200)
      expect(response.body).toEqual({ users: [] })

      // Check metrics endpoint
      const metricsResponse = await request(app).get('/metrics')
      expect(metricsResponse.status).toBe(200)

      const metrics = metricsResponse.text
      expect(metrics).toContain('server_http_requests_total')
      expect(metrics).toContain('server_http_request_duration_seconds')
    })

    it('should track metrics for multiple different routes', async () => {
      // Add multiple routes
      app.get('/api/users', (req, res) => res.json({ users: [] }))
      app.post('/api/users', (req, res) => res.status(201).json({ id: 1 }))
      app.put('/api/users/1', (req, res) => res.json({ id: 1, updated: true }))
      app.delete('/api/users/1', (req, res) => res.status(204).send())

      // Make requests to different routes
      await request(app).get('/api/users')
      await request(app).post('/api/users').send({ name: 'John' })
      await request(app).put('/api/users/1').send({ name: 'Jane' })
      await request(app).delete('/api/users/1')

      // Check metrics
      const metricsResponse = await request(app).get('/metrics')
      const metrics = metricsResponse.text

      expect(metrics).toContain('method="GET",endpoint="/api/users"')
      expect(metrics).toContain('method="POST",endpoint="/api/users"')
      expect(metrics).toContain('method="PUT",endpoint="/api/users/1"')
      expect(metrics).toContain('method="DELETE",endpoint="/api/users/1"')
    })

    it('should track different status codes', async () => {
      app.get('/api/success', (req, res) => res.json({ success: true }))
      app.get('/api/not-found', (req, res) =>
        res.status(404).json({ error: 'Not found' })
      )
      app.get('/api/error', (req, res) =>
        res.status(500).json({ error: 'Server error' })
      )

      await request(app).get('/api/success')
      await request(app).get('/api/not-found')
      await request(app).get('/api/error')

      const metricsResponse = await request(app).get('/metrics')
      const metrics = metricsResponse.text

      expect(metrics).toContain('status_code="200"')
      expect(metrics).toContain('status_code="404"')
      expect(metrics).toContain('status_code="500"')
    })
  })

  describe('Schema Validation Integration', () => {
    const userSchema = z.object({
      name: z.string(),
      email: z.string().email(),
      age: z.number().min(0).max(120)
    })

    const userResponseSchema = z.object({
      id: z.string(),
      name: z.string(),
      email: z.string().email(),
      age: z.number()
    })

    beforeEach(() => {
      commonMetricsInstance.addMetricsMiddleware(app)
      commonMetricsInstance.createMetricsRoute(app)
    })

    it('should track validation errors for invalid requests', async () => {
      const validationMiddleware =
        commonMetricsInstance.trackApiParsePayloadSafe(
          userSchema,
          userResponseSchema
        )

      app.post('/api/users', validationMiddleware, (req, res) => {
        res.json({
          id: '123',
          name: req.body.name,
          email: req.body.email,
          age: req.body.age
        })
      })

      // Make request with invalid data
      await request(app).post('/api/users').send({
        name: 'John',
        email: 'invalid-email',
        age: 'not-a-number'
      })

      const metricsResponse = await request(app).get('/metrics')
      const metrics = metricsResponse.text

      expect(metrics).toContain('server_http_request_validation_errors_total')
      expect(metrics).toContain('issue_path="email"')
      expect(metrics).toContain('issue_path="age"')
    })

    it('should track validation errors for invalid responses', async () => {
      const validationMiddleware =
        commonMetricsInstance.trackApiParsePayloadSafe(
          userSchema,
          userResponseSchema
        )

      app.post('/api/users', validationMiddleware, (req, res) => {
        // Return invalid response data
        res.json({
          id: 123, // should be string
          name: req.body.name,
          email: req.body.email,
          age: req.body.age
        })
      })

      // Make request with valid data
      await request(app).post('/api/users').send({
        name: 'John',
        email: 'john@example.com',
        age: 25
      })

      const metricsResponse = await request(app).get('/metrics')
      const metrics = metricsResponse.text

      expect(metrics).toContain('server_http_response_validation_errors_total')
      expect(metrics).toContain('issue_path="id"')
    })

    it('should not track validation errors for valid requests and responses', async () => {
      const validationMiddleware =
        commonMetricsInstance.trackApiParsePayloadSafe(
          userSchema,
          userResponseSchema
        )

      app.post('/api/users', validationMiddleware, (req, res) => {
        res.json({
          id: '123',
          name: req.body.name,
          email: req.body.email,
          age: req.body.age
        })
      })

      // Make request with valid data
      await request(app).post('/api/users').send({
        name: 'John',
        email: 'john@example.com',
        age: 25
      })

      const metricsResponse = await request(app).get('/metrics')
      const metrics = metricsResponse.text

      // Should contain validation error metrics but with zero values
      expect(metrics).toContain('server_http_request_validation_errors_total')
      expect(metrics).toContain('server_http_response_validation_errors_total')
      // But should not contain any actual error counts
      expect(metrics).not.toMatch(
        /server_http_request_validation_errors_total\{[^}]*\} [1-9]/
      )
      expect(metrics).not.toMatch(
        /server_http_response_validation_errors_total\{[^}]*\} [1-9]/
      )
    })
  })

  describe('Axios Integration', () => {
    beforeEach(() => {
      // Mock axios responses
      mockedAxios.create.mockReturnValue(axiosInstance)
    })

    it('should track axios request metrics', async () => {
      // Set up axios interceptor
      commonMetricsInstance.trackAxiosRequest(axiosInstance)

      // Mock successful response
      const mockResponse = {
        status: 200,
        data: { success: true },
        request: {
          method: 'GET',
          path: '/api/test'
        }
      }

      // Mock the axios request
      jest
        .spyOn(axiosInstance, 'request')
        .mockResolvedValue(mockResponse as any)

      // Make request
      await axiosInstance.get('/api/test')

      // Check that metrics were tracked
      const metrics = await mockRegistry.metrics()
      expect(metrics).toContain('client_http_requests_total')
      expect(metrics).toContain('client_http_request_duration_seconds')
    })

    it('should track axios error metrics', async () => {
      // Set up axios interceptor
      commonMetricsInstance.trackAxiosRequest(axiosInstance)

      // Mock error response
      const mockError = {
        isAxiosError: true,
        request: {
          method: 'POST',
          path: '/api/error'
        },
        response: {
          status: 400
        },
        name: 'AxiosError'
      }

      // Mock the axios request to reject
      jest.spyOn(axiosInstance, 'request').mockRejectedValue(mockError)

      try {
        await axiosInstance.post('/api/error')
      } catch (error) {
        // Expected to throw
      }

      // Check that metrics were tracked
      const metrics = await mockRegistry.metrics()
      expect(metrics).toContain('client_http_requests_total')
    })
  })

  describe('Singleton Instance Integration', () => {
    it('should work with the singleton frontMetrics instance', () => {
      expect(commonMetrics).toBeInstanceOf(CommonMetrics)
      expect(commonMetrics['registry']).toBeDefined()
    })

    it('should have all expected methods on singleton', () => {
      expect(typeof commonMetrics.createMetricsRoute).toBe('function')
      expect(typeof commonMetrics.addMetricsMiddleware).toBe('function')
      expect(typeof commonMetrics.trackHttpRequest).toBe('function')
      expect(typeof commonMetrics.trackApiParsePayloadSafe).toBe('function')
      expect(typeof commonMetrics.trackAxiosRequest).toBe('function')
      expect(typeof commonMetrics.trackAxiosValidation).toBe('function')
    })

    it('should work with Express app using singleton', async () => {
      const testApp = express()
      testApp.use(express.json())

      commonMetrics.addMetricsMiddleware(testApp)
      commonMetrics.createMetricsRoute(testApp)

      testApp.get('/test', (req, res) => {
        res.json({ message: 'test' })
      })

      const response = await request(testApp).get('/test')
      expect(response.status).toBe(200)

      const metricsResponse = await request(testApp).get('/metrics')
      expect(metricsResponse.status).toBe(200)
    })
  })

  describe('Complete Workflow Integration', () => {
    it('should track all metrics in a complete application workflow', async () => {
      // Set up complete Express app
      commonMetricsInstance.addMetricsMiddleware(app)
      commonMetricsInstance.createMetricsRoute(app)

      // Add routes with validation
      const userSchema = z.object({
        name: z.string(),
        email: z.string().email()
      })

      const userResponseSchema = z.object({
        id: z.string(),
        name: z.string(),
        email: z.string()
      })

      const validationMiddleware =
        commonMetricsInstance.trackApiParsePayloadSafe(
          userSchema,
          userResponseSchema
        )

      app.get('/api/users', (req, res) => {
        res.json({ users: [] })
      })

      app.post('/api/users', validationMiddleware, (req, res) => {
        res.json({
          id: '123',
          name: req.body.name,
          email: req.body.email
        })
      })

      // Set up axios with metrics
      const axiosInstance = axios.create()
      commonMetricsInstance.trackAxiosRequest(axiosInstance)

      // Mock axios for external API calls
      jest.spyOn(axiosInstance, 'request').mockResolvedValue({
        status: 200,
        data: { external: 'data' },
        request: { method: 'GET', path: '/external/api' }
      } as any)

      // Simulate complete workflow
      await request(app).get('/api/users')
      await request(app)
        .post('/api/users')
        .send({ name: 'John', email: 'john@example.com' })
      await request(app)
        .post('/api/users')
        .send({ name: 'Jane', email: 'invalid-email' }) // Invalid data

      // External API call
      try {
        await axiosInstance.get('/external/api')
      } catch (error) {
        // Handle error
      }

      // Check all metrics are present
      const metricsResponse = await request(app).get('/metrics')
      const metrics = metricsResponse.text

      // Server metrics
      expect(metrics).toContain('server_http_requests_total')
      expect(metrics).toContain('server_http_request_duration_seconds')

      // Client metrics
      expect(metrics).toContain('client_http_requests_total')
      expect(metrics).toContain('client_http_request_duration_seconds')

      // Validation metrics
      expect(metrics).toContain('server_http_request_validation_errors_total')
      expect(metrics).toContain('server_http_response_validation_errors_total')
    })

    it('should handle high volume of requests', async () => {
      commonMetricsInstance.addMetricsMiddleware(app)
      commonMetricsInstance.createMetricsRoute(app)

      app.get('/api/test', (req, res) => {
        res.json({ message: 'test' })
      })

      // Make many requests
      const requests = Array.from({ length: 100 }, () =>
        request(app).get('/api/test')
      )

      await Promise.all(requests)

      const metricsResponse = await request(app).get('/metrics')
      const metrics = metricsResponse.text

      expect(metrics).toContain('server_http_requests_total')
      // Should have 100 requests
      expect(metrics).toMatch(/server_http_requests_total\{[^}]*\} 100/)
    })

    it('should handle concurrent requests correctly', async () => {
      commonMetricsInstance.addMetricsMiddleware(app)
      commonMetricsInstance.createMetricsRoute(app)

      app.get('/api/slow', (req, res) => {
        setTimeout(() => {
          res.json({ message: 'slow response' })
        }, 10)
      })

      app.get('/api/fast', (req, res) => {
        res.json({ message: 'fast response' })
      })

      // Make concurrent requests
      const slowRequests = Array.from({ length: 5 }, () =>
        request(app).get('/api/slow')
      )
      const fastRequests = Array.from({ length: 10 }, () =>
        request(app).get('/api/fast')
      )

      await Promise.all([...slowRequests, ...fastRequests])

      const metricsResponse = await request(app).get('/metrics')
      const metrics = metricsResponse.text

      expect(metrics).toContain('server_http_requests_total')
      expect(metrics).toContain('server_http_request_duration_seconds')
    })
  })

  describe('Error Handling Integration', () => {
    it('should handle Express route errors gracefully', async () => {
      commonMetricsInstance.addMetricsMiddleware(app)
      commonMetricsInstance.createMetricsRoute(app)

      app.get('/api/error', (req, res) => {
        throw new Error('Route error')
      })

      app.use((err: any, req: any, res: any, next: any) => {
        res.status(500).json({ error: err.message })
      })

      const response = await request(app).get('/api/error')
      expect(response.status).toBe(500)

      const metricsResponse = await request(app).get('/metrics')
      const metrics = metricsResponse.text

      expect(metrics).toContain('server_http_requests_total')
      expect(metrics).toContain('status_code="500"')
    })

    it('should handle axios errors gracefully', async () => {
      const axiosInstance = axios.create()
      commonMetricsInstance.trackAxiosRequest(axiosInstance)

      // Mock axios to always reject
      jest.spyOn(axiosInstance, 'request').mockRejectedValue({
        isAxiosError: true,
        request: { method: 'GET', path: '/api/error' },
        response: { status: 500 },
        name: 'AxiosError'
      })

      try {
        await axiosInstance.get('/api/error')
      } catch (error) {
        // Expected
      }

      const metrics = await mockRegistry.metrics()
      expect(metrics).toContain('client_http_requests_total')
    })
  })
})
