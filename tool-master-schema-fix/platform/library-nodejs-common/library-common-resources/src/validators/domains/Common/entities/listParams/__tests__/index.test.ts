import { describe, expect, it } from 'vitest'
import { z } from 'zod'
import {
  createCursorPaginationListParamsSchema,
  createOffsetPaginationListParamsSchema
} from '../index'

describe('createListParamsSchema', () => {
  const FilterFields = z.enum(['email', 'status', 'createdAt', 'role'])
  const SortFields = z.enum(['email', 'createdAt', 'updatedAt', 'name'])

  const ListParamsSchema = createOffsetPaginationListParamsSchema({
    FilterFieldsEnumSchema: FilterFields,
    SortFieldsEnumSchema: SortFields
  })

  describe('organizationIds scope param', () => {
    it('splits a comma-joined organizationIds param into an array', () => {
      const result = ListParamsSchema.parse({
        type: 'offset',
        organizationIds: 'org-1,org-2'
      })

      expect(result.organizationIds).toEqual(['org-1', 'org-2'])
    })

    it('coerces a single organizationIds value into an array', () => {
      const result = ListParamsSchema.parse({
        type: 'offset',
        organizationIds: 'org-1'
      })

      expect(result.organizationIds).toEqual(['org-1'])
    })

    it('still tolerates a repeated-key array form', () => {
      const result = ListParamsSchema.parse({
        type: 'offset',
        organizationIds: ['org-1', 'org-2']
      })

      expect(result.organizationIds).toEqual(['org-1', 'org-2'])
    })

    it('leaves organizationIds undefined when absent or empty', () => {
      expect(
        ListParamsSchema.parse({ type: 'offset' }).organizationIds
      ).toBeUndefined()
      expect(
        ListParamsSchema.parse({ type: 'offset', organizationIds: '' })
          .organizationIds
      ).toBeUndefined()
    })
  })

  describe('filters only', () => {
    it('should parse single filter', () => {
      const result = ListParamsSchema.parse({
        type: 'offset',
        filter: ['email:eq:test@example.com']
      })

      expect(result.filter).toEqual([
        { field: 'email', operator: 'eq', value: 'test@example.com' }
      ])
    })

    it('should parse multiple AND filters', () => {
      const result = ListParamsSchema.parse({
        type: 'offset',
        filter: ['status:eq:active', 'role:eq:admin']
      })

      expect(result.filter).toEqual([
        { field: 'status', operator: 'eq', value: 'active' },
        { field: 'role', operator: 'eq', value: 'admin' }
      ])
    })

    it('should parse OR filters', () => {
      const result = ListParamsSchema.parse({
        type: 'offset',
        filterOr: ['status:eq:active', 'status:eq:pending']
      })

      expect(result.filterOr).toEqual([
        { field: 'status', operator: 'eq', value: 'active' },
        { field: 'status', operator: 'eq', value: 'pending' }
      ])
    })

    it('should parse combined AND + OR filters', () => {
      const result = ListParamsSchema.parse({
        type: 'offset',
        filter: ['role:eq:admin'],
        filterOr: ['status:eq:active', 'status:eq:pending']
      })

      expect(result.filter).toEqual([
        { field: 'role', operator: 'eq', value: 'admin' }
      ])
      expect(result.filterOr).toEqual([
        { field: 'status', operator: 'eq', value: 'active' },
        { field: 'status', operator: 'eq', value: 'pending' }
      ])
    })

    it('should reject invalid filter field', () => {
      expect(() =>
        ListParamsSchema.parse({
          type: 'offset',
          filter: ['invalidField:eq:value']
        })
      ).toThrow()
    })

    it('should parse range filters', () => {
      const result = ListParamsSchema.parse({
        type: 'offset',
        filter: ['createdAt:gte:2024-01-01', 'createdAt:lte:2024-12-31']
      })

      expect(result.filter).toEqual([
        { field: 'createdAt', operator: 'gte', value: '2024-01-01' },
        { field: 'createdAt', operator: 'lte', value: '2024-12-31' }
      ])
    })

    it('should parse exists filter', () => {
      const result = ListParamsSchema.parse({
        type: 'offset',
        filter: ['email:exists']
      })

      expect(result.filter).toEqual([
        { field: 'email', operator: 'exists', value: undefined }
      ])
    })
  })

  describe('sort only', () => {
    it('should parse single sort field', () => {
      const result = ListParamsSchema.parse({
        type: 'offset',
        sort: 'name:asc'
      })

      expect(result.sort).toEqual([['name', 'asc']])
    })

    it('should parse multiple sort fields', () => {
      const result = ListParamsSchema.parse({
        type: 'offset',
        sort: 'name:desc,createdAt:asc'
      })

      expect(result.sort).toEqual([
        ['name', 'desc'],
        ['createdAt', 'asc']
      ])
    })

    it('should default to asc when order not specified', () => {
      const result = ListParamsSchema.parse({
        type: 'offset',
        sort: 'name'
      })

      expect(result.sort).toEqual([['name', 'asc']])
    })

    it('should reject invalid sort field', () => {
      expect(() =>
        ListParamsSchema.parse({
          type: 'offset',
          sort: 'invalidField:asc'
        })
      ).toThrow()
    })

    it('should handle optional sort', () => {
      const result = ListParamsSchema.parse({ type: 'offset' })

      expect(result.sort).toBeUndefined()
    })
  })

  describe('pagination only', () => {
    it('should parse page and size', () => {
      const result = ListParamsSchema.parse({
        type: 'offset',
        page: '2',
        size: '10'
      })

      expect(result.page).toBe(2)
      expect(result.size).toBe(10)
    })

    it('should coerce string numbers to numbers', () => {
      const result = ListParamsSchema.parse({
        type: 'offset',
        page: '5',
        size: '25'
      })

      expect(result.page).toBe(5)
      expect(result.size).toBe(25)
    })

    it('should accept numeric values', () => {
      const result = ListParamsSchema.parse({
        type: 'offset',
        page: 3,
        size: 50
      })

      expect(result.page).toBe(3)
      expect(result.size).toBe(50)
    })

    it('should handle nullish pagination', () => {
      const result = ListParamsSchema.parse({ type: 'offset' })

      expect(result.page).toBeUndefined()
      expect(result.size).toBeUndefined()
    })

    it('should reject negative page', () => {
      expect(() =>
        ListParamsSchema.parse({
          type: 'offset',
          page: -1
        })
      ).toThrow()
    })

    it('should reject size over max', () => {
      expect(() =>
        ListParamsSchema.parse({
          type: 'offset',
          size: 2000
        })
      ).toThrow()
    })
  })

  describe('combined filters + sort + pagination', () => {
    it('should parse all parameters together', () => {
      const result = ListParamsSchema.parse({
        type: 'offset',
        filter: ['status:eq:active', 'role:eq:admin'],
        sort: 'createdAt:desc,name:asc',
        page: '1',
        size: '20'
      })

      expect(result).toEqual({
        type: 'offset',
        filter: [
          { field: 'status', operator: 'eq', value: 'active' },
          { field: 'role', operator: 'eq', value: 'admin' }
        ],
        filterOr: [],
        sort: [
          ['createdAt', 'desc'],
          ['name', 'asc']
        ],
        page: 1,
        size: 20
      })
    })

    it('should handle complex query with all features', () => {
      const result = ListParamsSchema.parse({
        type: 'offset',
        filter: ['createdAt:gte:2024-01-01'],
        filterOr: ['status:eq:active', 'status:eq:pending'],
        sort: 'createdAt:desc',
        page: '2',
        size: '50'
      })

      expect(result).toMatchObject({
        filter: [{ field: 'createdAt', operator: 'gte', value: '2024-01-01' }],
        filterOr: [
          { field: 'status', operator: 'eq', value: 'active' },
          { field: 'status', operator: 'eq', value: 'pending' }
        ],
        sort: [['createdAt', 'desc']],
        page: 2,
        size: 50
      })
    })

    it('should work with only some parameters', () => {
      const result = ListParamsSchema.parse({
        type: 'offset',
        filter: ['email:eq:test@example.com'],
        page: '1'
      })

      expect(result.filter).toEqual([
        { field: 'email', operator: 'eq', value: 'test@example.com' }
      ])
      expect(result.page).toBe(1)
      expect(result.sort).toBeUndefined()
      expect(result.size).toBeUndefined()
    })

    it('should validate field names across filter and sort', () => {
      // Valid: filter uses FilterFields, sort uses SortFields
      expect(() =>
        ListParamsSchema.parse({
          type: 'offset',
          filter: ['email:eq:test@example.com'], // valid filter field
          sort: 'name:asc' // valid sort field
        })
      ).not.toThrow()

      // Invalid: filter field not in FilterFields enum
      expect(() =>
        ListParamsSchema.parse({
          type: 'offset',
          filter: ['name:eq:test'] // 'name' not in FilterFields
        })
      ).toThrow()

      // Invalid: sort field not in SortFields enum
      expect(() =>
        ListParamsSchema.parse({
          type: 'offset',
          sort: 'status:asc' // 'status' not in SortFields
        })
      ).toThrow()
    })
  })

  describe('edge cases', () => {
    it('should handle empty object', () => {
      const result = ListParamsSchema.parse({ type: 'offset' })

      expect(result).toEqual({
        type: 'offset',
        filter: [],
        filterOr: [],
        page: undefined,
        size: undefined,
        sort: undefined
      })
    })

    it('should handle empty filter arrays', () => {
      const result = ListParamsSchema.parse({
        type: 'offset',
        filter: [],
        filterOr: []
      })

      expect(result.filter).toEqual([])
      expect(result.filterOr).toEqual([])
    })

    it('should handle special characters in filter values', () => {
      const result = ListParamsSchema.parse({
        type: 'offset',
        filter: ['email:eq:user+test@example.com']
      })

      expect(result.filter[0].value).toBe('user+test@example.com')
    })

    it('should handle date values with colons', () => {
      const result = ListParamsSchema.parse({
        type: 'offset',
        filter: ['createdAt:gte:2024-01-01T10:30:00Z']
      })

      expect(result.filter[0].value).toBe('2024-01-01T10:30:00Z')
    })

    it('should handle page 0', () => {
      const result = ListParamsSchema.parse({
        type: 'offset',
        page: 0
      })

      expect(result.page).toBe(0)
    })
  })

  describe('real-world scenarios', () => {
    it('should parse typical user search query', () => {
      const result = ListParamsSchema.parse({
        type: 'offset',
        filter: ['status:eq:active', 'role:eq:user'],
        sort: 'createdAt:desc',
        page: '1',
        size: '25'
      })

      expect(result.filter).toHaveLength(2)
      expect(result.sort).toEqual([['createdAt', 'desc']])
      expect(result.page).toBe(1)
      expect(result.size).toBe(25)
    })

    it('should parse admin search with OR conditions', () => {
      const result = ListParamsSchema.parse({
        type: 'offset',
        filterOr: ['role:eq:admin', 'role:eq:superadmin'],
        filter: ['status:eq:active'],
        sort: 'email:asc',
        page: '1',
        size: '100'
      })

      expect(result.filter).toHaveLength(1)
      expect(result.filterOr).toHaveLength(2)
      expect(result.page).toBe(1)
      expect(result.size).toBe(100)
    })

    it('should parse date range filter with sorting', () => {
      const result = ListParamsSchema.parse({
        type: 'offset',
        filter: ['createdAt:gte:2024-01-01', 'createdAt:lte:2024-12-31'],
        sort: 'createdAt:desc,name:asc',
        page: '1',
        size: '50'
      })

      expect(result.filter).toHaveLength(2)
      expect(result.sort).toHaveLength(2)
      expect(result.page).toBe(1)
    })
  })
})

