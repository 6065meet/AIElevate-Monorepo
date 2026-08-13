import { describe, expect, it } from 'vitest'
import { maskProperties } from '../maskProperties'

describe('maskProperties', () => {
  describe('basic masking functionality', () => {
    it('should mask specified properties in a simple object', () => {
      const input = {
        name: 'John Doe',
        email: 'john@example.com',
        password: 'secret123',
        age: 30
      }

      const result = maskProperties(input, ['password', 'email'])

      expect(result).toEqual({
        name: 'John Doe',
        email: '*******',
        password: '*******',
        age: 30
      })
    })

    it('should return the same object when no properties to mask', () => {
      const input = {
        name: 'John Doe',
        age: 30
      }

      const result = maskProperties(input, [])

      expect(result).toEqual(input)
    })

    it('should handle non-existent properties gracefully', () => {
      const input = {
        name: 'John Doe',
        age: 30
      }

      const result = maskProperties(input, ['password', 'email'])

      expect(result).toEqual({
        name: 'John Doe',
        age: 30
      })
    })
  })

  describe('nested object masking', () => {
    it('should mask properties in nested objects', () => {
      const input = {
        user: {
          name: 'John Doe',
          credentials: {
            password: 'secret123',
            apiKey: 'abc123'
          }
        },
        config: {
          dbPassword: 'dbsecret'
        }
      }

      const result = maskProperties(input, ['password', 'apiKey', 'dbPassword'])

      expect(result).toEqual({
        user: {
          name: 'John Doe',
          credentials: {
            password: '*******',
            apiKey: '*******'
          }
        },
        config: {
          dbPassword: '*******'
        }
      })
    })

    it('should handle deeply nested objects', () => {
      const input = {
        level1: {
          level2: {
            level3: {
              secret: 'hidden',
              public: 'visible'
            }
          }
        }
      }

      const result = maskProperties(input, ['secret'])

      expect(result).toEqual({
        level1: {
          level2: {
            level3: {
              secret: '*******',
              public: 'visible'
            }
          }
        }
      })
    })
  })

  describe('array handling', () => {
    it('should mask properties in objects within arrays', () => {
      const input = {
        users: [
          { name: 'John', password: 'secret1' },
          { name: 'Jane', password: 'secret2' }
        ]
      }

      const result = maskProperties(input, ['password'])

      expect(result).toEqual({
        users: [
          { name: 'John', password: '*******' },
          { name: 'Jane', password: '*******' }
        ]
      })
    })

    it('should handle nested arrays', () => {
      const input = {
        groups: [
          {
            name: 'Group 1',
            members: [
              { name: 'John', token: 'token1' },
              { name: 'Jane', token: 'token2' }
            ]
          }
        ]
      }

      const result = maskProperties(input, ['token'])

      expect(result).toEqual({
        groups: [
          {
            name: 'Group 1',
            members: [
              { name: 'John', token: '*******' },
              { name: 'Jane', token: '*******' }
            ]
          }
        ]
      })
    })

    it('should handle arrays with primitive values', () => {
      const input = {
        passwords: ['secret1', 'secret2'],
        numbers: [1, 2, 3]
      }

      const result = maskProperties(input, ['password'])

      expect(result).toEqual({
        passwords: ['secret1', 'secret2'],
        numbers: [1, 2, 3]
      })
    })
  })

  describe('edge cases', () => {
    it('should handle null values', () => {
      const input = {
        name: 'John',
        password: null,
        email: 'john@example.com'
      }

      const result = maskProperties(input, ['password'])

      expect(result).toEqual({
        name: 'John',
        password: '*******',
        email: 'john@example.com'
      })
    })

    it('should handle undefined values', () => {
      const input = {
        name: 'John',
        password: undefined,
        email: 'john@example.com'
      }

      const result = maskProperties(input, ['password'])

      expect(result).toEqual({
        name: 'John',
        password: '*******',
        email: 'john@example.com'
      })
    })

    it('should handle empty objects', () => {
      const input = {}

      const result = maskProperties(input, ['password'])

      expect(result).toEqual({})
    })
  })

  describe('data types', () => {
    it('should mask different data types', () => {
      const input = {
        stringSecret: 'secret',
        numberSecret: 12345,
        booleanSecret: true,
        objectSecret: { nested: 'value' },
        arraySecret: [1, 2, 3]
      }

      const result = maskProperties(input, [
        'stringSecret',
        'numberSecret',
        'booleanSecret',
        'objectSecret',
        'arraySecret'
      ])

      expect(result).toEqual({
        stringSecret: '*******',
        numberSecret: '*******',
        booleanSecret: '*******',
        objectSecret: '*******',
        arraySecret: '*******'
      })
    })
  })

  describe('custom mask value', () => {
    it('should use custom mask value when provided', () => {
      const input = {
        password: 'secret123',
        apiKey: 'abc123'
      }

      const result = maskProperties(input, ['password', 'apiKey'], '[REDACTED]')

      expect(result).toEqual({
        password: '[REDACTED]',
        apiKey: '[REDACTED]'
      })
    })

    it('should default to ******* when no custom mask provided', () => {
      const input = {
        password: 'secret123'
      }

      const result = maskProperties(input, ['password'])

      expect(result).toEqual({
        password: '*******'
      })
    })
  })

  describe('immutability', () => {
    it('should not modify the original object', () => {
      const input = {
        name: 'John',
        password: 'secret123'
      }
      const originalInput = JSON.parse(JSON.stringify(input))

      maskProperties(input, ['password'])

      expect(input).toEqual(originalInput)
    })

    it('should not modify nested objects in the original', () => {
      const input = {
        user: {
          name: 'John',
          password: 'secret123'
        }
      }
      const originalInput = JSON.parse(JSON.stringify(input))

      maskProperties(input, ['password'])

      expect(input).toEqual(originalInput)
    })
  })

  describe('case sensitivity', () => {
    it('should be case sensitive when masking properties', () => {
      const input = {
        Password: 'secret1',
        password: 'secret2',
        PASSWORD: 'secret3'
      }

      const result = maskProperties(input, ['password'])

      expect(result).toEqual({
        Password: 'secret1',
        password: '*******',
        PASSWORD: 'secret3'
      })
    })
  })
})
