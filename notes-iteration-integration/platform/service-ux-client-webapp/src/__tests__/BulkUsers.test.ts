import { describe, expect, it } from 'vitest'
import { UserDomain } from '@/library-common-resources/validators/domains/User'
import { USER_ROLES } from '@/src/constants/UserRoles'

describe('BulkUsers Schemas', () => {
  describe('UserDomain.validators.UsersBulkUpdateRequestSchema', () => {
    it('validates a valid request', () => {
      const validRequest: UserDomain.UsersBulkUpdateRequest = {
        emails: ['user1@example.com', 'user2@example.com'],
        properties: {
          active: true,
          roles: [USER_ROLES.ADMIN]
        }
      }

      const result =
        UserDomain.validators.UsersBulkUpdateRequestSchema.safeParse(
          validRequest
        )
      expect(result.success).toBe(true)
    })

    it('rejects request with invalid emails', () => {
      const invalidRequest = {
        emails: ['invalid-email', 'user@example.com'],
        properties: {
          active: true,
          roles: [USER_ROLES.ADMIN]
        }
      }

      const result =
        UserDomain.validators.UsersBulkUpdateRequestSchema.safeParse(
          invalidRequest
        )
      expect(result.success).toBe(false)
      if (!result.success) {
        expect(result.error.issues[0].message).toBe('Invalid email address')
      }
    })

    it('rejects request with missing required properties', () => {
      const invalidRequest = {
        emails: ['user1@example.com']
        // missing properties object
      }

      const result =
        UserDomain.validators.UsersBulkUpdateRequestSchema.safeParse(
          invalidRequest
        )
      expect(result.success).toBe(false)
    })

    it('rejects request with incorrect property types', () => {
      const invalidRequest = {
        emails: ['user1@example.com'],
        properties: {
          active: 'true', // should be boolean
          roles: [USER_ROLES.ADMIN]
        }
      }

      const result =
        UserDomain.validators.UsersBulkUpdateRequestSchema.safeParse(
          invalidRequest
        )
      expect(result.success).toBe(false)
    })
  })

  describe('UserDomain.validators.UsersBulkUpdateResponseSchema', () => {
    it('validates a successful response', () => {
      const validResponse: UserDomain.UsersBulkUpdateResponse = {
        success: true,
        message: 'Users updated successfully'
      }

      const result =
        UserDomain.validators.UsersBulkUpdateResponseSchema.safeParse(
          validResponse
        )
      expect(result.success).toBe(true)
    })

    it('validates a failure response', () => {
      const validResponse: UserDomain.UsersBulkUpdateResponse = {
        success: false,
        message: 'Failed to update users'
      }

      const result =
        UserDomain.validators.UsersBulkUpdateResponseSchema.safeParse(
          validResponse
        )
      expect(result.success).toBe(true)
    })

    it('rejects response with missing required fields', () => {
      const invalidResponse = {
        // missing success field
        message: 'Users updated successfully'
      }

      const result =
        UserDomain.validators.UsersBulkUpdateResponseSchema.safeParse(
          invalidResponse
        )
      expect(result.success).toBe(false)
    })
  })

  describe('UserDomain.validators.UsersBulkDeleteRequestSchema', () => {
    it('validates a valid request', () => {
      const validRequest: UserDomain.UsersBulkDeleteRequest = {
        emails: ['user1@example.com', 'user2@example.com']
      }

      const result =
        UserDomain.validators.UsersBulkDeleteRequestSchema.safeParse(
          validRequest
        )
      expect(result.success).toBe(true)
    })

    it('validates a request with empty emails array', () => {
      const request = {
        emails: []
      }

      const result =
        UserDomain.validators.UsersBulkDeleteRequestSchema.safeParse(request)
      expect(result.success).toBe(true)
    })

    it('rejects request with invalid emails', () => {
      const invalidRequest = {
        emails: ['invalid-email', 'user@example.com']
      }

      const result =
        UserDomain.validators.UsersBulkDeleteRequestSchema.safeParse(
          invalidRequest
        )
      expect(result.success).toBe(false)
      if (!result.success) {
        expect(result.error.issues[0].message).toBe('Invalid email address')
      }
    })
  })

  describe('UserDomain.validators.UsersBulkDeleteResponseSchema', () => {
    it('validates a successful response with boolean success', () => {
      const validResponse: UserDomain.UsersBulkDeleteResponse = {
        success: true,
        deleted: 5,
        failed: 0,
        message: 'Users deleted successfully'
      }

      const result =
        UserDomain.validators.UsersBulkDeleteResponseSchema.safeParse(
          validResponse
        )
      expect(result.success).toBe(true)
    })

    it('validates a successful response with numeric success', () => {
      const validResponse = {
        success: 5, // numeric success value
        deleted: 5,
        message: 'Users deleted successfully'
      }

      const result =
        UserDomain.validators.UsersBulkDeleteResponseSchema.safeParse(
          validResponse
        )
      expect(result.success).toBe(true)
    })

    it('validates a response with errors', () => {
      const validResponse: UserDomain.UsersBulkDeleteResponse = {
        success: false,
        deleted: 3,
        failed: 2,
        errors: [
          { email: 'user1@example.com', reason: 'User not found' },
          { email: 'user2@example.com', reason: 'Permission denied' }
        ],
        message: 'Some users could not be deleted'
      }

      const result =
        UserDomain.validators.UsersBulkDeleteResponseSchema.safeParse(
          validResponse
        )
      expect(result.success).toBe(true)
    })

    it('rejects response with missing required fields', () => {
      const invalidResponse = {
        // missing success field
        deleted: 5,
        message: 'Users deleted successfully'
      }

      const result =
        UserDomain.validators.UsersBulkDeleteResponseSchema.safeParse(
          invalidResponse
        )
      expect(result.success).toBe(false)
    })
  })
})