describe('createListParamsForCursorPaginationSchema', () => {
  const FilterFields = z.enum(['email', 'status', 'createdAt', 'role'])
  const SortFields = z.enum(['email', 'createdAt', 'updatedAt', 'name'])

  const CursorParamsSchema = createCursorPaginationListParamsSchema({
    FilterFieldsEnumSchema: FilterFields,
    SortFieldsEnumSchema: SortFields
  })

  it('should parse filters, sort, and size', () => {
    const result = CursorParamsSchema.parse({
      type: 'cursor',
      filter: ['status:eq:active'],
      sort: 'createdAt:desc,email:asc',
      size: '10'
    })

    expect(result.filter).toEqual([
      { field: 'status', operator: 'eq', value: 'active' }
    ])
    expect(result.sort).toEqual([
      ['createdAt', 'desc'],
      ['email', 'asc']
    ])
    expect(result.size).toBe(10)
  })

  it('should parse with cursor', () => {
    const result = CursorParamsSchema.parse({
      type: 'cursor',
      filter: ['status:eq:active'],
      cursor: 'eyJpZCI6MTIzfQ==',
      size: '25'
    })

    expect(result.filter).toEqual([
      { field: 'status', operator: 'eq', value: 'active' }
    ])
    expect(result.cursor).toBe('eyJpZCI6MTIzfQ==')
    expect(result.size).toBe(25)
  })

  it('should parse with AND and OR filters', () => {
    const result = CursorParamsSchema.parse({
      type: 'cursor',
      filter: ['role:eq:admin'],
      filterOr: ['status:eq:active', 'status:eq:pending'],
      sort: 'createdAt:desc'
    })

    expect(result.filter).toEqual([
      { field: 'role', operator: 'eq', value: 'admin' }
    ])
    expect(result.filterOr).toEqual([
      { field: 'status', operator: 'eq', value: 'active' },
      { field: 'status', operator: 'eq', value: 'pending' }
    ])
    expect(result.sort).toEqual([['createdAt', 'desc']])
  })

  it('should reject invalid filter field', () => {
    expect(() =>
      CursorParamsSchema.parse({
        type: 'cursor',
        filter: ['invalidField:eq:value']
      })
    ).toThrow()
  })

  it('should reject invalid sort field', () => {
    expect(() =>
      CursorParamsSchema.parse({
        type: 'cursor',
        sort: 'invalidField:asc'
      })
    ).toThrow()
  })

  it('should reject size over max', () => {
    expect(() =>
      CursorParamsSchema.parse({
        type: 'cursor',
        size: 2000
      })
    ).toThrow()
  })

  it('should handle optional fields', () => {
    const result = CursorParamsSchema.parse({ type: 'cursor' })

    expect(result.filter).toEqual([])
    expect(result.filterOr).toEqual([])
    expect(result.cursor).toBeUndefined()
    expect(result.size).toBeUndefined()
  })
})

