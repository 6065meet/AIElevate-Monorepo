import type { NextFunction, Request, Response } from 'express'
import { validateEmailParam } from '../../middlewares/validateParams'

// Mock the validateEmail function
jest.mock('../../lib/emailValidation', () => ({
  validateEmail: jest.fn()
}))

import { validateEmail } from '../../lib/emailValidation'

const mockValidateEmail = validateEmail as jest.MockedFunction<
  typeof validateEmail
>

describe('validateEmailParam', () => {
  let mockRequest: Partial<Request>
  let mockResponse: Partial<Response>
  let mockNext: jest.MockedFunction<NextFunction>

  beforeEach(() => {
    mockRequest = {
      params: {}
    }
    mockResponse = {
      status: jest.fn().mockReturnThis(),
      json: jest.fn().mockReturnThis()
    }
    mockNext = jest.fn()
    jest.clearAllMocks()
  })

  describe('with default parameter name (email)', () => {
    it('should call next() when email is valid', () => {
      mockRequest.params = { email: 'Test@Example.com' }
      mockValidateEmail.mockReturnValue(true)

      const middleware = validateEmailParam()
      middleware(mockRequest as Request, mockResponse as Response, mockNext)

      expect(mockValidateEmail).toHaveBeenCalledWith('Test@Example.com')
      expect(mockRequest.params.email).toBe('test@example.com') // Should be lowercase
      expect(mockNext).toHaveBeenCalledTimes(1)
      expect(mockResponse.status).not.toHaveBeenCalled()
      expect(mockResponse.json).not.toHaveBeenCalled()
    })

    it('should return 400 when email parameter is missing', () => {
      mockRequest.params = {}

      const middleware = validateEmailParam()
      middleware(mockRequest as Request, mockResponse as Response, mockNext)

      expect(mockResponse.status).toHaveBeenCalledWith(400)
      expect(mockResponse.json).toHaveBeenCalledWith({
        error: 'Missing required parameter: email'
      })
      expect(mockNext).not.toHaveBeenCalled()
      expect(mockValidateEmail).not.toHaveBeenCalled()
    })

    it('should return 400 when email parameter is empty string', () => {
      mockRequest.params = { email: '' }

      const middleware = validateEmailParam()
      middleware(mockRequest as Request, mockResponse as Response, mockNext)

      expect(mockResponse.status).toHaveBeenCalledWith(400)
      expect(mockResponse.json).toHaveBeenCalledWith({
        error: 'Missing required parameter: email'
      })
      expect(mockNext).not.toHaveBeenCalled()
      expect(mockValidateEmail).not.toHaveBeenCalled()
    })

    it('should return 400 when email format is invalid', () => {
      mockRequest.params = { email: 'invalid-email' }
      mockValidateEmail.mockReturnValue(false)

      const middleware = validateEmailParam()
      middleware(mockRequest as Request, mockResponse as Response, mockNext)

      expect(mockValidateEmail).toHaveBeenCalledWith('invalid-email')
      expect(mockResponse.status).toHaveBeenCalledWith(400)
      expect(mockResponse.json).toHaveBeenCalledWith({
        error: 'Invalid request, a valid email address is a required parameter.'
      })
      expect(mockNext).not.toHaveBeenCalled()
      expect(mockRequest.params.email).toBe('invalid-email') // Should not be modified
    })

    it('should normalize valid email to lowercase', () => {
      mockRequest.params = { email: 'John.Doe@EXAMPLE.COM' }
      mockValidateEmail.mockReturnValue(true)

      const middleware = validateEmailParam()
      middleware(mockRequest as Request, mockResponse as Response, mockNext)

      expect(mockValidateEmail).toHaveBeenCalledWith('John.Doe@EXAMPLE.COM')
      expect(mockRequest.params.email).toBe('john.doe@example.com')
      expect(mockNext).toHaveBeenCalledTimes(1)
    })
  })

  describe('with custom parameter name', () => {
    it('should validate custom parameter name', () => {
      mockRequest.params = { userEmail: 'test@example.com' }
      mockValidateEmail.mockReturnValue(true)

      const middleware = validateEmailParam('userEmail')
      middleware(mockRequest as Request, mockResponse as Response, mockNext)

      expect(mockValidateEmail).toHaveBeenCalledWith('test@example.com')
      expect(mockRequest.params.userEmail).toBe('test@example.com')
      expect(mockNext).toHaveBeenCalledTimes(1)
    })

    it('should return error with custom parameter name when missing', () => {
      mockRequest.params = {}

      const middleware = validateEmailParam('userEmail')
      middleware(mockRequest as Request, mockResponse as Response, mockNext)

      expect(mockResponse.status).toHaveBeenCalledWith(400)
      expect(mockResponse.json).toHaveBeenCalledWith({
        error: 'Missing required parameter: userEmail'
      })
      expect(mockNext).not.toHaveBeenCalled()
    })

    it('should return error when custom parameter email is invalid', () => {
      mockRequest.params = { userEmail: 'invalid-email' }
      mockValidateEmail.mockReturnValue(false)

      const middleware = validateEmailParam('userEmail')
      middleware(mockRequest as Request, mockResponse as Response, mockNext)

      expect(mockValidateEmail).toHaveBeenCalledWith('invalid-email')
      expect(mockResponse.status).toHaveBeenCalledWith(400)
      expect(mockResponse.json).toHaveBeenCalledWith({
        error: 'Invalid request, a valid email address is a required parameter.'
      })
      expect(mockNext).not.toHaveBeenCalled()
    })
  })

  describe('edge cases', () => {
    it('should handle undefined params object', () => {
      mockRequest.params = undefined as any

      const middleware = validateEmailParam()
      middleware(mockRequest as Request, mockResponse as Response, mockNext)

      expect(mockResponse.status).toHaveBeenCalledWith(400)
      expect(mockResponse.json).toHaveBeenCalledWith({
        error: 'Missing required parameter: email'
      })
      expect(mockNext).not.toHaveBeenCalled()
    })

    it('should handle null email parameter', () => {
      mockRequest.params = { email: null as any }

      const middleware = validateEmailParam()
      middleware(mockRequest as Request, mockResponse as Response, mockNext)

      expect(mockResponse.status).toHaveBeenCalledWith(400)
      expect(mockResponse.json).toHaveBeenCalledWith({
        error: 'Missing required parameter: email'
      })
      expect(mockNext).not.toHaveBeenCalled()
    })

    it('should handle validateEmail throwing an error', () => {
      mockRequest.params = { email: 'test@example.com' }
      mockValidateEmail.mockImplementation(() => {
        throw new Error('Validation error')
      })

      expect(() => {
        const middleware = validateEmailParam()
        middleware(mockRequest as Request, mockResponse as Response, mockNext)
      }).toThrow('Validation error')

      expect(mockNext).not.toHaveBeenCalled()
      expect(mockResponse.status).not.toHaveBeenCalled()
    })

    it('should preserve other parameters while normalizing email', () => {
      mockRequest.params = {
        email: 'Test@EXAMPLE.com',
        id: '123',
        otherParam: 'value'
      }
      mockValidateEmail.mockReturnValue(true)

      const middleware = validateEmailParam()
      middleware(mockRequest as Request, mockResponse as Response, mockNext)

      expect(mockRequest.params.email).toBe('test@example.com')
      expect(mockRequest.params.id).toBe('123')
      expect(mockRequest.params.otherParam).toBe('value')
      expect(mockNext).toHaveBeenCalledTimes(1)
    })
  })

  describe('integration scenarios', () => {
    it('should work correctly in Express route simulation', () => {
      // Simulate common email formats
      const testEmails = [
        'user@example.com',
        'USER@EXAMPLE.COM',
        'Test.Email+Tag@example.co.uk',
        'user123@sub.domain.com'
      ]

      testEmails.forEach(email => {
        mockRequest.params = { email }
        mockValidateEmail.mockReturnValue(true)
        mockNext.mockClear()

        const middleware = validateEmailParam()
        middleware(mockRequest as Request, mockResponse as Response, mockNext)

        expect(mockNext).toHaveBeenCalledTimes(1)
        expect(mockRequest.params.email).toBe(email.toLowerCase())
      })
    })

    it('should reject common invalid email formats', () => {
      const invalidEmails = [
        'not-an-email',
        '@example.com',
        'user@',
        'user space@example.com',
        'user..double.dot@example.com'
      ]

      invalidEmails.forEach(email => {
        mockRequest.params = { email }
        mockValidateEmail.mockReturnValue(false)
        mockNext.mockClear()
        ;(mockResponse.status as jest.Mock).mockClear()
        ;(mockResponse.json as jest.Mock).mockClear()

        const middleware = validateEmailParam()
        middleware(mockRequest as Request, mockResponse as Response, mockNext)

        expect(mockResponse.status).toHaveBeenCalledWith(400)
        expect(mockResponse.json).toHaveBeenCalledWith({
          error:
            'Invalid request, a valid email address is a required parameter.'
        })
        expect(mockNext).not.toHaveBeenCalled()
      })
    })
  })
})
