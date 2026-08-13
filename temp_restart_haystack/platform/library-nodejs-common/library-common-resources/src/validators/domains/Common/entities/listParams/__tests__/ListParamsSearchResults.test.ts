import { describe, expect, it } from 'vitest'
import { z } from 'zod'
import type { EsSearchResults } from '../../elasticSearch'
import type {
  CursorPaginationListParams,
  OffsetPaginationListParams
} from '../index'
import { ListParamsSearchResults } from '../ListParamsSearchResults'
import { ListParamsToEsQuery } from '../ListParamsToEsQuery'

describe('ListParamsSearchResults', () => {
  const TestSchema = z.object({
    _id: z.string(),
    name: z.string(),
    status: z.string()
  })

  describe('offset pagination', () => {
    it('should return complete metadata with pagination, sort, and filters', () => {
      const listParams: OffsetPaginationListParams = {
        type: 'offset',
        filter: [{ field: 'user.active', operator: 'eq', value: 'false' }],
        filterOr: [],
        sort: [['user.email.keyword', 'asc']],
        page: 1,
        size: 50
      }

      const esResults: EsSearchResults = {
        hits: {
          total: { value: 5, relation: 'eq' },
          hits: [
            {
              _id: '1',
              _source: { name: 'Test 1', status: 'active' },
              _index: 'test',
              _score: 1
            },
            {
              _id: '2',
              _source: { name: 'Test 2', status: 'active' },
              _index: 'test',
              _score: 1
            },
            {
              _id: '3',
              _source: { name: 'Test 3', status: 'active' },
              _index: 'test',
              _score: 1
            },
            {
              _id: '4',
              _source: { name: 'Test 4', status: 'active' },
              _index: 'test',
              _score: 1
            },
            {
              _id: '5',
              _source: { name: 'Test 5', status: 'active' },
              _index: 'test',
              _score: 1
            }
          ]
        }
      }

      const results = new ListParamsSearchResults(esResults, listParams)
      const output = results.parseHitsWithMetadata(TestSchema)

      expect(output.data).toHaveLength(5)
      expect(output.data[0]).toEqual({
        _id: '1',
        name: 'Test 1',
        status: 'active'
      })

      expect(output.metadata).toEqual({
        pagination: {
          type: 'offset',
          page: 1,
          size: 5,
          total: 5,
          totalPages: 1,
          hasMore: false
        },
        sort: [['user.email.keyword', 'asc']],
        filter: [{ field: 'user.active', operator: 'eq', value: 'false' }],
        filterOr: []
      })
    })

    it('should handle pagination with hasMore true', () => {
      const listParams: OffsetPaginationListParams = {
        type: 'offset',
        filter: [],
        filterOr: [],
        page: 2,
        size: 10
      }

      const esResults: EsSearchResults = {
        hits: {
          total: { value: 25, relation: 'eq' },
          hits: Array.from({ length: 5 }, (_, i) => ({
            _id: `${i + 11}`,
            _source: { name: `Test ${i + 11}`, status: 'active' },
            _index: 'test',
            _score: 1
          }))
        }
      }

      const results = new ListParamsSearchResults(esResults, listParams)
      const output = results.parseHitsWithMetadata(TestSchema)

      expect(output.data).toHaveLength(5)
      expect(output.metadata.pagination).toMatchObject({
        type: 'offset',
        page: 2,
        size: 5,
        total: 25,
        totalPages: 3,
        hasMore: true
      })
    })

    it('should handle empty results with metadata', () => {
      const listParams: OffsetPaginationListParams = {
        type: 'offset',
        filter: [{ field: 'status', operator: 'eq', value: 'inactive' }],
        filterOr: [{ field: 'archived', operator: 'eq', value: 'true' }],
        sort: [['createdAt', 'desc']],
        page: 1,
        size: 10
      }

      const esResults: EsSearchResults = {
        hits: {
          total: { value: 0, relation: 'eq' },
          hits: []
        }
      }

      const results = new ListParamsSearchResults(esResults, listParams)
      const output = results.parseHitsWithMetadata(TestSchema)

      expect(output.data).toHaveLength(0)
      expect(output.metadata).toEqual({
        pagination: {
          type: 'offset',
          page: 1,
          size: 0,
          total: 0,
          totalPages: 0,
          hasMore: false
        },
        sort: [['createdAt', 'desc']],
        filter: [{ field: 'status', operator: 'eq', value: 'inactive' }],
        filterOr: [{ field: 'archived', operator: 'eq', value: 'true' }]
      })
    })

    it('should use default values when page/size not provided', () => {
      const listParams: OffsetPaginationListParams = {
        type: 'offset',
        filter: [],
        filterOr: []
      }

      const esResults: EsSearchResults = {
        hits: {
          total: { value: 50, relation: 'eq' },
          hits: Array.from({ length: 10 }, (_, i) => ({
            _id: `${i + 1}`,
            _source: { name: `Test ${i + 1}`, status: 'active' },
            _index: 'test',
            _score: 1
          }))
        }
      }

      const results = new ListParamsSearchResults(esResults, listParams)
      const output = results.parseHitsWithMetadata(TestSchema)

      expect(output.metadata).toEqual({
        pagination: {
          type: 'offset',
          page: 1, // default
          size: 10,
          total: 50,
          totalPages: 5,
          hasMore: true
        },
        sort: undefined,
        filter: [],
        filterOr: []
      })
    })

    it('should handle multiple filters', () => {
      const listParams: OffsetPaginationListParams = {
        type: 'offset',
        filter: [
          { field: 'status', operator: 'eq', value: 'active' },
          { field: 'role', operator: 'neq', value: 'admin' }
        ],
        filterOr: [{ field: 'verified', operator: 'neq', value: 'true' }],
        sort: [
          ['createdAt', 'desc'],
          ['name.keyword', 'asc']
        ],
        page: 1,
        size: 20
      }

      const esResults: EsSearchResults = {
        hits: {
          total: { value: 15, relation: 'eq' },
          hits: Array.from({ length: 15 }, (_, i) => ({
            _id: `${i + 1}`,
            _source: { name: `Test ${i + 1}`, status: 'active' },
            _index: 'test',
            _score: 1
          }))
        }
      }

      const results = new ListParamsSearchResults(esResults, listParams)
      const output = results.parseHitsWithMetadata(TestSchema)

      expect(output.metadata).toEqual({
        pagination: {
          type: 'offset',
          page: 1,
          size: 15,
          total: 15,
          totalPages: 1,
          hasMore: false
        },
        sort: [
          ['createdAt', 'desc'],
          ['name.keyword', 'asc']
        ],
        filter: [
          { field: 'status', operator: 'eq', value: 'active' },
          { field: 'role', operator: 'neq', value: 'admin' }
        ],
        filterOr: [{ field: 'verified', operator: 'neq', value: 'true' }]
      })
    })
  })

  describe('distinct mode', () => {
    it('should return distinctData for offset distinct requests', () => {
      const listParams: OffsetPaginationListParams = {
        type: 'offset',
        filter: [],
        filterOr: [],
        distinctFields: ['status'],
        page: 1,
        size: 2
      }

      const esResults: EsSearchResults = {
        hits: {
          total: { value: 0, relation: 'eq' },
          hits: []
        },
        aggregations: {
          distinct_values: {
            buckets: [
              { key: { status: 'active' } },
              { key: { status: 'pending' } }
            ]
          },
          distinct_total: {
            value: 2
          }
        }
      }

      const results = new ListParamsSearchResults(esResults, listParams)
      const output = results.parseHitsWithMetadata(TestSchema)

      expect(output.data).toEqual([])
      expect(output.distinctData).toEqual([
        { status: 'active' },
        { status: 'pending' }
      ])
      expect(output.metadata.pagination).toMatchObject({
        type: 'offset',
        page: 1,
        size: 2,
        total: 2,
        totalPages: 1,
        hasMore: false
      })
    })

    it('should emit distinct cursor when more buckets are available', () => {
      const listParams: CursorPaginationListParams = {
        type: 'cursor',
        filter: [],
        filterOr: [],
        distinctFields: ['status'],
        size: 2
      }

      const esResults: EsSearchResults = {
        hits: {
          total: { value: 0, relation: 'eq' },
          hits: []
        },
        aggregations: {
          distinct_values: {
            buckets: [
              { key: { status: 'active' } },
              { key: { status: 'pending' } },
              { key: { status: 'closed' } }
            ]
          },
          distinct_total: {
            value: 3
          }
        }
      }

      const results = new ListParamsSearchResults(esResults, listParams)
      const output = results.parseHitsWithMetadata(TestSchema)

      expect(output.distinctData).toEqual([
        { status: 'active' },
        { status: 'pending' }
      ])
      expect(output.metadata.pagination?.type).toBe('cursor')
      if (output.metadata.pagination?.type === 'cursor') {
        expect(output.metadata.pagination.hasMore).toBe(true)
        expect(output.metadata.pagination.cursor).toBeDefined()
      }
    })

    it('should enter distinct mode on subsequent cursor pages when distinctFields are encoded in the cursor', () => {
      // Simulate page 1: listParams carries distinctFields, returning a cursor
      const page1ListParams: CursorPaginationListParams = {
        type: 'cursor',
        filter: [{ field: 'status', operator: 'eq', value: 'active' }],
        filterOr: [],
        distinctFields: ['status'],
        size: 2
      }

      const page1EsResults: EsSearchResults = {
        hits: { total: { value: 0, relation: 'eq' }, hits: [] },
        aggregations: {
          distinct_values: {
            buckets: [
              { key: { status: 'active' } },
              { key: { status: 'pending' } },
              { key: { status: 'closed' } } // extra bucket signals hasMore
            ]
          },
          distinct_total: { value: 5 }
        }
      }

      const page1Results = new ListParamsSearchResults(
        page1EsResults,
        page1ListParams
      )
      const page1Output = page1Results.parseHitsWithMetadata(TestSchema)

      // Extract the cursor that encodes distinctFields + after_key
      expect(page1Output.metadata.pagination?.type).toBe('cursor')
      if (
        page1Output.metadata.pagination?.type !== 'cursor' ||
        !page1Output.metadata.pagination.cursor
      ) {
        throw new Error('Expected cursor pagination with cursor')
      }
      const page1Cursor = page1Output.metadata.pagination.cursor
      expect(page1Cursor).toBeDefined()

      // Simulate page 2: cursor is provided, distinctFields must NOT be present in params
      const page2ListParams: CursorPaginationListParams = {
        type: 'cursor',
        size: 2,
        cursor: page1Cursor,
        filter: [],
        filterOr: []
      }

      const page2EsResults: EsSearchResults = {
        hits: { total: { value: 0, relation: 'eq' }, hits: [] },
        aggregations: {
          distinct_values: {
            buckets: [
              { key: { status: 'closed' } },
              { key: { status: 'draft' } }
            ]
          },
          distinct_total: { value: 5 }
        }
      }

      const page2Results = new ListParamsSearchResults(
        page2EsResults,
        page2ListParams
      )
      const page2Output = page2Results.parseHitsWithMetadata(TestSchema)

      // Should enter parseDistinctWithMetadata even though distinctFields is absent from params
      expect(page2Output.data).toEqual([])
      expect(page2Output.distinctData).toEqual([
        { status: 'closed' },
        { status: 'draft' }
      ])
      expect(page2Output.metadata.pagination?.type).toBe('cursor')
    })
  })

  describe('cursor pagination', () => {
    it('should return complete metadata with cursor, sort, and filters', () => {
      const listParams: CursorPaginationListParams = {
        type: 'cursor',
        filter: [{ field: 'user.active', operator: 'eq', value: 'false' }],
        filterOr: [],
        sort: [['user.email.keyword', 'asc']],
        size: 2
      }

      // ES returned 3 results (size + 1) to detect hasMore
      const esResults: EsSearchResults = {
        hits: {
          total: { value: 10, relation: 'eq' },
          hits: [
            {
              _id: '1',
              _source: { name: 'Test 1', status: 'active' },
              _index: 'test',
              _score: 1,
              sort: [1234567890, 'id1']
            },
            {
              _id: '2',
              _source: { name: 'Test 2', status: 'active' },
              _index: 'test',
              _score: 1,
              sort: [1234567880, 'id2']
            },
            {
              _id: '3',
              _source: { name: 'Test 3', status: 'active' },
              _index: 'test',
              _score: 1,
              sort: [1234567870, 'id3']
            }
          ]
        }
      }

      const results = new ListParamsSearchResults(esResults, listParams)
      const output = results.parseHitsWithMetadata(TestSchema)

      // Should only return 2 results (trimmed the 3rd)
      expect(output.data).toHaveLength(2)
      expect(output.data[0]._id).toBe('1')
      expect(output.data[1]._id).toBe('2')

      expect(output.metadata.pagination?.type).toBe('cursor')
      expect(output.metadata.pagination?.size).toBe(2)
      expect(output.metadata.pagination?.hasMore).toBe(true)
      expect(output.metadata.pagination).toHaveProperty('cursor')

      expect(output.metadata.sort).toEqual([['user.email.keyword', 'asc']])
      expect(output.metadata.filter).toEqual([
        { field: 'user.active', operator: 'eq', value: 'false' }
      ])
      expect(output.metadata.filterOr).toEqual([])
    })

    it('should not include cursor when no more results', () => {
      const listParams: CursorPaginationListParams = {
        type: 'cursor',
        filter: [],
        filterOr: [{ field: 'premium', operator: 'eq', value: 'true' }],
        sort: [['createdAt', 'desc']],
        size: 10
      }

      // Only 5 results returned (less than size + 1)
      const esResults: EsSearchResults = {
        hits: {
          total: { value: 5, relation: 'eq' },
          hits: Array.from({ length: 5 }, (_, i) => ({
            _id: `${i + 1}`,
            _source: { name: `Test ${i + 1}`, status: 'active' },
            _index: 'test',
            _score: 1,
            sort: [1234567890 - i, `id${i + 1}`]
          }))
        }
      }

      const results = new ListParamsSearchResults(esResults, listParams)
      const output = results.parseHitsWithMetadata(TestSchema)

      expect(output.data).toHaveLength(5)
      expect(output.metadata).toEqual({
        pagination: {
          type: 'cursor',
          size: 5,
          hasMore: false
        },
        sort: [['createdAt', 'desc']],
        filter: [],
        filterOr: [{ field: 'premium', operator: 'eq', value: 'true' }]
      })
      expect(output.metadata.pagination).not.toHaveProperty('cursor')
    })

    it('should handle cursor pagination with multiple sort fields', () => {
      const listParams: CursorPaginationListParams = {
        type: 'cursor',
        filter: [{ field: 'status', operator: 'eq', value: 'active' }],
        filterOr: [],
        sort: [
          ['priority', 'desc'],
          ['createdAt', 'desc'],
          ['_id', 'asc']
        ],
        size: 5
      }

      const esResults: EsSearchResults = {
        hits: {
          total: { value: 20, relation: 'gte' },
          hits: Array.from({ length: 6 }, (_, i) => ({
            _id: `${i + 1}`,
            _source: { name: `Test ${i + 1}`, status: 'active' },
            _index: 'test',
            _score: null,
            sort: [10 - i, 1234567890 - i * 1000, `id${i + 1}`]
          }))
        }
      }

      const results = new ListParamsSearchResults(esResults, listParams)
      const output = results.parseHitsWithMetadata(TestSchema)

      expect(output.data).toHaveLength(5)
      expect(output.metadata.pagination).toMatchObject({
        type: 'cursor',
        size: 5,
        hasMore: true
      })
      expect(output.metadata.pagination).toHaveProperty('cursor')
      expect(output.metadata.sort).toEqual([
        ['priority', 'desc'],
        ['createdAt', 'desc'],
        ['_id', 'asc']
      ])
    })

    it('should use default size when not provided', () => {
      const listParams: CursorPaginationListParams = {
        type: 'cursor',
        filter: [],
        filterOr: [],
        sort: [['_id', 'asc']]
      }

      const esResults: EsSearchResults = {
        hits: {
          total: { value: 50, relation: 'eq' },
          hits: Array.from({ length: 11 }, (_, i) => ({
            _id: `${i + 1}`,
            _source: { name: `Test ${i + 1}`, status: 'active' },
            _index: 'test',
            _score: null,
            sort: [`id${i + 1}`]
          }))
        }
      }

      const results = new ListParamsSearchResults(esResults, listParams)
      const output = results.parseHitsWithMetadata(TestSchema)

      // Should trim to default size (10)
      expect(output.data).toHaveLength(10)
      expect(output.metadata.pagination).toMatchObject({
        type: 'cursor',
        size: 10, // default
        hasMore: true
      })
    })

    it('should encode filters in cursor for consistency across pages', () => {
      const listParams: CursorPaginationListParams = {
        type: 'cursor',
        filter: [
          { field: 'status', operator: 'eq', value: 'active' },
          { field: 'role', operator: 'neq', value: 'admin' }
        ],
        filterOr: [{ field: 'verified', operator: 'neq', value: 'true' }],
        sort: [['createdAt', 'desc']],
        size: 2
      }

      const esResults: EsSearchResults = {
        hits: {
          total: { value: 10, relation: 'eq' },
          hits: [
            {
              _id: '1',
              _source: { name: 'Test 1', status: 'active' },
              _index: 'test',
              _score: null,
              sort: [1234567890, 'id1']
            },
            {
              _id: '2',
              _source: { name: 'Test 2', status: 'active' },
              _index: 'test',
              _score: null,
              sort: [1234567880, 'id2']
            },
            {
              _id: '3',
              _source: { name: 'Test 3', status: 'active' },
              _index: 'test',
              _score: null,
              sort: [1234567870, 'id3']
            }
          ]
        }
      }

      const results = new ListParamsSearchResults(esResults, listParams)
      const output = results.parseHitsWithMetadata(TestSchema)

      expect(output.metadata.pagination?.hasMore).toBe(true)
      expect(output.metadata.pagination).toHaveProperty('cursor')

      // Decode cursor and verify it contains filters
      if (
        output.metadata.pagination?.type !== 'cursor' ||
        !output.metadata.pagination.cursor
      ) {
        throw new Error('Expected cursor pagination with cursor')
      }
      const cursor = output.metadata.pagination.cursor
      const decoded = JSON.parse(
        Buffer.from(cursor, 'base64').toString('utf-8')
      )

      expect(decoded).toEqual({
        sort: [{ createdAt: 'desc' }],
        search_after: [1234567880, 'id2'],
        filter: [
          { field: 'status', operator: 'eq', value: 'active' },
          { field: 'role', operator: 'neq', value: 'admin' }
        ],
        filterOr: [{ field: 'verified', operator: 'neq', value: 'true' }]
      })
    })

    it('should round-trip a script sort through the cursor when caseInsensitiveSort is active', () => {
      // Simulate page 2+: cursorSort extracted from the previous cursor already
      // contains the _script sort that was generated by extractSort for a
      // caseInsensitiveSort field on page 1.
      const scriptSort = {
        _script: {
          type: 'string' as const,
          script: {
            lang: 'painless' as const,
            source: `doc['description'].size() > 0 ? doc['description'].value.toLowerCase() : ''`
          },
          order: 'asc' as const
        }
      }

      // Build a cursor that already encodes the script sort (as would happen
      // after the first page).
      const encodedCursor = ListParamsToEsQuery.encodeCursor(
        [scriptSort],
        [1234567890, 'id10']
      )

      const listParams: CursorPaginationListParams = {
        type: 'cursor',
        filter: [],
        filterOr: [],
        sort: [['description', 'asc']],
        size: 2,
        cursor: encodedCursor
      }

      const esResults: EsSearchResults = {
        hits: {
          total: { value: 20, relation: 'eq' },
          hits: [
            {
              _id: '11',
              _source: { name: 'Ablation Therapy', status: 'active' },
              _index: 'test',
              _score: null,
              sort: [1234567880, 'id11']
            },
            {
              _id: '12',
              _source: { name: 'Cardiac Monitoring', status: 'active' },
              _index: 'test',
              _score: null,
              sort: [1234567870, 'id12']
            },
            {
              _id: '13',
              _source: { name: 'Diagnostic Imaging', status: 'active' },
              _index: 'test',
              _score: null,
              sort: [1234567860, 'id13']
            }
          ]
        }
      }

      const results = new ListParamsSearchResults(esResults, listParams)
      const output = results.parseHitsWithMetadata(TestSchema)

      // Still 2 items (3rd was the hasMore probe)
      expect(output.data).toHaveLength(2)
      expect(output.metadata.pagination?.hasMore).toBe(true)
      expect(output.metadata.pagination).toHaveProperty('cursor')

      // Decode the next-page cursor and verify the script sort is preserved
      if (
        output.metadata.pagination?.type !== 'cursor' ||
        !output.metadata.pagination.cursor
      ) {
        throw new Error('Expected cursor pagination with cursor')
      }
      const nextCursor = output.metadata.pagination.cursor
      const decoded = JSON.parse(
        Buffer.from(nextCursor, 'base64').toString('utf-8')
      )

      expect(decoded.sort).toEqual([scriptSort])
      expect(decoded.search_after).toEqual([1234567870, 'id12'])
    })
  })

  describe('utility methods', () => {
    it('should check if results are empty', () => {
      const listParams: OffsetPaginationListParams = {
        type: 'offset',
        filter: [],
        filterOr: []
      }

      const emptyResults: EsSearchResults = {
        hits: {
          total: { value: 0, relation: 'eq' },
          hits: []
        }
      }

      const results = new ListParamsSearchResults(emptyResults, listParams)
      expect(results.isEmpty()).toBe(true)
    })

    it('should get total count', () => {
      const listParams: OffsetPaginationListParams = {
        type: 'offset',
        filter: [],
        filterOr: []
      }

      const esResults: EsSearchResults = {
        hits: {
          total: { value: 42, relation: 'eq' },
          hits: []
        }
      }

      const results = new ListParamsSearchResults(esResults, listParams)
      expect(results.getTotal()).toBe(42)
    })

    it('should throw error when requesting total pages for cursor pagination', () => {
      const listParams: CursorPaginationListParams = {
        type: 'cursor',
        filter: [],
        filterOr: [],
        size: 10
      }

      const esResults: EsSearchResults = {
        hits: {
          total: { value: 0, relation: 'eq' },
          hits: []
        }
      }

      const results = new ListParamsSearchResults(esResults, listParams)
      expect(() => results.getTotalPages()).toThrow(
        'Total pages is only available for offset pagination'
      )
    })

    it('should extract filters from cursor when only cursor is passed', () => {
      // First, create a cursor with filters
      const cursor = ListParamsToEsQuery.encodeCursor(
        [{ 'user.email.keyword': 'asc' }],
        ['danny.diaz.1@ailevate.com'],
        [{ field: 'user.active', operator: 'eq', value: 'false' }],
        []
      )

      // Now create listParams with only the cursor (empty filter/filterOr)
      const listParams: CursorPaginationListParams = {
        type: 'cursor',
        cursor,
        filter: [],
        filterOr: [],
        size: 50
      }

      const esResults: EsSearchResults = {
        hits: {
          total: { value: 5, relation: 'eq' },
          hits: [
            {
              _id: '1',
              _source: { name: 'Danny Diaz 2', status: 'active' },
              _index: 'test',
              _score: null,
              sort: ['danny.diaz.2@ailevate.com']
            },
            {
              _id: '2',
              _source: { name: 'Danny Diaz 3', status: 'active' },
              _index: 'test',
              _score: null,
              sort: ['danny.diaz.3@ailevate.com']
            }
          ]
        }
      }

      const results = new ListParamsSearchResults(esResults, listParams)
      const output = results.parseHitsWithMetadata(TestSchema)

      // Metadata should contain filters extracted from cursor
      expect(output.metadata).toEqual({
        pagination: {
          type: 'cursor',
          size: 2,
          hasMore: false
        },
        sort: [['user.email.keyword', 'asc']],
        filter: [{ field: 'user.active', operator: 'eq', value: 'false' }],
        filterOr: []
      })
    })

    it('should generate next cursor when hasMore is true with cursor pagination', () => {
      // Create a cursor for page 2
      const cursor = ListParamsToEsQuery.encodeCursor(
        [{ 'user.email.keyword': 'asc' }],
        ['danny.diaz.1@ailevate.com'],
        [{ field: 'user.active', operator: 'eq', value: 'false' }],
        []
      )

      const listParams: CursorPaginationListParams = {
        type: 'cursor',
        cursor,
        filter: [],
        filterOr: [],
        size: 3
      }

      // Return 4 results (size + 1) to indicate hasMore
      const esResults: EsSearchResults = {
        hits: {
          total: { value: 10, relation: 'gte' },
          hits: [
            {
              _id: '1',
              _source: { name: 'Danny Diaz 2', status: 'active' },
              _index: 'test',
              _score: null,
              sort: ['danny.diaz.2@ailevate.com']
            },
            {
              _id: '2',
              _source: { name: 'Danny Diaz 3', status: 'active' },
              _index: 'test',
              _score: null,
              sort: ['danny.diaz.3@ailevate.com']
            },
            {
              _id: '3',
              _source: { name: 'Danny Diaz 4', status: 'active' },
              _index: 'test',
              _score: null,
              sort: ['danny.diaz.4@ailevate.com']
            },
            {
              _id: '4',
              _source: { name: 'Danny Diaz 5', status: 'active' },
              _index: 'test',
              _score: null,
              sort: ['danny.diaz.5@ailevate.com']
            }
          ]
        }
      }

      const results = new ListParamsSearchResults(esResults, listParams)
      const output = results.parseHitsWithMetadata(TestSchema)

      expect(output.data).toHaveLength(3) // Trimmed from 4
      expect(output.metadata.pagination?.hasMore).toBe(true)
      expect(output.metadata.pagination).toHaveProperty('cursor')

      // Verify the generated cursor contains the correct information
      if (
        output.metadata.pagination?.type !== 'cursor' ||
        !output.metadata.pagination.cursor
      ) {
        throw new Error('Expected cursor pagination with cursor')
      }
      const nextCursor = output.metadata.pagination.cursor
      const decoded = JSON.parse(
        Buffer.from(nextCursor, 'base64').toString('utf-8')
      )

      expect(decoded).toEqual({
        sort: [{ 'user.email.keyword': 'asc' }],
        search_after: ['danny.diaz.4@ailevate.com'], // Last visible item (3rd)
        filter: [{ field: 'user.active', operator: 'eq', value: 'false' }],
        filterOr: []
      })
    })

    it('should throw error when cursor is malformed', () => {
      const listParams: CursorPaginationListParams = {
        type: 'cursor',
        cursor: 'invalid-cursor-format', // Malformed
        filter: [],
        filterOr: [],
        size: 10
      }

      const esResults: EsSearchResults = {
        hits: {
          total: { value: 5, relation: 'eq' },
          hits: [
            {
              _id: '1',
              _source: { name: 'Test', status: 'active' },
              _index: 'test',
              _score: null
            }
          ]
        }
      }

      const results = new ListParamsSearchResults(esResults, listParams)

      expect(() => results.parseHitsWithMetadata(TestSchema)).toThrow(
        'Invalid or malformed cursor provided'
      )
    })
  })

  describe('debug mode', () => {
    it('should include ES query in metadata when debug=true for offset pagination', () => {
      const listParams: OffsetPaginationListParams = {
        type: 'offset',
        filter: [{ field: 'user.active', operator: 'eq', value: 'true' }],
        filterOr: [],
        sort: [['user.email.keyword', 'asc']],
        page: 1,
        size: 10,
        debug: true
      }

      const esResults: EsSearchResults = {
        hits: {
          total: { value: 2, relation: 'eq' },
          hits: [
            {
              _id: '1',
              _source: { name: 'Test 1', status: 'active' },
              _index: 'test',
              _score: 1
            },
            {
              _id: '2',
              _source: { name: 'Test 2', status: 'active' },
              _index: 'test',
              _score: 1
            }
          ]
        }
      }

      const results = new ListParamsSearchResults(esResults, listParams)
      const output = results.parseHitsWithMetadata(TestSchema)

      expect(output.metadata.debug?.esQuery).toBeDefined()
      expect(output.metadata.debug?.esQuery).toHaveProperty('query')
      expect(output.metadata.debug?.esQuery).toHaveProperty('from')
      expect(output.metadata.debug?.esQuery).toHaveProperty('size')
      expect(output.metadata.debug?.esQuery.query).toHaveProperty('term')
    })

    it('should not include ES query in metadata when debug is false', () => {
      const listParams: OffsetPaginationListParams = {
        type: 'offset',
        filter: [],
        filterOr: [],
        page: 1,
        size: 10,
        debug: false
      }

      const esResults: EsSearchResults = {
        hits: {
          total: { value: 1, relation: 'eq' },
          hits: [
            {
              _id: '1',
              _source: { name: 'Test', status: 'active' },
              _index: 'test',
              _score: 1
            }
          ]
        }
      }

      const results = new ListParamsSearchResults(esResults, listParams)
      const output = results.parseHitsWithMetadata(TestSchema)

      expect(output.metadata.debug?.esQuery).toBeUndefined()
    })

    it('should not include ES query in metadata when debug is undefined', () => {
      const listParams: OffsetPaginationListParams = {
        type: 'offset',
        filter: [],
        filterOr: [],
        page: 1,
        size: 10
      }

      const esResults: EsSearchResults = {
        hits: {
          total: { value: 1, relation: 'eq' },
          hits: [
            {
              _id: '1',
              _source: { name: 'Test', status: 'active' },
              _index: 'test',
              _score: 1
            }
          ]
        }
      }

      const results = new ListParamsSearchResults(esResults, listParams)
      const output = results.parseHitsWithMetadata(TestSchema)

      expect(output.metadata.debug?.esQuery).toBeUndefined()
    })

    it('should include ES query for cursor pagination when debug=true', () => {
      const listParams: CursorPaginationListParams = {
        type: 'cursor',
        filter: [{ field: 'user.status', operator: 'eq', value: 'active' }],
        filterOr: [],
        sort: [['user.name.keyword', 'desc']],
        size: 5,
        debug: true
      }

      const esResults: EsSearchResults = {
        hits: {
          total: { value: 3, relation: 'eq' },
          hits: [
            {
              _id: '1',
              _source: { name: 'Test', status: 'active' },
              _index: 'test',
              _score: null,
              sort: ['Test']
            }
          ]
        }
      }

      const results = new ListParamsSearchResults(esResults, listParams)
      const output = results.parseHitsWithMetadata(TestSchema)

      expect(output.metadata.debug?.esQuery).toBeDefined()
      expect(output.metadata.debug?.esQuery).toHaveProperty('query')
      expect(output.metadata.debug?.esQuery).toHaveProperty('size')
    })
  })
})