describe('bracket notation support', () => {
  const FilterFields = z.enum(['email', 'status', 'active'])
  const SortFields = z.enum(['email', 'name'])

  const ListParamsSchema = createOffsetPaginationListParamsSchema({
    FilterFieldsEnumSchema: FilterFields,
    SortFieldsEnumSchema: SortFields
  })

  it('should parse bracket notation for filters (filter[0], filter[1])', () => {
    // Simulates Express/Fastify query parser output
    const result = ListParamsSchema.parse({
      type: 'offset',
      'filter[0]': 'email:eq:test@example.com',
      'filter[1]': 'status:eq:active'
    })

    expect(result.filter).toEqual([
      { field: 'email', operator: 'eq', value: 'test@example.com' },
      { field: 'status', operator: 'eq', value: 'active' }
    ])
  })

  it('should parse bracket notation for filterOr', () => {
    const result = ListParamsSchema.parse({
      type: 'offset',
      'filterOr[0]': 'status:eq:active',
      'filterOr[1]': 'status:eq:pending'
    })

    expect(result.filterOr).toEqual([
      { field: 'status', operator: 'eq', value: 'active' },
      { field: 'status', operator: 'eq', value: 'pending' }
    ])
  })

  it('should parse bracket notation for sort', () => {
    const result = ListParamsSchema.parse({
      type: 'offset',
      'sort[0]': 'email:asc',
      'sort[1]': 'name:desc'
    })

    expect(result.sort).toEqual([
      ['email', 'asc'],
      ['name', 'desc']
    ])
  })

  it('should handle combination of bracket notation for filters and sort', () => {
    const result = ListParamsSchema.parse({
      type: 'offset',
      'filter[0]': 'email:eq:test@example.com',
      'filter[1]': 'active:eq:true',
      'sort[0]': 'email:asc',
      'sort[1]': 'name:desc',
      page: 2,
      size: 25
    })

    expect(result.filter).toEqual([
      { field: 'email', operator: 'eq', value: 'test@example.com' },
      { field: 'active', operator: 'eq', value: 'true' }
    ])
    expect(result.sort).toEqual([
      ['email', 'asc'],
      ['name', 'desc']
    ])
    expect(result.page).toBe(2)
    expect(result.size).toBe(25)
  })

  it('should handle sparse bracket notation (non-sequential indices)', () => {
    const result = ListParamsSchema.parse({
      type: 'offset',
      'filter[0]': 'email:eq:test@example.com',
      'filter[2]': 'status:eq:active' // Note: skipped index 1
    })

    // Should compact the array
    expect(result.filter).toEqual([
      { field: 'email', operator: 'eq', value: 'test@example.com' },
      { field: 'status', operator: 'eq', value: 'active' }
    ])
  })

  it('should work with both array and bracket notation mixed', () => {
    // This might happen if some preprocessing already converted some params
    const result = ListParamsSchema.parse({
      type: 'offset',
      filter: ['email:eq:test@example.com'], // Already an array
      'sort[0]': 'email:asc', // Still bracket notation
      'sort[1]': 'name:desc'
    })

    expect(result.filter).toEqual([
      { field: 'email', operator: 'eq', value: 'test@example.com' }
    ])
    expect(result.sort).toEqual([
      ['email', 'asc'],
      ['name', 'desc']
    ])
  })
})

describe('debug mode', () => {
  const FilterFields = z.enum(['email', 'status'])
  const SortFields = z.enum(['email', 'name'])

  const ListParamsSchema = createOffsetPaginationListParamsSchema({
    FilterFieldsEnumSchema: FilterFields,
    SortFieldsEnumSchema: SortFields
  })

  it('should parse debug parameter as boolean', () => {
    const result = ListParamsSchema.parse({
      type: 'offset',
      debug: 'true'
    })

    expect(result.debug).toBe(true)
  })

  it('should parse debug=false', () => {
    const result = ListParamsSchema.parse({
      type: 'offset',
      debug: 'false'
    })

    expect(result.debug).toBe(false)
  })

  it('should handle missing debug parameter', () => {
    const result = ListParamsSchema.parse({
      type: 'offset'
    })

    expect(result.debug).toBeUndefined()
  })

  it('should work with cursor pagination', () => {
    const CursorParamsSchema = createCursorPaginationListParamsSchema({
      FilterFieldsEnumSchema: FilterFields,
      SortFieldsEnumSchema: SortFields
    })

    const result = CursorParamsSchema.parse({
      type: 'cursor',
      debug: 'true'
    })

    expect(result.debug).toBe(true)
  })
})
