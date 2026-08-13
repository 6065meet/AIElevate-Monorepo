import { describe, expect, it } from 'vitest'
import {
  camelToSnake,
  convertKeysToCamel,
  convertKeysToSnake,
  snakeToCamel
} from '../convertKeys'

describe('caseConverter', () => {
  describe('camelToSnake', () => {
    it('should convert camelCase to snake_case', () => {
      expect(camelToSnake('firstName')).toBe('first_name')
      expect(camelToSnake('organizationId')).toBe('organization_id')
      expect(camelToSnake('connectionId')).toBe('connection_id')
      expect(camelToSnake('frequencyStartTime')).toBe('frequency_start_time')
    })

    it('should handle single words', () => {
      expect(camelToSnake('name')).toBe('name')
      expect(camelToSnake('id')).toBe('id')
    })
  })

  describe('snakeToCamel', () => {
    it('should convert snake_case to camelCase', () => {
      expect(snakeToCamel('first_name')).toBe('firstName')
      expect(snakeToCamel('organization_id')).toBe('organizationId')
      expect(snakeToCamel('connection_id')).toBe('connectionId')
      expect(snakeToCamel('frequency_start_time')).toBe('frequencyStartTime')
    })

    it('should handle single words', () => {
      expect(snakeToCamel('name')).toBe('name')
      expect(snakeToCamel('id')).toBe('id')
    })
  })

  describe('convertKeysToSnake', () => {
    it('should convert object keys from camelCase to snake_case', () => {
      const input = {
        organizationId: 'org-123',
        connectionId: 'conn-456',
        frequencyStartTime: '09:00:00',
        administrators: ['admin1', 'admin2']
      }

      const expected = {
        organization_id: 'org-123',
        connection_id: 'conn-456',
        frequency_start_time: '09:00:00',
        administrators: ['admin1', 'admin2']
      }

      expect(convertKeysToSnake(input)).toEqual(expected)
    })

    it('should handle nested objects', () => {
      const input = {
        organizationData: {
          connectionId: 'conn-123',
          ehrVendorId: 'vendor-456'
        },
        userInfo: {
          firstName: 'John',
          lastName: 'Doe'
        }
      }

      const expected = {
        organization_data: {
          connection_id: 'conn-123',
          ehr_vendor_id: 'vendor-456'
        },
        user_info: {
          first_name: 'John',
          last_name: 'Doe'
        }
      }

      expect(convertKeysToSnake(input)).toEqual(expected)
    })

    it('should handle arrays', () => {
      const input = {
        organizations: [
          { organizationId: 'org-1', connectionId: 'conn-1' },
          { organizationId: 'org-2', connectionId: 'conn-2' }
        ]
      }

      const expected = {
        organizations: [
          { organization_id: 'org-1', connection_id: 'conn-1' },
          { organization_id: 'org-2', connection_id: 'conn-2' }
        ]
      }

      expect(convertKeysToSnake(input)).toEqual(expected)
    })
  })

  describe('convertKeysToCamel', () => {
    it('should convert object keys from snake_case to camelCase', () => {
      const input = {
        organization_id: 'org-123',
        connection_id: 'conn-456',
        frequency_start_time: '09:00:00',
        administrators: ['admin1', 'admin2']
      }

      const expected = {
        organizationId: 'org-123',
        connectionId: 'conn-456',
        frequencyStartTime: '09:00:00',
        administrators: ['admin1', 'admin2']
      }

      expect(convertKeysToCamel(input)).toEqual(expected)
    })

    it('should handle nested objects', () => {
      const input = {
        organization_data: {
          connection_id: 'conn-123',
          ehr_vendor_id: 'vendor-456'
        },
        user_info: {
          first_name: 'John',
          last_name: 'Doe'
        }
      }

      const expected = {
        organizationData: {
          connectionId: 'conn-123',
          ehrVendorId: 'vendor-456'
        },
        userInfo: {
          firstName: 'John',
          lastName: 'Doe'
        }
      }

      expect(convertKeysToCamel(input)).toEqual(expected)
    })

    it('should preserve Date objects', () => {
      const date = new Date()
      const input = {
        created_at: date,
        organization_id: 'org-123'
      }

      const result = convertKeysToCamel(input)
      expect(result.createdAt).toBe(date)
      expect(result.organizationId).toBe('org-123')
    })
  })
})
