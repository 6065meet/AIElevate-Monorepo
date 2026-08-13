import qs from 'qs'
import { describe, expect, it } from 'vitest'
import { z } from 'zod'
import {
  createFilterExpressionSchema,
  createQueryStringFiltersSchema,
  filterToEsQuery,
  parseQueryStringFilters,
  QueryStringFiltersSchema,
  queryStringFiltersToEsQuery,
  stringifyFilters
} from '../filter'

describe('QueryString to Elasticsearch Query DSL', () => {
  describe('QueryStringFiltersSchema', () => {
    it('should parse single AND filter', () => {
      const result = QueryStringFiltersSchema.parse({
        filter: 'email:eq:user@test.com'
      })

      expect(result).toEqual({
        filter: [{ field: 'email', operator: 'eq', value: 'user@test.com' }],
        filterOr: []
      })
    })

    it('should parse multiple AND filters', () => {
      const result = QueryStringFiltersSchema.parse({
        filter: ['status:eq:active', 'age:gte:18']
      })

      expect(result).toEqual({
        filter: [
          { field: 'status', operator: 'eq', value: 'active' },
          { field: 'age', operator: 'gte', value: '18' }
        ],
        filterOr: []
      })
    })

    it('should parse OR filters', () => {
      const result = QueryStringFiltersSchema.parse({
        filterOr: ['status:eq:active', 'status:eq:pending']
      })

      expect(result).toEqual({
        filter: [],
        filterOr: [
          { field: 'status', operator: 'eq', value: 'active' },
          { field: 'status', operator: 'eq', value: 'pending' }
        ]
      })
    })

    it('should parse combined AND + OR filters', () => {
      const result = QueryStringFiltersSchema.parse({
        filter: 'role:eq:admin',
        filterOr: ['status:eq:active', 'status:eq:pending']
      })

      expect(result).toEqual({
        filter: [{ field: 'role', operator: 'eq', value: 'admin' }],
        filterOr: [
          { field: 'status', operator: 'eq', value: 'active' },
          { field: 'status', operator: 'eq', value: 'pending' }
        ]
      })
    })

    it('should parse range queries', () => {
      const result = QueryStringFiltersSchema.parse({
        filter: ['createdAt:gte:2024-01-01', 'createdAt:lte:2024-12-31']
      })

      expect(result).toEqual({
        filter: [
          { field: 'createdAt', operator: 'gte', value: '2024-01-01' },
          { field: 'createdAt', operator: 'lte', value: '2024-12-31' }
        ],
        filterOr: []
      })
    })

    it('should parse field existence', () => {
      const result = QueryStringFiltersSchema.parse({
        filter: 'email:exists'
      })

      expect(result).toEqual({
        filter: [{ field: 'email', operator: 'exists', value: undefined }],
        filterOr: []
      })
    })

    it('should parse text search', () => {
      const result = QueryStringFiltersSchema.parse({
        filter: 'name:contains:john'
      })

      expect(result).toEqual({
        filter: [{ field: 'name', operator: 'contains', value: 'john' }],
        filterOr: []
      })
    })

    it('should handle values with colons', () => {
      const result = QueryStringFiltersSchema.parse({
        filter: 'timestamp:gte:2024-01-01T10:30:00Z'
      })

      expect(result).toEqual({
        filter: [
          {
            field: 'timestamp',
            operator: 'gte',
            value: '2024-01-01T10:30:00Z'
          }
        ],
        filterOr: []
      })
    })

    it('should reject invalid operator', () => {
      expect(() =>
        QueryStringFiltersSchema.parse({
          filter: 'email:invalid:test'
        })
      ).toThrow()
    })

    it('should reject missing value for operators that require it', () => {
      expect(() =>
        QueryStringFiltersSchema.parse({
          filter: 'email:eq'
        })
      ).toThrow()
    })
  })

  describe('filterToEsQuery', () => {
    it('should convert eq operator to term query', () => {
      const query = filterToEsQuery({
        field: 'email',
        operator: 'eq',
        value: 'user@test.com'
      })

      expect(query).toEqual({
        term: {
          email: {
            value: 'user@test.com'
          }
        }
      })
    })

    it('should convert neq operator to must_not term query', () => {
      const query = filterToEsQuery({
        field: 'status',
        operator: 'neq',
        value: 'deleted'
      })

      expect(query).toEqual({
        bool: {
          must_not: {
            term: {
              status: {
                value: 'deleted'
              }
            }
          }
        }
      })
    })

    it('should convert gte operator to range query', () => {
      const query = filterToEsQuery({
        field: 'age',
        operator: 'gte',
        value: '18'
      })

      expect(query).toEqual({
        range: {
          age: { gte: 18 }
        }
      })
    })

    it('should convert date range to range query', () => {
      const query = filterToEsQuery({
        field: 'createdAt',
        operator: 'gte',
        value: '2024-01-01'
      })

      expect(query).toEqual({
        range: {
          createdAt: { gte: '2024-01-01' }
        }
      })
    })

    it('should convert contains operator to match query for text fields', () => {
      const query = filterToEsQuery({
        field: 'name',
        operator: 'contains',
        value: 'john'
      })

      expect(query).toEqual({
        match: {
          name: 'john'
        }
      })
    })

    it('should convert contains operator to wildcard query for keyword fields', () => {
      const query = filterToEsQuery({
        field: 'user.email.keyword',
        operator: 'contains',
        value: 'ailevate'
      })

      expect(query).toEqual({
        wildcard: {
          'user.email.keyword': {
            value: '*ailevate*'
          }
        }
      })
    })

    it('should convert exists operator to exists query', () => {
      const query = filterToEsQuery({
        field: 'email',
        operator: 'exists'
      })

      expect(query).toEqual({
        exists: {
          field: 'email'
        }
      })
    })

    it('should convert notExists operator to must_not exists query', () => {
      const query = filterToEsQuery({
        field: 'deletedAt',
        operator: 'notExists'
      })

      expect(query).toEqual({
        bool: {
          must_not: {
            exists: {
              field: 'deletedAt'
            }
          }
        }
      })
    })
  })

  describe('queryStringFiltersToEsQuery', () => {
    it('should return match_all for no filters', () => {
      const query = queryStringFiltersToEsQuery({
        filter: [],
        filterOr: []
      })

      expect(query).toEqual({ match_all: {} })
    })

    it('should handle single AND filter', () => {
      const query = queryStringFiltersToEsQuery({
        filter: [{ field: 'email', operator: 'eq', value: 'user@test.com' }],
        filterOr: []
      })

      expect(query).toEqual({
        term: {
          email: {
            value: 'user@test.com'
          }
        }
      })
    })

    it('should handle multiple AND filters with bool must', () => {
      const query = queryStringFiltersToEsQuery({
        filter: [
          { field: 'status', operator: 'eq', value: 'active' },
          { field: 'age', operator: 'gte', value: '18' }
        ],
        filterOr: []
      })

      expect(query).toEqual({
        bool: {
          must: [
            { term: { status: { value: 'active' } } },
            { range: { age: { gte: 18 } } }
          ]
        }
      })
    })

    it('should handle single OR filter', () => {
      const query = queryStringFiltersToEsQuery({
        filter: [],
        filterOr: [{ field: 'status', operator: 'eq', value: 'active' }]
      })

      expect(query).toEqual({
        term: { status: { value: 'active' } }
      })
    })

    it('should handle multiple OR filters with bool should', () => {
      const query = queryStringFiltersToEsQuery({
        filter: [],
        filterOr: [
          { field: 'status', operator: 'eq', value: 'active' },
          { field: 'status', operator: 'eq', value: 'pending' }
        ]
      })

      expect(query).toEqual({
        bool: {
          should: [
            { term: { status: { value: 'active' } } },
            { term: { status: { value: 'pending' } } }
          ],
          minimum_should_match: 1
        }
      })
    })

    it('should handle combined AND + OR filters', () => {
      const query = queryStringFiltersToEsQuery({
        filter: [{ field: 'role', operator: 'eq', value: 'admin' }],
        filterOr: [
          { field: 'status', operator: 'eq', value: 'active' },
          { field: 'status', operator: 'eq', value: 'pending' }
        ]
      })

      expect(query).toEqual({
        bool: {
          must: [{ term: { role: { value: 'admin' } } }],
          should: [
            { term: { status: { value: 'active' } } },
            { term: { status: { value: 'pending' } } }
          ],
          minimum_should_match: 1
        }
      })
    })

    it('should handle range queries', () => {
      const query = queryStringFiltersToEsQuery({
        filter: [
          { field: 'createdAt', operator: 'gte', value: '2024-01-01' },
          { field: 'createdAt', operator: 'lte', value: '2024-12-31' }
        ],
        filterOr: []
      })

      expect(query).toEqual({
        bool: {
          must: [
            { range: { createdAt: { gte: '2024-01-01' } } },
            { range: { createdAt: { lte: '2024-12-31' } } }
          ]
        }
      })
    })
  })

  describe('parseQueryStringFilters', () => {
    it('should parse and convert single AND filter', () => {
      const query = parseQueryStringFilters({
        filter: 'email:eq:user@test.com'
      })

      expect(query).toEqual({
        term: { email: { value: 'user@test.com' } }
      })
    })

    it('should parse and convert multiple AND filters', () => {
      const query = parseQueryStringFilters({
        filter: ['status:eq:active', 'age:gte:18']
      })

      expect(query).toEqual({
        bool: {
          must: [
            { term: { status: { value: 'active' } } },
            { range: { age: { gte: 18 } } }
          ]
        }
      })
    })

    it('should parse and convert OR filters', () => {
      const query = parseQueryStringFilters({
        filterOr: ['status:eq:active', 'status:eq:pending']
      })

      expect(query).toEqual({
        bool: {
          should: [
            { term: { status: { value: 'active' } } },
            { term: { status: { value: 'pending' } } }
          ],
          minimum_should_match: 1
        }
      })
    })

    it('should parse and convert combined AND + OR', () => {
      const query = parseQueryStringFilters({
        filter: 'role:eq:admin',
        filterOr: ['status:eq:active', 'status:eq:pending']
      })

      expect(query).toEqual({
        bool: {
          must: [{ term: { role: { value: 'admin' } } }],
          should: [
            { term: { status: { value: 'active' } } },
            { term: { status: { value: 'pending' } } }
          ],
          minimum_should_match: 1
        }
      })
    })

    it('should parse and convert range queries', () => {
      const query = parseQueryStringFilters({
        filter: ['createdAt:gte:2024-01-01', 'createdAt:lte:2024-12-31']
      })

      expect(query).toEqual({
        bool: {
          must: [
            { range: { createdAt: { gte: '2024-01-01' } } },
            { range: { createdAt: { lte: '2024-12-31' } } }
          ]
        }
      })
    })

    it('should parse and convert field existence', () => {
      const query = parseQueryStringFilters({
        filter: 'email:exists'
      })

      expect(query).toEqual({
        exists: { field: 'email' }
      })
    })

    it('should parse and convert text search on text field', () => {
      const query = parseQueryStringFilters({
        filter: 'name:contains:john'
      })

      expect(query).toEqual({
        match: {
          name: 'john'
        }
      })
    })

    it('should parse query string with qs', () => {
      const query = parseQueryStringFilters(
        'filter[0]=email:eq:user@test.com&filter[1]=status:eq:active'
      )

      expect(query).toEqual({
        bool: {
          must: [
            { term: { email: { value: 'user@test.com' } } },
            { term: { status: { value: 'active' } } }
          ]
        }
      })
    })
  })

  describe('stringifyFilters', () => {
    it('should stringify single filter', () => {
      const qs = stringifyFilters({
        filter: ['email:eq:user@test.com']
      })

      expect(qs).toBe('filter%5B0%5D=email%3Aeq%3Auser%40test.com')
      // Decodes to: filter[0]=email:eq:user@test.com
    })

    it('should stringify multiple filters', () => {
      const qs = stringifyFilters({
        filter: ['status:eq:active', 'age:gte:18']
      })

      expect(qs).toBe(
        'filter%5B0%5D=status%3Aeq%3Aactive&filter%5B1%5D=age%3Agte%3A18'
      )
      // Decodes to: filter[0]=status:eq:active&filter[1]=age:gte:18
    })

    it('should stringify OR filters', () => {
      const qs = stringifyFilters({
        filterOr: ['status:eq:active', 'status:eq:pending']
      })

      expect(qs).toBe(
        'filterOr%5B0%5D=status%3Aeq%3Aactive&filterOr%5B1%5D=status%3Aeq%3Apending'
      )
    })

    it('should stringify with additional params', () => {
      const qs = stringifyFilters({
        filter: ['email:eq:test@example.com'],
        page: 2,
        size: 10
      })

      expect(qs).toContain('filter%5B0%5D=email%3Aeq%3Atest%40example.com')
      expect(qs).toContain('page=2')
      expect(qs).toContain('size=10')
    })

    it('should handle special characters correctly', () => {
      const queryString = stringifyFilters({
        filter: ['name:contains:john doe']
      })

      // Parse it back to verify round-trip
      const parsed = parseQueryStringFilters(queryString)
      expect(parsed).toEqual({
        match: {
          name: 'john doe'
        }
      })
    })
  })

  describe('createFilterExpressionSchema', () => {
    const AllowedFields = z.enum(['email', 'status', 'createdAt', 'role'])
    const TypedFilterSchema = createFilterExpressionSchema(AllowedFields)

    it('should accept valid field names', () => {
      const result = TypedFilterSchema.parse('email:eq:test@example.com')

      expect(result).toEqual({
        field: 'email',
        operator: 'eq',
        value: 'test@example.com'
      })
    })

    it('should reject invalid field names', () => {
      expect(() => TypedFilterSchema.parse('invalidField:eq:value')).toThrow()
    })

    it('should validate all allowed fields', () => {
      expect(() => TypedFilterSchema.parse('email:eq:test')).not.toThrow()
      expect(() => TypedFilterSchema.parse('status:eq:active')).not.toThrow()
      expect(() =>
        TypedFilterSchema.parse('createdAt:gte:2024-01-01')
      ).not.toThrow()
      expect(() => TypedFilterSchema.parse('role:eq:admin')).not.toThrow()
    })
  })

  describe('createQueryStringFiltersSchema', () => {
    const UserFields = z.enum(['email', 'status', 'createdAt', 'role'])
    const UserFiltersSchema = createQueryStringFiltersSchema(UserFields)

    it('should accept valid field names in filters', () => {
      const result = UserFiltersSchema.parse({
        filter: ['email:eq:test@example.com', 'status:eq:active']
      })

      expect(result).toEqual({
        filter: [
          { field: 'email', operator: 'eq', value: 'test@example.com' },
          { field: 'status', operator: 'eq', value: 'active' }
        ],
        filterOr: []
      })
    })

    it('should reject invalid field names in filters', () => {
      expect(() =>
        UserFiltersSchema.parse({
          filter: ['invalidField:eq:value']
        })
      ).toThrow()
    })

    it('should accept valid field names in OR filters', () => {
      const result = UserFiltersSchema.parse({
        filterOr: ['status:eq:active', 'status:eq:pending']
      })

      expect(result).toEqual({
        filter: [],
        filterOr: [
          { field: 'status', operator: 'eq', value: 'active' },
          { field: 'status', operator: 'eq', value: 'pending' }
        ]
      })
    })

    it('should reject invalid field names in OR filters', () => {
      expect(() =>
        UserFiltersSchema.parse({
          filterOr: ['invalidField:eq:value']
        })
      ).toThrow()
    })

    it('should provide helpful error message for invalid fields', () => {
      try {
        UserFiltersSchema.parse({
          filter: ['unknown:eq:value']
        })
        throw new Error('Should have thrown')
      } catch (error: any) {
        expect(error.message).toContain('unknown')
      }
    })
  })

  describe('Query String Parsing with qs library', () => {
    it('should parse query string with bracket notation for multiple filters', () => {
      const queryString =
        'type=offset&filter[0]=user.active:eq:true&filter[1]=user.email:contains:test&size=1&page=2'

      const parsed = qs.parse(queryString)
      const result = QueryStringFiltersSchema.parse(parsed)

      expect(result).toEqual({
        filter: [
          { field: 'user.active', operator: 'eq', value: 'true' },
          { field: 'user.email', operator: 'contains', value: 'test' }
        ],
        filterOr: []
      })
    })

    it('should parse query string with URL-encoded bracket notation', () => {
      // This is what you get from qs.stringify with arrayFormat: 'indices'
      const queryString =
        'filter%5B0%5D=status%3Aeq%3Aactive&filter%5B1%5D=role%3Aeq%3Aadmin'

      const parsed = qs.parse(queryString)
      const result = QueryStringFiltersSchema.parse(parsed)

      expect(result).toEqual({
        filter: [
          { field: 'status', operator: 'eq', value: 'active' },
          { field: 'role', operator: 'eq', value: 'admin' }
        ],
        filterOr: []
      })
    })

    it('should parse query string with both filter and filterOr arrays', () => {
      const queryString =
        'filter[0]=status:eq:active&filter[1]=verified:eq:true&filterOr[0]=role:eq:admin&filterOr[1]=role:eq:moderator'

      const parsed = qs.parse(queryString)
      const result = QueryStringFiltersSchema.parse(parsed)

      expect(result).toEqual({
        filter: [
          { field: 'status', operator: 'eq', value: 'active' },
          { field: 'verified', operator: 'eq', value: 'true' }
        ],
        filterOr: [
          { field: 'role', operator: 'eq', value: 'admin' },
          { field: 'role', operator: 'eq', value: 'moderator' }
        ]
      })
    })

    it('should NOT parse dot notation as arrays (regression test)', () => {
      // Dot notation is NOT supported - it parses as separate keys
      const queryString = 'filter.0=status:eq:active&filter.1=role:eq:admin'

      const parsed = qs.parse(queryString)
      const result = QueryStringFiltersSchema.parse(parsed)

      // With dot notation, qs.parse creates {"filter.0": "...", "filter.1": "..."}
      // which doesn't match the 'filter' key, so it defaults to empty arrays
      expect(result).toEqual({
        filter: [],
        filterOr: []
      })
    })

    it('should round-trip: stringify then parse returns same data', () => {
      const filters = {
        filter: ['email:eq:test@example.com', 'status:eq:active'],
        filterOr: ['role:eq:admin', 'role:eq:moderator']
      }

      const stringified = stringifyFilters(filters)
      const parsed = qs.parse(stringified)
      const result = QueryStringFiltersSchema.parse(parsed)

      expect(result).toEqual({
        filter: [
          { field: 'email', operator: 'eq', value: 'test@example.com' },
          { field: 'status', operator: 'eq', value: 'active' }
        ],
        filterOr: [
          { field: 'role', operator: 'eq', value: 'admin' },
          { field: 'role', operator: 'eq', value: 'moderator' }
        ]
      })
    })
  })
})
