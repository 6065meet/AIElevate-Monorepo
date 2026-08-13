import { describe, expect, it } from 'vitest'
import { ListParamsToEsQuery } from '../ListParamsToEsQuery'

describe('ListParamsToEsQuery', () => {
  describe('extractFilters', () => {
    it('should extract query from single filter', () => {
      const result = ListParamsToEsQuery.extractFilters({
        filter: [{ field: 'status', operator: 'eq', value: 'active' }],
        filterOr: []
      })

      expect(result.query).toEqual({
        term: { status: { value: 'active' } }
      })
    })

    it('should handle multiple AND filters with bool must', () => {
      const result = ListParamsToEsQuery.extractFilters({
        filter: [
          { field: 'status', operator: 'eq', value: 'active' },
          { field: 'verified', operator: 'eq', value: 'true' },
          { field: 'role', operator: 'eq', value: 'admin' }
        ],
        filterOr: []
      })

      expect(result.query).toEqual({
        bool: {
          must: [
            { term: { status: { value: 'active' } } },
            { term: { verified: { value: 'true' } } },
            { term: { role: { value: 'admin' } } }
          ]
        }
      })
    })

    it('should handle multiple OR filters with bool should', () => {
      const result = ListParamsToEsQuery.extractFilters({
        filter: [],
        filterOr: [
          { field: 'status', operator: 'eq', value: 'active' },
          { field: 'status', operator: 'eq', value: 'pending' },
          { field: 'status', operator: 'eq', value: 'draft' }
        ]
      })

      expect(result.query).toEqual({
        bool: {
          should: [
            { term: { status: { value: 'active' } } },
            { term: { status: { value: 'pending' } } },
            { term: { status: { value: 'draft' } } }
          ],
          minimum_should_match: 1
        }
      })
    })

    it('should handle combination of multiple AND and OR filters', () => {
      const result = ListParamsToEsQuery.extractFilters({
        filter: [
          { field: 'verified', operator: 'eq', value: 'true' },
          { field: 'age', operator: 'gte', value: '18' }
        ],
        filterOr: [
          { field: 'role', operator: 'eq', value: 'admin' },
          { field: 'role', operator: 'eq', value: 'moderator' }
        ]
      })

      expect(result.query).toEqual({
        bool: {
          must: [
            { term: { verified: { value: 'true' } } },
            { range: { age: { gte: 18 } } } // Note: numeric strings are converted to numbers
          ],
          should: [
            { term: { role: { value: 'admin' } } },
            { term: { role: { value: 'moderator' } } }
          ],
          minimum_should_match: 1
        }
      })
    })

    it('should handle grouped filters as must groups with OR alternatives', () => {
      const result = ListParamsToEsQuery.extractFilters({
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

      expect(result.query).toEqual({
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

    it('should handle range operators in multiple filters', () => {
      const result = ListParamsToEsQuery.extractFilters({
        filter: [
          { field: 'createdAt', operator: 'gte', value: '2024-01-01' },
          { field: 'createdAt', operator: 'lte', value: '2024-12-31' },
          { field: 'status', operator: 'eq', value: 'active' }
        ],
        filterOr: []
      })

      expect(result.query).toEqual({
        bool: {
          must: [
            { range: { createdAt: { gte: '2024-01-01' } } },
            { range: { createdAt: { lte: '2024-12-31' } } },
            { term: { status: { value: 'active' } } }
          ]
        }
      })
    })

    it('should handle text search in multiple filters', () => {
      const result = ListParamsToEsQuery.extractFilters({
        filter: [
          { field: 'name', operator: 'contains', value: 'john' },
          { field: 'email', operator: 'contains', value: 'ailevate' },
          { field: 'status', operator: 'eq', value: 'active' }
        ],
        filterOr: []
      })

      // Without fieldTypes metadata, contains defaults to wildcard
      expect(result.query).toEqual({
        bool: {
          must: [
            {
              wildcard: {
                name: { value: '*john*', case_insensitive: true }
              }
            },
            {
              wildcard: {
                email: { value: '*ailevate*', case_insensitive: true }
              }
            },
            { term: { status: { value: 'active' } } }
          ]
        }
      })
    })

    it('should handle text search on keyword fields', () => {
      const result = ListParamsToEsQuery.extractFilters({
        filter: [
          {
            field: 'user.email.keyword',
            operator: 'contains',
            value: 'ailevate'
          },
          { field: 'user.name.keyword', operator: 'contains', value: 'john' }
        ],
        filterOr: []
      })

      expect(result.query).toEqual({
        bool: {
          must: [
            {
              wildcard: {
                'user.email.keyword': {
                  value: '*ailevate*',
                  case_insensitive: true
                }
              }
            },
            {
              wildcard: {
                'user.name.keyword': { value: '*john*', case_insensitive: true }
              }
            }
          ]
        }
      })
    })

    it('should handle exists operator with other filters', () => {
      const result = ListParamsToEsQuery.extractFilters({
        filter: [
          { field: 'email', operator: 'exists', value: undefined },
          { field: 'status', operator: 'eq', value: 'active' }
        ],
        filterOr: []
      })

      expect(result.query).toEqual({
        bool: {
          must: [
            { exists: { field: 'email' } },
            { term: { status: { value: 'active' } } }
          ]
        }
      })
    })

    it('should handle no filters (match_all)', () => {
      const result = ListParamsToEsQuery.extractFilters({
        filter: [],
        filterOr: []
      })

      expect(result.query).toEqual({ match_all: {} })
    })
  })

  describe('extractSort', () => {
    it('should extract sort from tuples', () => {
      const result = ListParamsToEsQuery.extractSort([
        ['createdAt', 'desc'],
        ['name', 'asc']
      ])

      expect(result.sort).toEqual([{ createdAt: 'desc' }, { name: 'asc' }])
    })

    it('should handle empty sort', () => {
      const result = ListParamsToEsQuery.extractSort(undefined)
      expect(result.sort).toBeUndefined()
    })

    it('should handle empty array', () => {
      const result = ListParamsToEsQuery.extractSort([])
      expect(result.sort).toBeUndefined()
    })

    it('should emit a script sort for fields with caseInsensitiveSort: true', () => {
      const fieldsMetadata = {
        description: {
          type: 'keyword' as const,
          sortable: true,
          caseInsensitiveSort: true
        }
      }

      const result = ListParamsToEsQuery.extractSort(
        [['description', 'asc']],
        fieldsMetadata
      )

      expect(result.sort).toEqual([
        {
          _script: {
            type: 'string',
            script: {
              lang: 'painless',
              source: `doc['description'].size() > 0 ? doc['description'].value.toLowerCase() : ''`
            },
            order: 'asc'
          }
        }
      ])
    })

    it('should emit a plain keyword sort for fields without caseInsensitiveSort', () => {
      const fieldsMetadata = {
        code: { type: 'keyword' as const, sortable: true }
      }

      const result = ListParamsToEsQuery.extractSort(
        [['code', 'desc']],
        fieldsMetadata
      )

      expect(result.sort).toEqual([{ code: 'desc' }])
    })

    it('should mix script and plain sorts in a single request', () => {
      const fieldsMetadata = {
        description: {
          type: 'keyword' as const,
          sortable: true,
          caseInsensitiveSort: true
        },
        code: { type: 'keyword' as const, sortable: true }
      }

      const result = ListParamsToEsQuery.extractSort(
        [
          ['description', 'asc'],
          ['code', 'desc']
        ],
        fieldsMetadata
      )

      expect(result.sort).toEqual([
        {
          _script: {
            type: 'string',
            script: {
              lang: 'painless',
              source: `doc['description'].size() > 0 ? doc['description'].value.toLowerCase() : ''`
            },
            order: 'asc'
          }
        },
        { code: 'desc' }
      ])
    })

    it('should fall back to plain sort when fieldsMetadata is not provided', () => {
      const result = ListParamsToEsQuery.extractSort([['description', 'asc']])
      expect(result.sort).toEqual([{ description: 'asc' }])
    })
  })

  describe('extractOffsetPagination', () => {
    it('should extract from and size', () => {
      const result = ListParamsToEsQuery.extractOffsetPagination(2, 25)

      expect(result.from).toBe(25) // (page 2 - 1) * size 25
      expect(result.size).toBe(25)
    })

    it('should use defaults', () => {
      const result = ListParamsToEsQuery.extractOffsetPagination()

      expect(result.from).toBe(0) // page 1
      expect(result.size).toBe(10) // default size
    })

    it('should throw on pagination depth limit', () => {
      expect(() =>
        ListParamsToEsQuery.extractOffsetPagination(101, 100)
      ).toThrow('Pagination depth exceeds Elasticsearch limit')
    })

    it('should throw on invalid page', () => {
      expect(() => ListParamsToEsQuery.extractOffsetPagination(0, 10)).toThrow(
        'Page number must be >= 1'
      )
    })
  })

  describe('extractCursorPagination', () => {
    it('should extract size + 1', () => {
      const result = ListParamsToEsQuery.extractCursorPagination(25)

      expect(result.size).toBe(26) // size + 1
      expect(result.search_after).toBeUndefined()
    })

    it('should include search_after when provided', () => {
      const search_after = [1234567890, 'id123']
      const result = ListParamsToEsQuery.extractCursorPagination(
        25,
        search_after
      )

      expect(result.size).toBe(26)
      expect(result.search_after).toEqual(search_after)
    })

    it('should use default size', () => {
      const result = ListParamsToEsQuery.extractCursorPagination()

      expect(result.size).toBe(11) // default 10 + 1
    })
  })

  describe('extractSearchAfter', () => {
    it('should decode cursor with sort and search_after', () => {
      const cursor = ListParamsToEsQuery.encodeCursor(
        [{ createdAt: 'desc' }],
        [1234567890, 'id123']
      )

      const result = ListParamsToEsQuery.extractSearchAfter(cursor)

      expect(result.sort).toEqual([{ createdAt: 'desc' }])
      expect(result.search_after).toEqual([1234567890, 'id123'])
      expect(result.filter).toBeUndefined()
      expect(result.filterOr).toBeUndefined()
    })

    it('should decode cursor with filters', () => {
      const cursor = ListParamsToEsQuery.encodeCursor(
        [{ createdAt: 'desc' }],
        [1234567890, 'id123'],
        [{ field: 'status', operator: 'eq', value: 'active' }],
        [{ field: 'premium', operator: 'eq', value: 'true' }]
      )

      const result = ListParamsToEsQuery.extractSearchAfter(cursor)

      expect(result.sort).toEqual([{ createdAt: 'desc' }])
      expect(result.search_after).toEqual([1234567890, 'id123'])
      expect(result.filter).toEqual([
        { field: 'status', operator: 'eq', value: 'active' }
      ])
      expect(result.filterOr).toEqual([
        { field: 'premium', operator: 'eq', value: 'true' }
      ])
    })

    it('should decode cursor with grouped filters', () => {
      const cursor = ListParamsToEsQuery.encodeCursor(
        [{ createdAt: 'desc' }],
        [1234567890, 'id123'],
        [],
        [],
        [
          [
            [
              { field: 'potentialAmount', operator: 'gte', value: '0' },
              { field: 'potentialAmount', operator: 'lt', value: '100' }
            ],
            [{ field: 'potentialAmount', operator: 'gt', value: '1000' }]
          ]
        ]
      )

      const result = ListParamsToEsQuery.extractSearchAfter(cursor)

      expect(result.filterGroups).toEqual([
        [
          [
            { field: 'potentialAmount', operator: 'gte', value: '0' },
            { field: 'potentialAmount', operator: 'lt', value: '100' }
          ],
          [{ field: 'potentialAmount', operator: 'gt', value: '1000' }]
        ]
      ])
    })

    it('should throw on invalid cursor', () => {
      expect(() => ListParamsToEsQuery.extractSearchAfter('invalid')).toThrow(
        'Invalid cursor format'
      )
    })
  })

  describe('encodeCursor', () => {
    it('should encode sort and search_after only', () => {
      const cursor = ListParamsToEsQuery.encodeCursor(
        [{ createdAt: 'desc' }],
        [1234567890, 'id123']
      )

      const decoded = JSON.parse(
        Buffer.from(cursor, 'base64').toString('utf-8')
      )
      expect(decoded).toEqual({
        sort: [{ createdAt: 'desc' }],
        search_after: [1234567890, 'id123'],
        filter: undefined,
        filterOr: undefined
      })
    })

    it('should encode with filters for consistent pagination', () => {
      const cursor = ListParamsToEsQuery.encodeCursor(
        [{ createdAt: 'desc' }],
        [1234567890, 'id123'],
        [{ field: 'status', operator: 'eq', value: 'active' }],
        [{ field: 'verified', operator: 'eq', value: 'true' }]
      )

      const decoded = JSON.parse(
        Buffer.from(cursor, 'base64').toString('utf-8')
      )
      expect(decoded).toEqual({
        sort: [{ createdAt: 'desc' }],
        search_after: [1234567890, 'id123'],
        filter: [{ field: 'status', operator: 'eq', value: 'active' }],
        filterOr: [{ field: 'verified', operator: 'eq', value: 'true' }]
      })
    })
  })

  describe('extractAll - offset pagination', () => {
    it('should combine all parameters with single filter', () => {
      const result = ListParamsToEsQuery.extractAll({
        type: 'offset',
        filter: [{ field: 'status', operator: 'eq', value: 'active' }],
        filterOr: [],
        sort: [['createdAt', 'desc']],
        page: 2,
        size: 25
      })

      expect(result.query).toEqual({
        term: { status: { value: 'active' } }
      })
      expect(result.sort).toEqual([{ createdAt: 'desc' }])
      expect(result.from).toBe(25)
      expect(result.size).toBe(25)
    })

    it('wraps the query in a bool.must with the provided scope filters', () => {
      const scopeFilter = { terms: { organization_id: ['org-1', 'org-2'] } }

      const result = ListParamsToEsQuery.extractAll(
        {
          type: 'offset',
          filter: [{ field: 'status', operator: 'eq', value: 'active' }],
          filterOr: [],
          sort: [],
          page: 1,
          size: 25
        },
        { scopeFilters: [scopeFilter] }
      )

      expect(result.query).toEqual({
        bool: {
          must: [{ term: { status: { value: 'active' } } }, scopeFilter]
        }
      })
    })

    it('applies scope filters even when there are no user filters', () => {
      const scopeFilter = { terms: { organization_id: ['org-1'] } }

      const result = ListParamsToEsQuery.extractAll(
        {
          type: 'offset',
          filter: [],
          filterOr: [],
          sort: [],
          page: 1,
          size: 25
        },
        { scopeFilters: [scopeFilter] }
      )

      expect(result.query).toEqual({
        bool: {
          must: [{ match_all: {} }, scopeFilter]
        }
      })
    })

    it('requests exact totals when trackTotalHits is enabled', () => {
      const result = ListParamsToEsQuery.extractAll(
        {
          type: 'offset',
          filter: [],
          filterOr: [],
          sort: [],
          page: 1,
          size: 25
        },
        { trackTotalHits: true }
      )

      expect(result.track_total_hits).toBe(true)
    })

    it('should handle multiple AND filters', () => {
      const result = ListParamsToEsQuery.extractAll({
        type: 'offset',
        filter: [
          { field: 'user.active', operator: 'eq', value: 'true' },
          {
            field: 'user.email.keyword',
            operator: 'contains',
            value: 'ailevate'
          },
          { field: 'user.verified', operator: 'eq', value: 'true' }
        ],
        filterOr: [],
        sort: [
          ['user.email.keyword', 'asc'],
          ['user.name.keyword', 'asc']
        ],
        page: 2,
        size: 50
      })

      expect(result.query).toEqual({
        bool: {
          must: [
            { term: { 'user.active': { value: 'true' } } },
            {
              wildcard: {
                'user.email.keyword': {
                  value: '*ailevate*',
                  case_insensitive: true
                }
              }
            },
            { term: { 'user.verified': { value: 'true' } } }
          ]
        }
      })
      expect(result.sort).toEqual([
        { 'user.email.keyword': 'asc' },
        { 'user.name.keyword': 'asc' }
      ])
      expect(result.from).toBe(50) // (page 2 - 1) * 50
      expect(result.size).toBe(50)
    })

    it('should handle multiple OR filters', () => {
      const result = ListParamsToEsQuery.extractAll({
        type: 'offset',
        filter: [],
        filterOr: [
          { field: 'role', operator: 'eq', value: 'admin' },
          { field: 'role', operator: 'eq', value: 'moderator' },
          { field: 'role', operator: 'eq', value: 'editor' }
        ],
        sort: [['createdAt', 'desc']],
        page: 1,
        size: 20
      })

      expect(result.query).toEqual({
        bool: {
          should: [
            { term: { role: { value: 'admin' } } },
            { term: { role: { value: 'moderator' } } },
            { term: { role: { value: 'editor' } } }
          ],
          minimum_should_match: 1
        }
      })
      expect(result.from).toBe(0)
      expect(result.size).toBe(20)
    })

    it('should handle combination of multiple AND and OR filters', () => {
      const result = ListParamsToEsQuery.extractAll({
        type: 'offset',
        filter: [
          { field: 'verified', operator: 'eq', value: 'true' },
          { field: 'status', operator: 'eq', value: 'active' }
        ],
        filterOr: [
          { field: 'role', operator: 'eq', value: 'admin' },
          { field: 'role', operator: 'eq', value: 'moderator' }
        ],
        sort: [['createdAt', 'desc']],
        page: 1,
        size: 10
      })

      expect(result.query).toEqual({
        bool: {
          must: [
            { term: { verified: { value: 'true' } } },
            { term: { status: { value: 'active' } } }
          ],
          should: [
            { term: { role: { value: 'admin' } } },
            { term: { role: { value: 'moderator' } } }
          ],
          minimum_should_match: 1
        }
      })
      expect(result.from).toBe(0)
      expect(result.size).toBe(10)
    })

    it('should handle defaults', () => {
      const result = ListParamsToEsQuery.extractAll({
        type: 'offset',
        filter: [],
        filterOr: [],
        page: undefined,
        size: undefined
      })

      expect(result.query).toEqual({ match_all: {} })
      expect(result.from).toBe(0)
      expect(result.size).toBe(10)
    })
  })

  describe('extractAll - cursor pagination', () => {
    it('should throw error when sort is missing for initial cursor request', () => {
      expect(() =>
        ListParamsToEsQuery.extractAll({
          type: 'cursor',
          filter: [],
          filterOr: [],
          sort: undefined,
          cursor: undefined,
          size: 25
        })
      ).toThrow(
        'Cursor pagination requires at least one sort field. Provide a sort parameter or use offset pagination instead.'
      )
    })

    it('should throw error when sort is empty array for initial cursor request', () => {
      expect(() =>
        ListParamsToEsQuery.extractAll({
          type: 'cursor',
          filter: [],
          filterOr: [],
          sort: [],
          cursor: undefined,
          size: 25
        })
      ).toThrow('Cursor pagination requires at least one sort field')
    })

    it('should handle initial request', () => {
      const result = ListParamsToEsQuery.extractAll({
        type: 'cursor',
        filter: [{ field: 'status', operator: 'eq', value: 'active' }],
        filterOr: [],
        sort: [['createdAt', 'desc']],
        cursor: undefined,
        size: 25
      })

      expect(result.query).toEqual({
        term: { status: { value: 'active' } }
      })
      expect(result.sort).toEqual([{ createdAt: 'desc' }])
      expect(result.size).toBe(26)
      expect(result.search_after).toBeUndefined()
    })

    it('should throw error when filter is provided with cursor', () => {
      const cursor = ListParamsToEsQuery.encodeCursor(
        [{ createdAt: 'desc' }],
        [1234567890, 'id123'],
        [{ field: 'status', operator: 'eq', value: 'archived' }],
        []
      )

      expect(() =>
        ListParamsToEsQuery.extractAll({
          type: 'cursor',
          filter: [{ field: 'status', operator: 'eq', value: 'active' }],
          filterOr: [],
          cursor,
          size: 25
        })
      ).toThrow(
        'Cannot provide filter or filterOr parameters when using a cursor'
      )
    })

    it('should throw error when filterOr is provided with cursor', () => {
      const cursor = ListParamsToEsQuery.encodeCursor(
        [{ createdAt: 'desc' }],
        [1234567890, 'id123'],
        [],
        []
      )

      expect(() =>
        ListParamsToEsQuery.extractAll({
          type: 'cursor',
          filter: [],
          filterOr: [{ field: 'status', operator: 'eq', value: 'active' }],
          cursor,
          size: 25
        })
      ).toThrow(
        'Cannot provide filter or filterOr parameters when using a cursor'
      )
    })

    it('should throw error when sort is provided with cursor', () => {
      const cursor = ListParamsToEsQuery.encodeCursor(
        [{ createdAt: 'desc' }],
        [1234567890, 'id123']
      )

      expect(() =>
        ListParamsToEsQuery.extractAll({
          type: 'cursor',
          filter: [],
          filterOr: [],
          sort: [['name', 'asc']],
          cursor,
          size: 25
        })
      ).toThrow('Cannot provide sort parameter when using a cursor')
    })

    it('should extract filters from cursor when only cursor is provided', () => {
      // Create a cursor with filters embedded
      const cursor = ListParamsToEsQuery.encodeCursor(
        [{ 'user.email.keyword': 'asc' }],
        ['danny.diaz.1@ailevate.com'],
        [{ field: 'user.active', operator: 'eq', value: 'false' }],
        [{ field: 'verified', operator: 'eq', value: 'true' }]
      )

      // Pass empty filters in params - should use cursor filters
      const result = ListParamsToEsQuery.extractAll({
        type: 'cursor',
        cursor,
        filter: [],
        filterOr: [],
        size: 50
      })

      // Should use filters from cursor
      expect(result.query).toEqual({
        bool: {
          must: [{ term: { 'user.active': { value: 'false' } } }],
          should: [{ term: { verified: { value: 'true' } } }],
          minimum_should_match: 1
        }
      })
      expect(result.sort).toEqual([{ 'user.email.keyword': 'asc' }])
      expect(result.size).toBe(51) // 50 + 1
      expect(result.search_after).toEqual(['danny.diaz.1@ailevate.com'])
    })

    it('should extract grouped filters from cursor when only cursor is provided', () => {
      const cursor = ListParamsToEsQuery.encodeCursor(
        [{ createdAt: 'desc' }],
        [1234567890, 'id123'],
        [],
        [],
        [
          [
            [
              { field: 'potentialAmount', operator: 'gte', value: '0' },
              { field: 'potentialAmount', operator: 'lt', value: '100' }
            ],
            [{ field: 'potentialAmount', operator: 'gt', value: '1000' }]
          ]
        ]
      )

      const result = ListParamsToEsQuery.extractAll({
        type: 'cursor',
        cursor,
        filter: [],
        filterOr: [],
        size: 25
      })

      expect(result.query).toEqual({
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
      })
      expect(result.sort).toEqual([{ createdAt: 'desc' }])
      expect(result.search_after).toEqual([1234567890, 'id123'])
    })
  })

  describe('Elasticsearch Query Structure Validation', () => {
    it('should produce valid ES query for complex multi-filter scenario', () => {
      // Simulate a real-world query: active, verified users with specific roles
      const result = ListParamsToEsQuery.extractAll({
        type: 'offset',
        filter: [
          { field: 'user.active', operator: 'eq', value: 'true' },
          { field: 'user.verified', operator: 'eq', value: 'true' },
          { field: 'user.email', operator: 'contains', value: 'ailevate' },
          { field: 'user.createdAt', operator: 'gte', value: '2024-01-01' }
        ],
        filterOr: [
          { field: 'user.role', operator: 'eq', value: 'admin' },
          { field: 'user.role', operator: 'eq', value: 'moderator' },
          { field: 'user.role', operator: 'eq', value: 'editor' }
        ],
        sort: [
          ['user.email.keyword', 'asc'],
          ['user.createdAt', 'desc']
        ],
        page: 1,
        size: 50
      })

      // Verify the query structure matches Elasticsearch DSL
      expect(result).toHaveProperty('query')
      expect(result).toHaveProperty('sort')
      expect(result).toHaveProperty('from')
      expect(result).toHaveProperty('size')

      // Verify query structure
      expect(result.query).toHaveProperty('bool')
      if ('bool' in result.query) {
        expect(result.query.bool).toHaveProperty('must')
        expect(result.query.bool).toHaveProperty('should')
        expect(result.query.bool).toHaveProperty('minimum_should_match')

        // Verify must clause is an array
        expect(Array.isArray(result.query.bool.must)).toBe(true)
        expect(result.query.bool.must).toHaveLength(4)

        // Verify should clause is an array
        expect(Array.isArray(result.query.bool.should)).toBe(true)
        expect(result.query.bool.should).toHaveLength(3)
      }

      // Verify sort is an array of objects
      expect(Array.isArray(result.sort)).toBe(true)
      expect(result.sort).toHaveLength(2)
      if (result.sort) {
        expect(result.sort[0]).toEqual({ 'user.email.keyword': 'asc' })
        expect(result.sort[1]).toEqual({ 'user.createdAt': 'desc' })
      }

      // Verify pagination values
      expect(result.from).toBe(0)
      expect(result.size).toBe(50)
    })

    it('should produce valid ES query structure that can be directly used in ES request', () => {
      const result = ListParamsToEsQuery.extractAll({
        type: 'offset',
        filter: [
          { field: 'status', operator: 'eq', value: 'published' },
          { field: 'views', operator: 'gte', value: '100' }
        ],
        filterOr: [
          { field: 'category', operator: 'eq', value: 'tech' },
          { field: 'category', operator: 'eq', value: 'science' }
        ],
        sort: [['publishedAt', 'desc']],
        page: 3,
        size: 20
      })

      // This structure should be directly usable in an ES query
      const esRequestBody = {
        query: result.query,
        sort: result.sort,
        from: result.from,
        size: result.size
      }

      // Verify it has all required properties for ES
      expect(esRequestBody.query).toBeDefined()
      expect(esRequestBody.sort).toBeDefined()
      expect(esRequestBody.from).toBe(40) // (page 3 - 1) * 20
      expect(esRequestBody.size).toBe(20)

      // Verify the query is a valid bool query
      if ('bool' in esRequestBody.query) {
        expect(esRequestBody.query.bool.must).toEqual([
          { term: { status: { value: 'published' } } },
          { range: { views: { gte: 100 } } }
        ])
        expect(esRequestBody.query.bool.should).toEqual([
          { term: { category: { value: 'tech' } } },
          { term: { category: { value: 'science' } } }
        ])
        expect(esRequestBody.query.bool.minimum_should_match).toBe(1)
      }
    })

    it('should produce valid cursor pagination query for ES', () => {
      const result = ListParamsToEsQuery.extractAll({
        type: 'cursor',
        filter: [{ field: 'status', operator: 'eq', value: 'active' }],
        filterOr: [],
        sort: [
          ['createdAt', 'desc'],
          ['_id', 'asc']
        ],
        cursor: undefined,
        size: 25
      })

      // Cursor pagination should have sort but no from
      expect(result).not.toHaveProperty('from')
      expect(result).toHaveProperty('size')
      expect(result).toHaveProperty('sort')
      expect(result.size).toBe(26) // size + 1 for hasMore detection

      // Verify sort structure
      expect(result.sort).toEqual([{ createdAt: 'desc' }, { _id: 'asc' }])
    })
    describe('distinct mode', () => {
      it('should build composite aggregation for offset distinct requests', () => {
        const result = ListParamsToEsQuery.extractAll({
          type: 'offset',
          filter: [{ field: 'status', operator: 'eq', value: 'active' }],
          filterOr: [],
          distinctFields: ['status', 'category'],
          page: 2,
          size: 10
        })

        expect(result.size).toBe(0)
        expect(result.sort).toBeUndefined()
        expect(result.aggs?.distinct_values.composite.size).toBe(21)
        expect(result.aggs?.distinct_values.composite.sources).toEqual([
          {
            status: {
              terms: { field: 'status', order: 'asc', missing_bucket: true }
            }
          },
          {
            category: {
              terms: { field: 'category', order: 'asc', missing_bucket: true }
            }
          }
        ])
      })

      it('should build composite aggregation with after_key for cursor distinct requests', () => {
        const cursor = ListParamsToEsQuery.encodeCursor(
          undefined,
          undefined,
          [{ field: 'status', operator: 'eq', value: 'active' }],
          [],
          {
            distinctFields: ['status'],
            after_key: { status: 'pending' }
          }
        )

        const result = ListParamsToEsQuery.extractAll({
          type: 'cursor',
          filter: [],
          filterOr: [],
          cursor,
          size: 5
        })

        expect(result.size).toBe(0)
        expect(result.aggs?.distinct_values.composite.size).toBe(6)
        expect(result.aggs?.distinct_values.composite.after).toEqual({
          status: 'pending'
        })
      })

      it('should preserve sort order from cursor on cursor distinct continuation requests', () => {
        // Encode a cursor that carries a custom sort order (desc) for the distinct field.
        // params.sort will be absent on the continuation request, so the sort must come
        // from the cursor; otherwise the composite aggregation would silently fall back
        // to the default ascending order and produce an inconsistent page.
        const cursor = ListParamsToEsQuery.encodeCursor(
          [{ status: 'desc' }],
          undefined,
          [{ field: 'status', operator: 'eq', value: 'active' }],
          [],
          {
            distinctFields: ['status'],
            after_key: { status: 'pending' }
          }
        )

        const result = ListParamsToEsQuery.extractAll({
          type: 'cursor',
          filter: [],
          filterOr: [],
          cursor,
          size: 5
        })

        expect(result.size).toBe(0)
        // The composite source should use the sort order decoded from the cursor (desc),
        // not fall back to the default (asc).
        expect(
          result.aggs?.distinct_values.composite.sources[0]?.status?.terms
            ?.order
        ).toBe('desc')
        expect(result.aggs?.distinct_values.composite.after).toEqual({
          status: 'pending'
        })
      })

      it('should reject sorts outside of distinctFields', () => {
        expect(() =>
          ListParamsToEsQuery.extractAll({
            type: 'offset',
            filter: [],
            filterOr: [],
            distinctFields: ['status'],
            sort: [['createdAt', 'desc']],
            page: 1,
            size: 10
          })
        ).toThrow(
          'Distinct mode sort field "createdAt" must be included in distinctFields.'
        )
      })
    })
  })

  describe('runtime_mappings (computed fields)', () => {
    const fieldsMetadata = {
      name_sortable: {
        type: 'keyword' as const,
        filterable: true,
        sortable: true,
        columnId: 'name',
        runtimeScript: "emit(doc['last'].value + ', ' + doc['first'].value);"
      },
      status: { type: 'keyword' as const, filterable: true, sortable: true }
    }

    it('buildRuntimeMappings emits a painless runtime field per runtimeScript', () => {
      expect(ListParamsToEsQuery.buildRuntimeMappings(fieldsMetadata)).toEqual({
        name_sortable: {
          type: 'keyword',
          script: {
            lang: 'painless',
            source: "emit(doc['last'].value + ', ' + doc['first'].value);"
          }
        }
      })
    })

    it('returns undefined when no field declares a runtimeScript', () => {
      expect(
        ListParamsToEsQuery.buildRuntimeMappings({
          status: { type: 'keyword', filterable: true }
        })
      ).toBeUndefined()
    })

    it('extractAll attaches runtime_mappings so every search path includes it', () => {
      const result = ListParamsToEsQuery.extractAll({
        type: 'offset',
        filter: [
          { field: 'name_sortable', operator: 'contains', value: 'doe' }
        ],
        filterOr: [],
        sort: [['name_sortable', 'asc']],
        page: 1,
        size: 25,
        fieldsMetadata
      })

      expect(result.runtime_mappings).toEqual({
        name_sortable: {
          type: 'keyword',
          script: {
            lang: 'painless',
            source: "emit(doc['last'].value + ', ' + doc['first'].value);"
          }
        }
      })
    })
  })
})
