import type { NextFunction, Request, Response } from 'express'
import Joi from 'joi'
import { z } from 'zod'
import { validate, validateBody } from '../../middlewares/validate'

describe('validate middleware', () => {
  let mockRequest: Partial<Request>
  let mockResponse: Partial<Response>
  let mockNext: NextFunction

  beforeEach(() => {
    mockRequest = { body: {} }
    mockResponse = {
      status: jest.fn().mockReturnThis(),
      json: jest.fn()
    }
    mockNext = jest.fn()
  })

  describe('validate (Joi)', () => {
    const testSchema = Joi.object({
      name: Joi.string().required(),
      age: Joi.number().required()
    })

    it('should call next() when validation passes', () => {
      mockRequest.body = { name: 'John', age: 30 }

      const middleware = validate(testSchema)
      middleware(mockRequest as Request, mockResponse as Response, mockNext)

      expect(mockNext).toHaveBeenCalled()
      expect(mockResponse.status).not.toHaveBeenCalled()
      expect(mockResponse.json).not.toHaveBeenCalled()
    })

    it('should return 400 error when validation fails', () => {
      mockRequest.body = { name: 'John' } // missing age

      const middleware = validate(testSchema)
      middleware(mockRequest as Request, mockResponse as Response, mockNext)

      expect(mockResponse.status).toHaveBeenCalledWith(400)
      expect(mockResponse.json).toHaveBeenCalledWith({
        error: expect.stringContaining('age')
      })
      expect(mockNext).not.toHaveBeenCalled()
    })

    it('should return multiple validation errors joined by comma', () => {
      mockRequest.body = {} // missing both name and age

      const middleware = validate(testSchema)
      middleware(mockRequest as Request, mockResponse as Response, mockNext)

      expect(mockResponse.status).toHaveBeenCalledWith(400)
      expect(mockResponse.json).toHaveBeenCalledWith({
        error: expect.stringMatching(/.*name.*age.*|.*age.*name.*/)
      })
      expect(mockNext).not.toHaveBeenCalled()
    })

    it('should update req.body with validated value', () => {
      const inputData = { name: 'John', age: 30, extra: 'field' }
      mockRequest.body = inputData

      const schemaWithStrip = Joi.object({
        name: Joi.string().required(),
        age: Joi.number().required()
      }).options({ stripUnknown: true })

      const middleware = validate(schemaWithStrip)
      middleware(mockRequest as Request, mockResponse as Response, mockNext)

      expect(mockRequest.body).toEqual({ name: 'John', age: 30 })
      expect(mockNext).toHaveBeenCalled()
    })
  })

  describe('validateBody (Zod)', () => {
    const testSchema = z.object({
      name: z.string(),
      age: z.number()
    })

    it('should call next() when validation passes', () => {
      mockRequest.body = { name: 'John', age: 30 }

      const middleware = validateBody(testSchema)
      middleware(mockRequest as Request, mockResponse as Response, mockNext)

      expect(mockNext).toHaveBeenCalled()
      expect(mockResponse.status).not.toHaveBeenCalled()
      expect(mockResponse.json).not.toHaveBeenCalled()
    })

    it('should handle ZodError exceptions correctly', () => {
      mockRequest.body = { name: 'John', age: 'not-a-number' }

      const middleware = validateBody(testSchema)
      middleware(mockRequest as Request, mockResponse as Response, mockNext)

      expect(mockResponse.status).toHaveBeenCalledWith(400)
      expect(mockResponse.json).toHaveBeenCalledWith({
        success: false,
        error: expect.stringContaining('Validation failed:')
      })
      expect(mockNext).not.toHaveBeenCalled()
    })

    it('should handle multiple validation errors', () => {
      mockRequest.body = { name: 123, age: 'not-a-number' }

      const middleware = validateBody(testSchema)
      middleware(mockRequest as Request, mockResponse as Response, mockNext)

      expect(mockResponse.status).toHaveBeenCalledWith(400)
      expect(mockResponse.json).toHaveBeenCalledWith({
        success: false,
        error: expect.stringMatching(/Validation failed:.*name.*age/)
      })
      expect(mockNext).not.toHaveBeenCalled()
    })

    it('should update req.body with validated data', () => {
      const inputData = { name: 'John', age: 30 }
      mockRequest.body = inputData

      const middleware = validateBody(testSchema)
      middleware(mockRequest as Request, mockResponse as Response, mockNext)

      expect(mockRequest.body).toEqual({ name: 'John', age: 30 })
      expect(mockNext).toHaveBeenCalled()
    })

    it('should handle non-ZodError exceptions and return generic error message', () => {
      // This test specifically covers line 37 in validate.ts
      const faultySchema = {
        parse: jest.fn(() => {
          throw new Error('Some unexpected error')
        })
      } as unknown as z.ZodSchema<any>

      mockRequest.body = { name: 'John', age: 30 }

      const middleware = validateBody(faultySchema)
      middleware(mockRequest as Request, mockResponse as Response, mockNext)

      expect(mockResponse.status).toHaveBeenCalledWith(400)
      expect(mockResponse.json).toHaveBeenCalledWith({
        success: false,
        error: 'Validation failed: Invalid data'
      })
      expect(mockNext).not.toHaveBeenCalled()
    })

    it('should handle non-Error exceptions', () => {
      // This also covers line 37 when a non-Error object is thrown
      const faultySchema = {
        parse: jest.fn(() => {
          throw 'String error'
        })
      } as unknown as z.ZodSchema<any>

      mockRequest.body = { name: 'John', age: 30 }

      const middleware = validateBody(faultySchema)
      middleware(mockRequest as Request, mockResponse as Response, mockNext)

      expect(mockResponse.status).toHaveBeenCalledWith(400)
      expect(mockResponse.json).toHaveBeenCalledWith({
        success: false,
        error: 'Validation failed: Invalid data'
      })
      expect(mockNext).not.toHaveBeenCalled()
    })

    it('should handle nested object validation errors correctly', () => {
      const nestedSchema = z.object({
        user: z.object({
          profile: z.object({
            name: z.string(),
            age: z.number()
          })
        })
      })

      mockRequest.body = {
        user: {
          profile: {
            name: 123,
            age: 'not-a-number'
          }
        }
      }

      const middleware = validateBody(nestedSchema)
      middleware(mockRequest as Request, mockResponse as Response, mockNext)

      expect(mockResponse.status).toHaveBeenCalledWith(400)
      expect(mockResponse.json).toHaveBeenCalledWith({
        success: false,
        error: expect.stringMatching(
          /Validation failed:.*user\.profile\.name.*user\.profile\.age/
        )
      })
      expect(mockNext).not.toHaveBeenCalled()
    })

    it('should handle array validation errors correctly', () => {
      const arraySchema = z.object({
        items: z.array(z.string())
      })

      mockRequest.body = {
        items: ['valid', 123, 'another-valid', null]
      }

      const middleware = validateBody(arraySchema)
      middleware(mockRequest as Request, mockResponse as Response, mockNext)

      expect(mockResponse.status).toHaveBeenCalledWith(400)
      expect(mockResponse.json).toHaveBeenCalledWith({
        success: false,
        error: expect.stringMatching(/Validation failed:.*items\.1.*items\.3/)
      })
      expect(mockNext).not.toHaveBeenCalled()
    })
  })
})
