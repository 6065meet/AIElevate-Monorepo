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
import { createOffsetPaginationListParamsSchema } from '../index'
import { ListParamsToEsQuery } from '../ListParamsToEsQuery'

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

    it('should parse grouped filters', () => {
      const result = QueryStringFiltersSchema.parse({
        filterGroups: [
          [
            ['potentialAmount:gte:0', 'potentialAmount:lt:100'],
            ['potentialAmount:gt:1000']
          ]
        ]
      })

      expect(result).toEqual({
        filter: [],
        filterOr: [],
        filterGroups: [
          [
            [
              { field: 'potentialAmount', operator: 'gte', value: '0' },
              { field: 'potentialAmount', operator: 'lt', value: '100' }
            ],
            [{ field: 'potentialAmount', operator: 'gt', value: '1000' }]
          ]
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

    it('should parse includes operator with comma-separated values', () => {
      const result = QueryStringFiltersSchema.parse({
        filterOr: 'role:includes:admin,moderator,editor'
      })

      expect(result).toEqual({
        filter: [],
        filterOr: [
          {
            field: 'role',
            operator: 'includes',
            value: 'admin,moderator,editor'
          }
        ]
      })
    })

    it('should parse includes operator with single value', () => {
      const result = QueryStringFiltersSchema.parse({
        filter: 'status:includes:active'
      })

      expect(result).toEqual({
        filter: [{ field: 'status', operator: 'includes', value: 'active' }],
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
      const query = filterToEsQuery(
        {
          field: 'name',
          operator: 'contains',
          value: 'john'
        },
        { name: { type: 'text' } }
      )

      expect(query).toEqual({
        match: {
          name: 'john'
        }
      })
    })

    it('should convert contains operator to wildcard query for keyword fields', () => {
      const query = filterToEsQuery(
        {
          field: 'user.email.keyword',
          operator: 'contains',
          value: 'ailevate'
        },
        { 'user.email.keyword': { type: 'keyword' } }
      )

      expect(query).toEqual({
        wildcard: {
          'user.email.keyword': {
            value: '*ailevate*',
            case_insensitive: true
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

    it('should convert includes operator to terms query', () => {
      const query = filterToEsQuery({
        field: 'role',
        operator: 'includes',
        value: 'admin,moderator,editor'
      })

      expect(query).toEqual({
        terms: {
          role: ['admin', 'moderator', 'editor']
        }
      })
    })

    it('should convert includes operator with single value to terms query', () => {
      const query = filterToEsQuery({
        field: 'status',
        operator: 'includes',
        value: 'active'
      })

      expect(query).toEqual({
        terms: {
          status: ['active']
        }
      })
    })

    it('should trim whitespace in includes operator values', () => {
      const query = filterToEsQuery({
        field: 'role',
        operator: 'includes',
        value: 'admin , moderator , editor '
      })

      expect(query).toEqual({
        terms: {
          role: ['admin', 'moderator', 'editor']
        }
      })
    })

    it('should throw error for includes operator without value', () => {
      expect(() =>
        filterToEsQuery({
          field: 'role',
          operator: 'includes',
          value: undefined
        })
      ).toThrow('includes operator requires a value')
    })

    it('should throw error for includes operator with empty string', () => {
      expect(() =>
        filterToEsQuery({
          field: 'role',
          operator: 'includes',
          value: ''
        })
      ).toThrow('includes operator requires a value')
    })

    it('should throw error for includes operator with only whitespace', () => {
      expect(() =>
        filterToEsQuery({
          field: 'role',
          operator: 'includes',
          value: '  ,  ,  '
        })
      ).toThrow('includes operator requires at least one value')
    })

    it('should handle URL-encoded values with commas in includes operator', () => {
      // Simulates values that were URL-encoded on the front-end to preserve commas within values
      const query = filterToEsQuery({
        field: 'description',
        operator: 'includes',
        value:
          'ILR%20Eval%2F%20Prog.%2C%20Office%2C%20Global,Ablate%20AV%20Node%20Function'
      })

      expect(query).toEqual({
        terms: {
          description: [
            'ILR Eval/ Prog., Office, Global',
            'Ablate AV Node Function'
          ]
        }
      })
    })

    it('should handle mix of encoded and unencoded values', () => {
      const query = filterToEsQuery({
        field: 'description',
        operator: 'includes',
        value: 'Simple%20Value,Another%20One%2C%20With%20Comma,PlainValue'
      })

      expect(query).toEqual({
        terms: {
          description: ['Simple Value', 'Another One, With Comma', 'PlainValue']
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

    it('should handle grouped filters as must groups with OR alternatives', () => {
      const query = queryStringFiltersToEsQuery({
        filter: [{ field: 'status', operator: 'eq', value: 'active' }],
        filterOr: [],
        filterGroups: [
          [
            [
              { field: 'potentialAmount', operator: 'gte', value: '0' },
              { field: 'potentialAmount', operator: 'lt', value: '100' }
            ],
            [{ field: 'potentialAmount', operator: 'gt', value: '1000' }]
          ]
        ]
      })

      expect(query).toEqual({
        bool: {
          must: [
            { term: { status: { value: 'active' } } },
            {
              bool: {
                should: [
                  {
                    bool: {
                      must: [
                        { range: { potentialAmount: { gte: 0 } } },
                        { range: { potentialAmount: { lt: 100 } } }
                      ]
                    }
                  },
                  { range: { potentialAmount: { gt: 1000 } } }
                ],
                minimum_should_match: 1
              }
            }
          ]
        }
      })
    })

    it('should handle includes operator in AND filter', () => {
      const query = queryStringFiltersToEsQuery({
        filter: [
          { field: 'user.active', operator: 'eq', value: 'true' },
          {
            field: 'role',
            operator: 'includes',
            value: 'admin,moderator,editor'
          }
        ],
        filterOr: []
      })

      expect(query).toEqual({
        bool: {
          must: [
            { term: { 'user.active': { value: 'true' } } },
            { terms: { role: ['admin', 'moderator', 'editor'] } }
          ]
        }
      })
    })

    it('should handle includes operator in OR filter', () => {
      const query = queryStringFiltersToEsQuery({
        filter: [],
        filterOr: [
          { field: 'role', operator: 'includes', value: 'admin,moderator' },
          { field: 'status', operator: 'eq', value: 'superuser' }
        ]
      })

      expect(query).toEqual({
        bool: {
          should: [
            { terms: { role: ['admin', 'moderator'] } },
            { term: { status: { value: 'superuser' } } }
          ],
          minimum_should_match: 1
        }
      })
    })

    it('should handle combined filters with includes operator', () => {
      const query = queryStringFiltersToEsQuery({
        filter: [{ field: 'user.active', operator: 'eq', value: 'true' }],
        filterOr: [
          {
            field: 'role',
            operator: 'includes',
            value: 'admin,moderator,editor'
          }
        ]
      })

      expect(query).toEqual({
        bool: {
          must: [{ term: { 'user.active': { value: 'true' } } }],
          should: [{ terms: { role: ['admin', 'moderator', 'editor'] } }],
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

    it('should parse and convert grouped filters', () => {
      const query = parseQueryStringFilters(
        'filterGroups[0][0][0]=potentialAmount:gte:0&filterGroups[0][0][1]=potentialAmount:lt:100&filterGroups[0][1][0]=potentialAmount:gt:1000&filterGroups[1][0][0]=daysUntilDue:lt:0'
      )

      expect(query).toEqual({
        bool: {
          must: [
            {
              bool: {
                should: [
                  {
                    bool: {
                      must: [
                        { range: { potentialAmount: { gte: 0 } } },
                        { range: { potentialAmount: { lt: 100 } } }
                      ]
                    }
                  },
                  { range: { potentialAmount: { gt: 1000 } } }
                ],
                minimum_should_match: 1
              }
            },
            { range: { daysUntilDue: { lt: 0 } } }
          ]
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
      const query = parseQueryStringFilters(
        {
          filter: 'name:contains:john'
        },
        { name: { type: 'text' } }
      )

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
      // Default behavior is wildcard for keyword fields
      const parsed = parseQueryStringFilters(queryString)
      expect(parsed).toEqual({
        wildcard: {
          name: {
            value: '*john doe*',
            case_insensitive: true
          }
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

    it('should accept valid field names in grouped filters', () => {
      const result = UserFiltersSchema.parse({
        filterGroups: [
          [
            ['createdAt:gte:2024-01-01', 'createdAt:lte:2024-12-31'],
            ['role:eq:admin']
          ]
        ]
      })

      expect(result).toEqual({
        filter: [],
        filterOr: [],
        filterGroups: [
          [
            [
              { field: 'createdAt', operator: 'gte', value: '2024-01-01' },
              { field: 'createdAt', operator: 'lte', value: '2024-12-31' }
            ],
            [{ field: 'role', operator: 'eq', value: 'admin' }]
          ]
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

  describe('Multi-field Filtering', () => {
    describe('QueryStringFiltersSchema', () => {
      it('should parse comma-separated fields', () => {
        const result = QueryStringFiltersSchema.parse({
          filter: 'name,email,description:contains:john'
        })

        expect(result).toEqual({
          filter: [
            {
              fields: ['name', 'email', 'description'],
              operator: 'contains',
              value: 'john'
            }
          ],
          filterOr: []
        })
      })

      it('should parse wildcard field selector', () => {
        const result = QueryStringFiltersSchema.parse({
          filter: '_any:contains:search text'
        })

        expect(result).toEqual({
          filter: [
            { fields: ['_any'], operator: 'contains', value: 'search text' }
          ],
          filterOr: []
        })
      })

      it('should trim whitespace from field names', () => {
        const result = QueryStringFiltersSchema.parse({
          filter: 'name, email , description:contains:john'
        })

        expect(result).toEqual({
          filter: [
            {
              fields: ['name', 'email', 'description'],
              operator: 'contains',
              value: 'john'
            }
          ],
          filterOr: []
        })
      })

      it('should allow multi-field with includes operator', () => {
        const result = QueryStringFiltersSchema.parse({
          filter: 'status,state:includes:active,pending'
        })

        expect(result).toEqual({
          filter: [
            {
              fields: ['status', 'state'],
              operator: 'includes',
              value: 'active,pending'
            }
          ],
          filterOr: []
        })
      })

      it('should combine multi-field with other filters', () => {
        const result = QueryStringFiltersSchema.parse({
          filter: ['name,email:contains:john', 'age:gte:18']
        })

        expect(result).toEqual({
          filter: [
            {
              fields: ['name', 'email'],
              operator: 'contains',
              value: 'john'
            },
            { field: 'age', operator: 'gte', value: '18' }
          ],
          filterOr: []
        })
      })
    })

    describe('filterToEsQuery', () => {
      it('should convert multi-field filter to bool should query', () => {
        const query = filterToEsQuery(
          {
            fields: ['name', 'email', 'description'],
            operator: 'contains',
            value: 'john'
          },
          {
            name: { type: 'text' },
            email: { type: 'keyword' },
            description: { type: 'text' }
          }
        )

        expect(query).toEqual({
          bool: {
            should: [
              { match: { name: 'john' } },
              {
                wildcard: { email: { value: '*john*', case_insensitive: true } }
              },
              { match: { description: 'john' } }
            ],
            minimum_should_match: 1
          }
        })
      })

      it('should expand wildcard to compatible fields for contains operator', () => {
        const query = filterToEsQuery(
          {
            fields: ['_any'],
            operator: 'contains',
            value: 'search'
          },
          {
            name: { type: 'text' },
            email: { type: 'keyword' },
            age: { type: 'float' },
            description: { type: 'text' },
            createdAt: { type: 'date' }
          }
        )

        expect(query).toEqual({
          bool: {
            should: [
              { match: { name: 'search' } },
              {
                wildcard: {
                  email: { value: '*search*', case_insensitive: true }
                }
              },
              { match: { description: 'search' } }
            ],
            minimum_should_match: 1
          }
        })
      })

      it('should expand wildcard to compatible fields for eq operator', () => {
        const query = filterToEsQuery(
          {
            fields: ['_any'],
            operator: 'eq',
            value: 'active'
          },
          {
            status: { type: 'keyword' },
            state: { type: 'keyword' },
            age: { type: 'float' },
            name: { type: 'text' }
          }
        )

        expect(query).toEqual({
          bool: {
            should: [
              { term: { status: { value: 'active' } } },
              { term: { state: { value: 'active' } } }
            ],
            minimum_should_match: 1
          }
        })
      })

      it('should expand wildcard to compatible fields for gte operator', () => {
        const query = filterToEsQuery(
          {
            fields: ['_any'],
            operator: 'gte',
            value: '100'
          },
          {
            age: { type: 'float' },
            status: { type: 'keyword' },
            createdAt: { type: 'date' },
            updatedAt: { type: 'date' }
          }
        )

        expect(query).toEqual({
          bool: {
            should: [
              { range: { age: { gte: 100 } } },
              { range: { createdAt: { gte: 100 } } },
              { range: { updatedAt: { gte: 100 } } }
            ],
            minimum_should_match: 1
          }
        })
      })

      it('should expand wildcard for exists operator (all fields)', () => {
        const query = filterToEsQuery(
          {
            fields: ['_any'],
            operator: 'exists'
          },
          {
            name: { type: 'text' },
            email: { type: 'keyword' },
            age: { type: 'float' }
          }
        )

        expect(query).toEqual({
          bool: {
            should: [
              { exists: { field: 'name' } },
              { exists: { field: 'email' } },
              { exists: { field: 'age' } }
            ],
            minimum_should_match: 1
          }
        })
      })

      it('should handle multi-field with includes operator', () => {
        const query = filterToEsQuery({
          fields: ['status', 'state'],
          operator: 'includes',
          value: 'active,pending,completed'
        })

        expect(query).toEqual({
          bool: {
            should: [
              { terms: { status: ['active', 'pending', 'completed'] } },
              { terms: { state: ['active', 'pending', 'completed'] } }
            ],
            minimum_should_match: 1
          }
        })
      })
    })

    describe('queryStringFiltersToEsQuery', () => {
      it('should handle multi-field filters in AND context', () => {
        const query = queryStringFiltersToEsQuery(
          {
            filter: [
              {
                fields: ['name', 'email'],
                operator: 'contains',
                value: 'john'
              },
              { field: 'age', operator: 'gte', value: '18' }
            ],
            filterOr: []
          },
          {
            name: { type: 'text' },
            email: { type: 'keyword' },
            age: { type: 'float' }
          }
        )

        expect(query).toEqual({
          bool: {
            must: [
              {
                bool: {
                  should: [
                    { match: { name: 'john' } },
                    {
                      wildcard: {
                        email: { value: '*john*', case_insensitive: true }
                      }
                    }
                  ],
                  minimum_should_match: 1
                }
              },
              { range: { age: { gte: 18 } } }
            ]
          }
        })
      })

      it('should handle wildcard in AND context', () => {
        const query = queryStringFiltersToEsQuery(
          {
            filter: [
              { fields: ['_any'], operator: 'contains', value: 'search' },
              { field: 'status', operator: 'eq', value: 'active' }
            ],
            filterOr: []
          },
          {
            name: { type: 'text' },
            email: { type: 'keyword' },
            status: { type: 'keyword' }
          }
        )

        expect(query).toEqual({
          bool: {
            must: [
              {
                bool: {
                  should: [
                    { match: { name: 'search' } },
                    {
                      wildcard: {
                        email: { value: '*search*', case_insensitive: true }
                      }
                    },
                    {
                      wildcard: {
                        status: { value: '*search*', case_insensitive: true }
                      }
                    }
                  ],
                  minimum_should_match: 1
                }
              },
              { term: { status: { value: 'active' } } }
            ]
          }
        })
      })
    })

    describe('parseQueryStringFilters', () => {
      it('should parse and convert multi-field filter', () => {
        const query = parseQueryStringFilters(
          {
            filter: 'name,email:contains:john'
          },
          {
            name: { type: 'text' },
            email: { type: 'keyword' }
          }
        )

        expect(query).toEqual({
          bool: {
            should: [
              { match: { name: 'john' } },
              {
                wildcard: { email: { value: '*john*', case_insensitive: true } }
              }
            ],
            minimum_should_match: 1
          }
        })
      })

      it('should parse and convert wildcard filter', () => {
        const query = parseQueryStringFilters(
          {
            filter: '_any:contains:search'
          },
          {
            name: { type: 'text' },
            description: { type: 'text' },
            age: { type: 'float' }
          }
        )

        expect(query).toEqual({
          bool: {
            should: [
              { match: { name: 'search' } },
              { match: { description: 'search' } }
            ],
            minimum_should_match: 1
          }
        })
      })

      it('should parse query string with multi-field using qs', () => {
        const query = parseQueryStringFilters(
          'filter[0]=name,email,description:contains:john&filter[1]=age:gte:18',
          {
            name: { type: 'text' },
            email: { type: 'keyword' },
            description: { type: 'text' },
            age: { type: 'float' }
          }
        )

        expect(query).toEqual({
          bool: {
            must: [
              {
                bool: {
                  should: [
                    { match: { name: 'john' } },
                    {
                      wildcard: {
                        email: { value: '*john*', case_insensitive: true }
                      }
                    },
                    { match: { description: 'john' } }
                  ],
                  minimum_should_match: 1
                }
              },
              { range: { age: { gte: 18 } } }
            ]
          }
        })
      })
    })

    describe('createFilterExpressionSchema', () => {
      const AllowedFields = z.enum(['name', 'email', 'status', 'age'])
      const TypedFilterSchema = createFilterExpressionSchema(AllowedFields)

      it('should accept comma-separated field names', () => {
        const result = TypedFilterSchema.parse('name,email:contains:john')

        expect(result).toEqual({
          fields: ['name', 'email'],
          operator: 'contains',
          value: 'john'
        })
      })

      it('should accept wildcard field selector', () => {
        const result = TypedFilterSchema.parse('_any:contains:search')

        expect(result).toEqual({
          fields: ['_any'],
          operator: 'contains',
          value: 'search'
        })
      })

      it('should reject invalid field in multi-field list', () => {
        expect(() =>
          TypedFilterSchema.parse('name,invalidField,email:contains:john')
        ).toThrow()
      })

      it('should accept all valid fields in multi-field list', () => {
        expect(() =>
          TypedFilterSchema.parse('name,email,status:contains:john')
        ).not.toThrow()
      })
    })

    describe('Wildcard with fieldsMetadata integration', () => {
      it('should expand wildcard correctly when listParams includes fieldsMetadata', () => {
        const fieldsMetadata = {
          name: { type: 'keyword', filterable: true, sortable: true },
          email: { type: 'keyword', filterable: true, sortable: true },
          description: { type: 'text', filterable: true, sortable: false },
          age: { type: 'float', filterable: true, sortable: true },
          created_at: { type: 'date', filterable: true, sortable: true }
        } as const

        const AllowedFields = z.enum([
          'name',
          'email',
          'description',
          'age',
          'created_at'
        ])
        const ListParamsSchema = createOffsetPaginationListParamsSchema({
          FilterFieldsEnumSchema: AllowedFields,
          SortFieldsEnumSchema: AllowedFields,
          fieldsMetadata
        })

        const result = ListParamsSchema.parse({
          type: 'offset',
          page: 1,
          size: 50,
          'filter[0]': '_any:contains:hello',
          'filter[1]': 'age:gt:18'
        }) as ReturnType<typeof ListParamsSchema.parse> & {
          fieldsMetadata?: typeof fieldsMetadata
        }

        // Verify fieldsMetadata is included
        expect(result.fieldsMetadata).toEqual(fieldsMetadata)

        // Verify filters are parsed correctly
        expect(result.filter).toHaveLength(2)
        expect(result.filter[0]).toEqual({
          fields: ['_any'],
          operator: 'contains',
          value: 'hello'
        })
        expect(result.filter[1]).toEqual({
          field: 'age',
          operator: 'gt',
          value: '18'
        })

        // Convert to ES query and verify wildcard expansion
        const esQuery = ListParamsToEsQuery.extractAll(result)

        // Should have a bool query with two must clauses
        expect(esQuery.query).toHaveProperty('bool')
        const boolQuery = (esQuery.query as any).bool
        expect(boolQuery.must).toHaveLength(2)

        // First clause should be wildcard expansion (bool/should with name, email, description)
        const wildcardClause = boolQuery.must[0]
        expect(wildcardClause).toHaveProperty('bool')
        expect(wildcardClause.bool.should).toHaveLength(3) // name, email, description (keyword/text fields for contains)

        // Verify each field has the right query type
        const fieldNames = wildcardClause.bool.should.map((q: any) => {
          if (q.wildcard) return Object.keys(q.wildcard)[0]
          if (q.match) return Object.keys(q.match)[0]
          return null
        })
        expect(fieldNames.sort()).toEqual(
          ['description', 'email', 'name'].sort()
        )

        // Second clause should be age > 18
        expect(boolQuery.must[1]).toEqual({
          range: {
            age: { gt: 18 }
          }
        })
      })

      it('should handle wildcard when fieldsMetadata is not provided', () => {
        const AllowedFields = z.enum(['name', 'email', 'age'])
        const ListParamsSchema = createOffsetPaginationListParamsSchema({
          FilterFieldsEnumSchema: AllowedFields,
          SortFieldsEnumSchema: AllowedFields
          // No fieldsMetadata
        })

        const result = ListParamsSchema.parse({
          type: 'offset',
          page: 1,
          size: 50,
          'filter[0]': '_any:contains:hello'
        }) as ReturnType<typeof ListParamsSchema.parse> & {
          fieldsMetadata?: any
        }

        // Should not have fieldsMetadata
        expect(result.fieldsMetadata).toBeUndefined()

        // Convert to ES query - wildcard should return match_none when no metadata
        const esQuery = ListParamsToEsQuery.extractAll(result)

        // Should return a match_none query since wildcard can't expand without metadata
        expect(esQuery.query).toEqual({
          bool: {
            must_not: {
              match_all: {}
            }
          }
        })
      })
    })

    describe('expandWildcardsInFilters', () => {
      it('should expand wildcard filter to actual field names', async () => {
        const { expandWildcardsInFilters, WILDCARD_FIELD } = await import(
          '../filter'
        )

        const fieldsMetadata = {
          name: { type: 'keyword', filterable: true, sortable: true },
          email: { type: 'keyword', filterable: true, sortable: true },
          description: { type: 'text', filterable: true, sortable: false },
          age: { type: 'float', filterable: true, sortable: true },
          created_at: { type: 'date', filterable: true, sortable: true }
        } as const

        const filters = [
          {
            fields: [WILDCARD_FIELD],
            operator: 'contains' as const,
            value: 'hello'
          },
          { field: 'age', operator: 'gt' as const, value: '18' }
        ]

        const expanded = expandWildcardsInFilters(filters, fieldsMetadata)

        expect(expanded).toHaveLength(2)

        // First filter should be expanded to all keyword and text fields
        expect(expanded?.[0]).toEqual({
          fields: ['name', 'email', 'description'],
          operator: 'contains',
          value: 'hello'
        })

        // Second filter should remain unchanged
        expect(expanded?.[1]).toEqual({
          field: 'age',
          operator: 'gt',
          value: '18'
        })
      })

      it('should handle filters without wildcard', async () => {
        const { expandWildcardsInFilters } = await import('../filter')

        const fieldsMetadata = {
          name: { type: 'keyword', filterable: true, sortable: true },
          email: { type: 'keyword', filterable: true, sortable: true }
        } as const

        const filters = [
          { field: 'name', operator: 'eq' as const, value: 'John' },
          { field: 'email', operator: 'contains' as const, value: 'test' }
        ]

        const expanded = expandWildcardsInFilters(filters, fieldsMetadata)

        // Should return filters unchanged
        expect(expanded).toEqual(filters)
      })

      it('should return undefined when filters is undefined', async () => {
        const { expandWildcardsInFilters } = await import('../filter')

        const expanded = expandWildcardsInFilters(undefined, {})

        expect(expanded).toBeUndefined()
      })

      it('should return filters unchanged when fieldsMetadata is not provided', async () => {
        const { expandWildcardsInFilters, WILDCARD_FIELD } = await import(
          '../filter'
        )

        const filters = [
          {
            fields: [WILDCARD_FIELD],
            operator: 'contains' as const,
            value: 'hello'
          }
        ]

        const expanded = expandWildcardsInFilters(filters, undefined)

        // Should return filters unchanged when no metadata
        expect(expanded).toEqual(filters)
      })

      it('should expand wildcard based on operator compatibility', async () => {
        const { expandWildcardsInFilters, WILDCARD_FIELD } = await import(
          '../filter'
        )

        const fieldsMetadata = {
          name: { type: 'keyword', filterable: true, sortable: true },
          email: { type: 'keyword', filterable: true, sortable: true },
          description: { type: 'text', filterable: true, sortable: false },
          age: { type: 'float', filterable: true, sortable: true },
          salary: { type: 'float', filterable: true, sortable: true },
          created_at: { type: 'date', filterable: true, sortable: true },
          updated_at: { type: 'date', filterable: true, sortable: true }
        } as const

        // Test contains operator - should only expand to keyword and text fields
        const containsFilters = [
          {
            fields: [WILDCARD_FIELD],
            operator: 'contains' as const,
            value: 'test'
          }
        ]
        const expandedContains = expandWildcardsInFilters(
          containsFilters,
          fieldsMetadata
        )
        expect(expandedContains?.[0]).toEqual({
          fields: ['name', 'email', 'description'],
          operator: 'contains',
          value: 'test'
        })

        // Test gt operator - should only expand to numeric and date fields
        const gtFilters = [
          { fields: [WILDCARD_FIELD], operator: 'gt' as const, value: '100' }
        ]
        const expandedGt = expandWildcardsInFilters(gtFilters, fieldsMetadata)
        expect(expandedGt?.[0]).toEqual({
          fields: ['age', 'salary', 'created_at', 'updated_at'],
          operator: 'gt',
          value: '100'
        })

        // Test eq operator - should only expand to keyword fields
        const eqFilters = [
          { fields: [WILDCARD_FIELD], operator: 'eq' as const, value: 'active' }
        ]
        const expandedEq = expandWildcardsInFilters(eqFilters, fieldsMetadata)
        expect(expandedEq?.[0]).toEqual({
          fields: ['name', 'email'],
          operator: 'eq',
          value: 'active'
        })
      })
    })
  })
})
