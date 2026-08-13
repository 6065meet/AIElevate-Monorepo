import { describe, expect, it } from 'vitest'
import { z } from 'zod'
import { createSortSchema } from '../sort'

describe('createSortSchema', () => {
  const TestFieldsEnum = z.enum(['name', 'createdAt', 'updatedAt'])

  it('should parse string with field and order', () => {
    const schema = createSortSchema(TestFieldsEnum)
    const result = schema.parse({ sort: 'name:asc' })

    expect(result).toEqual({ sort: [['name', 'asc']] })
  })

  it('should parse multiple fields', () => {
    const schema = createSortSchema(TestFieldsEnum)
    const result = schema.parse({
      sort: 'name:desc,createdAt:asc,updatedAt:desc'
    })

    expect(result).toEqual({
      sort: [
        ['name', 'desc'],
        ['createdAt', 'asc'],
        ['updatedAt', 'desc']
      ]
    })
  })

  it('should default to asc when order is not specified', () => {
    const schema = createSortSchema(TestFieldsEnum)
    const result = schema.parse({ sort: 'name,createdAt:desc' })

    expect(result).toEqual({
      sort: [
        ['name', 'asc'],
        ['createdAt', 'desc']
      ]
    })
  })

  it('should accept array of tuples directly', () => {
    const schema = createSortSchema(TestFieldsEnum)
    const result = schema.parse({
      sort: [
        ['name', 'asc'],
        ['createdAt', 'desc']
      ]
    })

    expect(result).toEqual({
      sort: [
        ['name', 'asc'],
        ['createdAt', 'desc']
      ]
    })
  })

  it('should handle optional sort parameter', () => {
    const schema = createSortSchema(TestFieldsEnum)
    const result = schema.parse({})

    expect(result).toEqual({ sort: undefined })
  })

  it('should reject invalid field names', () => {
    const schema = createSortSchema(TestFieldsEnum)

    expect(() => schema.parse({ sort: 'invalidField:asc' })).toThrow()
  })

  it('should reject invalid sort order', () => {
    const schema = createSortSchema(TestFieldsEnum)

    expect(() => schema.parse({ sort: 'name:invalid' })).toThrow()
  })

  it('should handle empty string', () => {
    const schema = createSortSchema(TestFieldsEnum)

    expect(() => schema.parse({ sort: '' })).toThrow()
  })

  it('should work with different enum types', () => {
    const CustomEnum = z.enum(['status', 'priority'])
    const schema = createSortSchema(CustomEnum)
    const result = schema.parse({ sort: 'status:asc,priority:desc' })

    expect(result).toEqual({
      sort: [
        ['status', 'asc'],
        ['priority', 'desc']
      ]
    })
  })
})
