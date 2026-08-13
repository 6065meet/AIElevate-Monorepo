import { describe, expect, it } from 'vitest'
import { z } from 'zod'
import { filterInvalids, isValid } from './filterInvalids'

describe('filterInvalids', () => {
  const UserSchema = z.object({
    id: z.number(),
    name: z.string(),
    email: z.email()
  })

  it('should filter out invalid objects and return only valid ones', () => {
    const input = [
      { id: 1, name: 'John', email: 'john@example.com' },
      { id: 'invalid', name: 'Jane', email: 'jane@example.com' },
      { id: 2, name: 'Bob', email: 'invalid-email' },
      { id: 3, name: 'Alice', email: 'alice@example.com' }
    ]

    const result = filterInvalids(input, UserSchema)

    expect(result.validItems).toHaveLength(2)
    expect(result.validItems).toEqual([
      { id: 1, name: 'John', email: 'john@example.com' },
      { id: 3, name: 'Alice', email: 'alice@example.com' }
    ])
    expect(result.invalidItems).toHaveLength(2)
    expect(result.invalidItems.map(({ item }) => item)).toEqual([
      { id: 'invalid', name: 'Jane', email: 'jane@example.com' },
      { id: 2, name: 'Bob', email: 'invalid-email' }
    ])
    result.invalidItems.forEach(({ errors }) => {
      expect(Array.isArray(errors)).toBe(true)
      expect(errors.length).toBeGreaterThan(0)
      expect(errors[0]).toHaveProperty('code')
      expect(errors[0]).toHaveProperty('message')
    })
  })

  it('should filter out null and undefined values', () => {
    const input = [
      { id: 1, name: 'John', email: 'john@example.com' },
      null,
      undefined,
      { id: 2, name: 'Jane', email: 'jane@example.com' }
    ]

    const result = filterInvalids(input, UserSchema)

    expect(result.validItems).toHaveLength(2)
    expect(result.validItems).toEqual([
      { id: 1, name: 'John', email: 'john@example.com' },
      { id: 2, name: 'Jane', email: 'jane@example.com' }
    ])
    expect(result.invalidItems).toHaveLength(2)
    expect(result.invalidItems.map(({ item }) => item)).toEqual([
      null,
      undefined
    ])
    result.invalidItems.forEach(({ errors }) => {
      expect(Array.isArray(errors)).toBe(true)
      expect(errors.length).toBeGreaterThan(0)
      expect(errors[0]).toHaveProperty('code')
      expect(errors[0]).toHaveProperty('message')
    })
  })

  it('should return empty array when all items are invalid', () => {
    const input = [
      { id: 'invalid' },
      { name: 'no-id' },
      null,
      undefined,
      'not-an-object'
    ]

    const result = filterInvalids(input, UserSchema)

    expect(result.validItems).toHaveLength(0)
    expect(result.validItems).toEqual([])
    expect(result.invalidItems).toHaveLength(5)
    expect(result.invalidItems.map(({ item }) => item)).toEqual(input)
    result.invalidItems.forEach(({ errors }) => {
      expect(Array.isArray(errors)).toBe(true)
      expect(errors.length).toBeGreaterThan(0)
      expect(errors[0]).toHaveProperty('code')
      expect(errors[0]).toHaveProperty('message')
    })
  })

  it('should return all items when all are valid', () => {
    const input = [
      { id: 1, name: 'John', email: 'john@example.com' },
      { id: 2, name: 'Jane', email: 'jane@example.com' },
      { id: 3, name: 'Bob', email: 'bob@example.com' }
    ]

    const result = filterInvalids(input, UserSchema)

    expect(result.validItems).toHaveLength(3)
    expect(result.validItems).toEqual(input)
    expect(result.invalidItems).toHaveLength(0)
    expect(result.invalidItems).toEqual([])
  })

  it('should work with primitive types', () => {
    const NumberSchema = z.number()
    const input = [1, 'not-a-number', 2, null, 3, undefined, 'string']

    const result = filterInvalids(input, NumberSchema)

    expect(result.validItems).toEqual([1, 2, 3])
    expect(result.invalidItems.map(({ item }) => item)).toEqual([
      'not-a-number',
      null,
      undefined,
      'string'
    ])
    result.invalidItems.forEach(({ errors }) => {
      expect(Array.isArray(errors)).toBe(true)
      expect(errors.length).toBeGreaterThan(0)
      expect(errors[0]).toHaveProperty('code')
      expect(errors[0]).toHaveProperty('message')
    })
  })

  it('should handle empty array', () => {
    const result = filterInvalids([], UserSchema)

    expect(result.validItems).toHaveLength(0)
    expect(result.validItems).toEqual([])
    expect(result.invalidItems).toHaveLength(0)
    expect(result.invalidItems).toEqual([])
  })
})

describe('isValid', () => {
  const UserSchema = z.object({
    id: z.number(),
    name: z.string(),
    email: z.string().email()
  })

  it('should return true for valid objects', () => {
    const validator = isValid(UserSchema)
    const validUser = { id: 1, name: 'John', email: 'john@example.com' }

    expect(validator(validUser)).toBe(true)
  })

  it('should return false for invalid objects', () => {
    const validator = isValid(UserSchema)
    const invalidUser = {
      id: 'invalid',
      name: 'John',
      email: 'john@example.com'
    }

    expect(validator(invalidUser)).toBe(false)
  })

  it('should return false for null and undefined', () => {
    const validator = isValid(UserSchema)

    expect(validator(null)).toBe(false)
    expect(validator(undefined)).toBe(false)
  })

  it('should work with Array.filter()', () => {
    const input = [
      { id: 1, name: 'John', email: 'john@example.com' },
      { id: 'invalid', name: 'Jane', email: 'jane@example.com' },
      { id: 2, name: 'Bob', email: 'invalid-email' },
      { id: 3, name: 'Alice', email: 'alice@example.com' }
    ]

    const result = input.filter(isValid(UserSchema))

    expect(result).toHaveLength(2)
    expect(result).toEqual([
      { id: 1, name: 'John', email: 'john@example.com' },
      { id: 3, name: 'Alice', email: 'alice@example.com' }
    ])
  })

  it('should work with primitive types', () => {
    const numberValidator = isValid(z.number())
    const input = [1, 'not-a-number', 2, null, 3, undefined]

    const result = input.filter(numberValidator)

    expect(result).toEqual([1, 2, 3])
  })

  it('should provide proper type narrowing', () => {
    const validator = isValid(UserSchema)
    const mixedArray: unknown[] = [
      { id: 1, name: 'John', email: 'john@example.com' },
      'invalid',
      { id: 2, name: 'Jane', email: 'jane@example.com' }
    ]

    const validUsers = mixedArray.filter(validator)

    // TypeScript should infer the correct type here
    expect(validUsers[0].id).toBe(1)
    expect(validUsers[0].name).toBe('John')
    expect(validUsers[0].email).toBe('john@example.com')
  })

  it('should handle complex nested schemas', () => {
    const NestedSchema = z.object({
      user: z.object({
        id: z.number(),
        profile: z.object({
          age: z.number().min(0),
          active: z.boolean()
        })
      }),
      tags: z.array(z.string())
    })

    const validator = isValid(NestedSchema)

    const validObject = {
      user: { id: 1, profile: { age: 25, active: true } },
      tags: ['admin', 'user']
    }

    const invalidObject = {
      user: { id: 1, profile: { age: -5, active: true } },
      tags: ['admin', 'user']
    }

    expect(validator(validObject)).toBe(true)
    expect(validator(invalidObject)).toBe(false)
  })
})
