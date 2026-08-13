import express, { type Request } from 'express'
import client from 'prom-client'
import request from 'supertest'
import { z } from 'zod'
import { CommonMetrics } from '../index'

// Mock the collectDefaultMetrics function
jest.mock('prom-client', () => {
  const actual = jest.requireActual('prom-client')
  return {
    ...actual,
    collectDefaultMetrics: jest.fn()
  }
})

describe('Schema Validation Middleware', () => {
  let app: express.Express
  let commonMetrics: CommonMetrics
  let mockRegistry: client.Registry

  beforeEach(() => {
    mockRegistry = new client.Registry()
    commonMetrics = new CommonMetrics(mockRegistry)
    app = express()
    app.use(express.json())
  })

  afterEach(() => {
    mockRegistry.clear()
  })

  describe('trackApiSchemaAdherance', () => {
    const requestSchema = z
      .object({
        name: z.string(),
        email: z.string().email(),
        age: z.number().min(0).max(120)
      })
      .describe('Request')

    const responseSchema = z
      .object({
        id: z.string(),
        message: z.string(),
        success: z.boolean()
      })
      .describe('Response')

    it('should create a middleware function', () => {
      const middleware = commonMetrics.trackApiParsePayloadSafe(
        requestSchema,
        responseSchema
      )

      expect(typeof middleware).toBe('function')
      expect(middleware.length).toBe(3) // Express middleware signature
    })

    it('should call next() immediately', () => {
      const middleware = commonMetrics.trackApiParsePayloadSafe(
        requestSchema,
        responseSchema
      )
      const mockNext = jest.fn()

      const mockRequest = { body: {} } as Request
      const mockResponse = { json: jest.fn() } as any

      middleware(mockRequest, mockResponse, mockNext)

      expect(mockNext).toHaveBeenCalledTimes(1)
      expect(mockNext).toHaveBeenCalledWith()
    })

    it('should wrap the response.json method', () => {
      const middleware = commonMetrics.trackApiParsePayloadSafe(
        requestSchema,
        responseSchema
      )

      const mockRequest = { body: {} } as Request
      const mockResponse = {
        json: jest.fn().mockReturnThis(),
        status: jest.fn().mockReturnThis()
      } as any

      const originalJson = mockResponse.json

      middleware(mockRequest, mockResponse, jest.fn())

      expect(mockResponse.json).not.toBe(originalJson)
      expect(typeof mockResponse.json).toBe('function')
    })

    it('should validate request body against request schema', () => {
      const middleware = commonMetrics.trackApiParsePayloadSafe(
        requestSchema,
        responseSchema
      )

      const invalidRequest = {
        body: {
          name: 'John',
          email: 'invalid-email',
          age: 'not-a-number'
        }
      } as Request

      const mockResponse = { json: jest.fn() } as any
      const requestErrorCounter =
        commonMetrics['metrics'].http.server.validation.request
      const incSpy = jest
        .spyOn(requestErrorCounter, 'labels')
        .mockReturnValue({ inc: jest.fn() } as any)

      middleware(invalidRequest, mockResponse, jest.fn())

      expect(incSpy).toHaveBeenCalledWith('Request', 'email', 'invalid_format')
      expect(incSpy).toHaveBeenCalledWith('Request', 'age', 'invalid_type')
    })

    it('should validate response data against response schema', () => {
      const middleware = commonMetrics.trackApiParsePayloadSafe(
        requestSchema,
        responseSchema
      )

      const mockRequest = {
        body: { name: 'John', email: 'john@example.com', age: 25 }
      } as Request
      const mockResponse = {
        json: jest.fn().mockReturnThis(),
        status: jest.fn().mockReturnThis()
      } as any

      const responseErrorCounter =
        commonMetrics['metrics'].http.server.validation.response
      const incSpy = jest
        .spyOn(responseErrorCounter, 'labels')
        .mockReturnValue({ inc: jest.fn() } as any)

      middleware(mockRequest, mockResponse, jest.fn())

      // Call the wrapped json method with invalid data
      const invalidResponseData = {
        id: 123, // should be string
        message: 'Success',
        success: 'yes' // should be boolean
      }

      mockResponse.json(invalidResponseData)

      expect(incSpy).toHaveBeenCalledWith('Response', 'id', 'invalid_type')
      expect(incSpy).toHaveBeenCalledWith('Response', 'success', 'invalid_type')
    })

    it('should not increment counters for valid data', () => {
      const middleware = commonMetrics.trackApiParsePayloadSafe(
        requestSchema,
        responseSchema
      )

      const validRequest = {
        body: {
          name: 'John',
          email: 'john@example.com',
          age: 25
        }
      } as Request

      const mockResponse = {
        json: jest.fn().mockReturnThis(),
        status: jest.fn().mockReturnThis()
      } as any

      const requestErrorCounter =
        commonMetrics['metrics'].http.server.validation.request
      const responseErrorCounter =
        commonMetrics['metrics'].http.server.validation.response
      const requestIncSpy = jest
        .spyOn(requestErrorCounter, 'labels')
        .mockReturnValue({ inc: jest.fn() } as any)
      const responseIncSpy = jest
        .spyOn(responseErrorCounter, 'labels')
        .mockReturnValue({ inc: jest.fn() } as any)

      middleware(validRequest, mockResponse, jest.fn())

      // Call with valid response data
      const validResponseData = {
        id: '123',
        message: 'Success',
        success: true
      }

      mockResponse.json(validResponseData)

      expect(requestIncSpy).not.toHaveBeenCalled()
      expect(responseIncSpy).not.toHaveBeenCalled()
    })

    it('should handle multiple validation errors', () => {
      const middleware = commonMetrics.trackApiParsePayloadSafe(
        requestSchema,
        responseSchema
      )

      const invalidRequest = {
        body: {
          name: 123, // should be string
          email: 'not-an-email', // invalid email
          age: -5 // negative age
        }
      } as Request

      const mockResponse = { json: jest.fn() } as any
      const requestErrorCounter =
        commonMetrics['metrics'].http.server.validation.request
      const incSpy = jest
        .spyOn(requestErrorCounter, 'labels')
        .mockReturnValue({ inc: jest.fn() } as any)

      middleware(invalidRequest, mockResponse, jest.fn())

      expect(incSpy).toHaveBeenCalledWith('Request', 'name', 'invalid_type')
      expect(incSpy).toHaveBeenCalledWith('Request', 'email', 'invalid_format')
      expect(incSpy).toHaveBeenCalledWith('Request', 'age', 'too_small')
    })

    it('should handle nested object validation errors', () => {
      const nestedRequestSchema = z
        .object({
          user: z.object({
            profile: z.object({
              name: z.string(),
              age: z.number()
            })
          })
        })
        .describe('NestedRequest')

      const middleware = commonMetrics.trackApiParsePayloadSafe(
        nestedRequestSchema,
        responseSchema
      )

      const invalidRequest = {
        body: {
          user: {
            profile: {
              name: 123, // should be string
              age: 'not-a-number' // should be number
            }
          }
        }
      } as Request

      const mockResponse = { json: jest.fn() } as any
      const requestErrorCounter =
        commonMetrics['metrics'].http.server.validation.request
      const incSpy = jest
        .spyOn(requestErrorCounter, 'labels')
        .mockReturnValue({ inc: jest.fn() } as any)

      middleware(invalidRequest, mockResponse, jest.fn())

      expect(incSpy).toHaveBeenCalledWith(
        'NestedRequest',
        'user.profile.name',
        'invalid_type'
      )
      expect(incSpy).toHaveBeenCalledWith(
        'NestedRequest',
        'user.profile.age',
        'invalid_type'
      )
    })

    it('should handle array validation errors', () => {
      const arrayRequestSchema = z
        .object({
          items: z.array(z.string()),
          count: z.number()
        })
        .describe('ArrayRequest')

      const middleware = commonMetrics.trackApiParsePayloadSafe(
        arrayRequestSchema,
        responseSchema
      )

      const invalidRequest = {
        body: {
          items: ['valid', 123, 'also-valid'], // mixed types
          count: 'not-a-number'
        }
      } as Request

      const mockResponse = { json: jest.fn() } as any
      const requestErrorCounter =
        commonMetrics['metrics'].http.server.validation.request
      const incSpy = jest
        .spyOn(requestErrorCounter, 'labels')
        .mockReturnValue({ inc: jest.fn() } as any)

      middleware(invalidRequest, mockResponse, jest.fn())

      expect(incSpy).toHaveBeenCalledWith(
        'ArrayRequest',
        'items.1',
        'invalid_type'
      )
      expect(incSpy).toHaveBeenCalledWith(
        'ArrayRequest',
        'count',
        'invalid_type'
      )
    })

    it('should preserve original response.json behavior', () => {
      const middleware = commonMetrics.trackApiParsePayloadSafe(
        requestSchema,
        responseSchema
      )

      const mockRequest = {
        body: { name: 'John', email: 'john@example.com', age: 25 }
      } as Request
      const mockResponse = {
        json: jest.fn().mockReturnValue('original-return'),
        status: jest.fn().mockReturnThis()
      } as any

      const originalJson = mockResponse.json

      middleware(mockRequest, mockResponse, jest.fn())

      const result = mockResponse.json({
        id: '123',
        message: 'Success',
        success: true
      })

      expect(result).toBe('original-return')
      expect(originalJson).toHaveBeenCalledWith({
        id: '123',
        message: 'Success',
        success: true
      })
    })

    it('should work with Express app integration', async () => {
      const middleware = commonMetrics.trackApiParsePayloadSafe(
        requestSchema,
        responseSchema
      )

      app.post('/test', middleware, (req, res) => {
        res.json({
          id: '123',
          message: 'Success',
          success: true
        })
      })

      const response = await request(app).post('/test').send({
        name: 'John',
        email: 'john@example.com',
        age: 25
      })

      expect(response.status).toBe(200)
      expect(response.body).toEqual({
        id: '123',
        message: 'Success',
        success: true
      })
    })

    it('should track validation errors in Express app', async () => {
      const middleware = commonMetrics.trackApiParsePayloadSafe(
        requestSchema,
        responseSchema
      )

      app.post('/test', middleware, (req, res) => {
        res.json({ id: '123', message: 'Success', success: true })
      })

      const requestErrorCounter =
        commonMetrics['metrics'].http.server.validation.request
      const incSpy = jest
        .spyOn(requestErrorCounter, 'labels')
        .mockReturnValue({ inc: jest.fn() } as any)

      await request(app).post('/test').send({
        name: 'John',
        email: 'invalid-email',
        age: 'not-a-number'
      })

      expect(incSpy).toHaveBeenCalledWith('Request', 'email', 'invalid_format')
      expect(incSpy).toHaveBeenCalledWith('Request', 'age', 'invalid_type')
    })

    it('should handle different Zod error codes', () => {
      const complexSchema = z
        .object({
          email: z.string().email(),
          age: z.number().min(18).max(65),
          name: z.string().min(1),
          foo: z.object({
            bar: z.string()
          }),
          optional: z.string().optional()
        })
        .describe('ComplexRequest')

      const middleware = commonMetrics.trackApiParsePayloadSafe(
        complexSchema,
        responseSchema
      )

      const invalidRequest = {
        body: {
          email: 'not-an-email',
          age: 16, // too small
          name: '', // too short
          optional: 123 // wrong type
        }
      } as Request

      const mockResponse = { json: jest.fn() } as any
      const requestErrorCounter =
        commonMetrics['metrics'].http.server.validation.request
      const incSpy = jest
        .spyOn(requestErrorCounter, 'labels')
        .mockReturnValue({ inc: jest.fn() } as any)

      middleware(invalidRequest, mockResponse, jest.fn())

      expect(incSpy).toHaveBeenCalledWith(
        'ComplexRequest',
        'email',
        'invalid_format'
      )
      expect(incSpy).toHaveBeenCalledWith('ComplexRequest', 'age', 'too_small')
      expect(incSpy).toHaveBeenCalledWith('ComplexRequest', 'name', 'too_small')
      expect(incSpy).toHaveBeenCalledWith(
        'ComplexRequest',
        'optional',
        'invalid_type'
      )
    })
  })
})
