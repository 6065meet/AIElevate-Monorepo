import { describe, expect, it } from 'vitest'
import { deepMerge } from './deepMerge'

describe('deepMerge', () => {
  describe('Object merging', () => {
    it('should merge simple objects', () => {
      const obj1 = { a: 1, b: 2 }
      const obj2 = { c: 3, d: 4 }
      const result = deepMerge([obj1, obj2])

      expect(result).toEqual({ a: 1, b: 2, c: 3, d: 4 })
    })

    it('should override properties from left to right', () => {
      const obj1 = { a: 1, b: 2 }
      const obj2 = { b: 3, c: 4 }
      const result = deepMerge([obj1, obj2])

      expect(result).toEqual({ a: 1, b: 3, c: 4 })
    })

    it('should merge nested objects deeply', () => {
      const obj1 = {
        user: { name: 'John', age: 30 },
        settings: { theme: 'dark' }
      }
      const obj2 = {
        user: { email: 'john@example.com' },
        settings: { notifications: true }
      }
      const result = deepMerge([obj1, obj2])

      expect(result).toEqual({
        user: { name: 'John', age: 30, email: 'john@example.com' },
        settings: { theme: 'dark', notifications: true }
      })
    })

    it('should handle multiple levels of nesting', () => {
      const obj1 = {
        level1: {
          level2: {
            level3: { a: 1 }
          }
        }
      }
      const obj2 = {
        level1: {
          level2: {
            level3: { b: 2 },
            level3b: { c: 3 }
          }
        }
      }
      const result = deepMerge([obj1, obj2])

      expect(result).toEqual({
        level1: {
          level2: {
            level3: { a: 1, b: 2 },
            level3b: { c: 3 }
          }
        }
      })
    })

    it('should merge multiple objects', () => {
      const obj1 = { a: 1 }
      const obj2 = { b: 2 }
      const obj3 = { c: 3 }
      const obj4 = { d: 4 }
      const result = deepMerge([obj1, obj2, obj3, obj4])

      expect(result).toEqual({ a: 1, b: 2, c: 3, d: 4 })
    })
  })

  describe('Array merging with concatArray: true (default)', () => {
    it('should concatenate arrays by default', () => {
      const obj1 = { items: [1, 2, 3] }
      const obj2 = { items: [4, 5, 6] }
      const result = deepMerge([obj1, obj2])

      expect(result).toEqual({ items: [1, 2, 3, 4, 5, 6] })
    })

    it('should concatenate arrays in nested objects', () => {
      const obj1 = {
        data: {
          numbers: [1, 2],
          letters: ['a', 'b']
        }
      }
      const obj2 = {
        data: {
          numbers: [3, 4],
          symbols: ['!', '@']
        }
      }
      const result = deepMerge([obj1, obj2])

      expect(result).toEqual({
        data: {
          numbers: [1, 2, 3, 4],
          letters: ['a', 'b'],
          symbols: ['!', '@']
        }
      })
    })

    it('should handle arrays of objects', () => {
      const obj1 = { users: [{ id: 1, name: 'John' }] }
      const obj2 = { users: [{ id: 2, name: 'Jane' }] }
      const result = deepMerge([obj1, obj2])

      expect(result).toEqual({
        users: [
          { id: 1, name: 'John' },
          { id: 2, name: 'Jane' }
        ]
      })
    })

    it('should concatenate multiple arrays', () => {
      const obj1 = { items: [1, 2] }
      const obj2 = { items: [3, 4] }
      const obj3 = { items: [5, 6] }
      const result = deepMerge([obj1, obj2, obj3])

      expect(result).toEqual({ items: [1, 2, 3, 4, 5, 6] })
    })

    it('should handle empty arrays', () => {
      const obj1 = { items: [1, 2, 3] }
      const obj2 = { items: [] }
      const result = deepMerge([obj1, obj2])

      expect(result).toEqual({ items: [1, 2, 3] })
    })

    it('should handle arrays with different types', () => {
      const obj1 = { mixed: [1, 'a', true] }
      const obj2 = { mixed: [null, { key: 'value' }, [1, 2]] }
      const result = deepMerge([obj1, obj2])

      expect(result).toEqual({
        mixed: [1, 'a', true, null, { key: 'value' }, [1, 2]]
      })
    })
  })

  describe('Array merging with concatArray: false', () => {
    it('should replace arrays when concatArray is false', () => {
      const obj1 = { items: [1, 2, 3] }
      const obj2 = { items: [4, 5, 6] }
      const result = deepMerge([obj1, obj2], { concatArray: false })

      expect(result).toEqual({ items: [4, 5, 6] })
    })

    it('should replace nested arrays when concatArray is false', () => {
      const obj1 = {
        data: {
          numbers: [1, 2, 3],
          letters: ['a', 'b']
        }
      }
      const obj2 = {
        data: {
          numbers: [4, 5, 6]
        }
      }
      const result = deepMerge([obj1, obj2], { concatArray: false })

      expect(result).toEqual({
        data: {
          numbers: [4, 5, 6],
          letters: ['a', 'b']
        }
      })
    })
  })

  describe('Edge cases and type handling', () => {
    it('should handle null values', () => {
      const obj1 = { a: 1, b: null }
      const obj2 = { b: 2, c: null }
      const result = deepMerge([obj1, obj2])

      expect(result).toEqual({ a: 1, b: 2, c: null })
    })

    it('should handle undefined values', () => {
      const obj1 = { a: 1, b: undefined }
      const obj2 = { b: 2, c: undefined }
      const result = deepMerge([obj1, obj2])

      expect(result).toEqual({ a: 1, b: 2, c: undefined })
    })

    it('should handle mixing arrays and objects', () => {
      const obj1 = { data: [1, 2, 3] }
      const obj2 = { data: { key: 'value' } }
      const result = deepMerge([obj1, obj2])

      expect(result).toEqual({ data: { key: 'value' } })
    })

    it('should handle mixing objects and arrays', () => {
      const obj1 = { data: { key: 'value' } }
      const obj2 = { data: [1, 2, 3] }
      const result = deepMerge([obj1, obj2])

      expect(result).toEqual({ data: [1, 2, 3] })
    })

    it('should handle primitive values', () => {
      const obj1 = { a: 1, b: 'string', c: true }
      const obj2 = { a: 2, b: 'updated', c: false, d: 3.14 }
      const result = deepMerge([obj1, obj2])

      expect(result).toEqual({ a: 2, b: 'updated', c: false, d: 3.14 })
    })

    it('should handle Date objects', () => {
      const date1 = new Date('2023-01-01')
      const date2 = new Date('2023-12-31')
      const obj1 = { created: date1 }
      const obj2 = { updated: date2 }
      const result = deepMerge([obj1, obj2])

      expect(result).toEqual({ created: date1, updated: date2 })
    })

    it('should handle RegExp objects', () => {
      const regex1 = /test/g
      const regex2 = /pattern/i
      const obj1 = { pattern1: regex1 }
      const obj2 = { pattern2: regex2 }
      const result = deepMerge([obj1, obj2])

      expect(result).toEqual({ pattern1: regex1, pattern2: regex2 })
    })

    it('should handle empty objects', () => {
      const obj1 = {}
      const obj2 = { a: 1, b: 2 }
      const result = deepMerge([obj1, obj2])

      expect(result).toEqual({ a: 1, b: 2 })
    })

    it('should handle single object', () => {
      const obj1 = { a: 1, b: 2 }
      const obj2 = {}
      const result = deepMerge([obj1, obj2])

      expect(result).toEqual({ a: 1, b: 2 })
    })

    it('should handle array as top-level value with concatArray: true', () => {
      const obj1 = { items: [1, 2] }
      const obj2 = { items: [3, 4] }
      const result = deepMerge([obj1, obj2], { concatArray: true })

      expect(result.items).toEqual([1, 2, 3, 4])
    })

    it('should preserve object references for non-plain objects', () => {
      class CustomClass {
        constructor(public value: number) {}
      }

      const custom1 = new CustomClass(1)
      const custom2 = new CustomClass(2)
      const obj1 = { custom: custom1 }
      const obj2 = { custom: custom2 }
      const result = deepMerge([obj1, obj2])

      expect(result.custom).toBe(custom2)
      expect(result.custom).toBeInstanceOf(CustomClass)
    })
  })

  describe('Complex real-world scenarios', () => {
    it('should merge configuration objects', () => {
      const defaultConfig = {
        server: {
          port: 3000,
          host: 'localhost',
          middleware: ['cors', 'helmet']
        },
        database: {
          type: 'postgres',
          options: {
            ssl: false,
            pool: { min: 2, max: 10 }
          }
        },
        features: ['auth', 'logging']
      }

      const userConfig = {
        server: {
          port: 8080,
          middleware: ['morgan']
        },
        database: {
          options: {
            ssl: true,
            pool: { max: 20 }
          }
        },
        features: ['metrics']
      }

      const result = deepMerge([defaultConfig, userConfig])

      expect(result).toEqual({
        server: {
          port: 8080,
          host: 'localhost',
          middleware: ['cors', 'helmet', 'morgan']
        },
        database: {
          type: 'postgres',
          options: {
            ssl: true,
            pool: { min: 2, max: 20 }
          }
        },
        features: ['auth', 'logging', 'metrics']
      })
    })

    it('should merge API response data', () => {
      const response1 = {
        data: {
          users: [{ id: 1, name: 'John', roles: ['user'] }],
          meta: {
            total: 1,
            page: 1
          }
        }
      }

      const response2 = {
        data: {
          users: [{ id: 2, name: 'Jane', roles: ['admin'] }],
          meta: {
            total: 2,
            hasMore: true
          }
        }
      }

      const result = deepMerge([response1, response2])

      expect(result).toEqual({
        data: {
          users: [
            { id: 1, name: 'John', roles: ['user'] },
            { id: 2, name: 'Jane', roles: ['admin'] }
          ],
          meta: {
            total: 2,
            page: 1,
            hasMore: true
          }
        }
      })
    })

    it('should handle deeply nested schema objects', () => {
      const schema1 = {
        properties: {
          user: {
            type: 'object',
            properties: {
              name: { type: 'string', required: true },
              preferences: {
                type: 'object',
                properties: {
                  theme: { type: 'string', enum: ['light', 'dark'] }
                }
              }
            }
          }
        },
        required: ['user']
      }

      const schema2 = {
        properties: {
          user: {
            properties: {
              email: { type: 'string', format: 'email' },
              preferences: {
                properties: {
                  language: { type: 'string', default: 'en' },
                  notifications: { type: 'boolean', default: true }
                }
              }
            }
          }
        },
        additionalProperties: false
      }

      const result = deepMerge([schema1, schema2])

      expect(result).toEqual({
        properties: {
          user: {
            type: 'object',
            properties: {
              name: { type: 'string', required: true },
              email: { type: 'string', format: 'email' },
              preferences: {
                type: 'object',
                properties: {
                  theme: { type: 'string', enum: ['light', 'dark'] },
                  language: { type: 'string', default: 'en' },
                  notifications: { type: 'boolean', default: true }
                }
              }
            }
          }
        },
        required: ['user'],
        additionalProperties: false
      })
    })
  })
})
