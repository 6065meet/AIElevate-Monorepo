import { describe, expect, it } from 'vitest'
import {
  extractDistinctableFields,
  extractFilterableFields,
  extractSearchableFilterFields,
  extractSortableFields,
  extractTypedSearchFields,
  MAX_FILTERS_PER_GROUP,
  parseQueryStringFilters
} from '../filter'

describe('extractFilterableFields', () => {
  it('should return filterable field names', () => {
    const metadata = {
      name: {
        type: 'keyword',
        filterable: true,
        sortable: false,
        columnId: 'name'
      },
      age: { type: 'float', filterable: false, sortable: true, columnId: 'age' }
    } as const

    expect(extractFilterableFields(metadata)).toEqual(['name'])
  })

  it('should return an empty array when no filterable fields exist', () => {
    const metadata = {
      age: { type: 'float', filterable: false, sortable: true, columnId: 'age' }
    } as const

    expect(extractFilterableFields(metadata)).toEqual([])
  })
})

describe('parseQueryStringFilters array limit', () => {
  it('keeps all filter entries as an array past qs default arrayLimit of 20', () => {
    // 22 indexed entries — one past qs's default arrayLimit of 20 (max index
    // 20). With the default limit, qs collapses `filter` into an index-keyed
    // object and the entries are lost; the raised limit must keep them an array.
    const FILTER_COUNT = 22
    const queryString = Array.from(
      { length: FILTER_COUNT },
      (_, i) => `filter[${i}]=name:eq:v${i}`
    ).join('&')

    const query = parseQueryStringFilters(queryString)

    // All-AND filters produce a single bool/must with one clause per filter.
    expect(query).toHaveProperty('bool.must')
    const must = (query as { bool: { must: unknown[] } }).bool.must
    expect(Array.isArray(must)).toBe(true)
    expect(must).toHaveLength(FILTER_COUNT)
  })

  it('accepts exactly MAX_FILTERS_PER_GROUP filters', () => {
    const queryString = Array.from(
      { length: MAX_FILTERS_PER_GROUP },
      (_, i) => `filter[${i}]=name:eq:v${i}`
    ).join('&')

    const query = parseQueryStringFilters(queryString)

    const must = (query as { bool: { must: unknown[] } }).bool.must
    expect(must).toHaveLength(MAX_FILTERS_PER_GROUP)
  })

  it('rejects more than MAX_FILTERS_PER_GROUP filters with an explicit message', () => {
    // One past the guardrail must fail loudly with a "too many filters"
    // message, not degrade into an opaque parse error downstream.
    const queryString = Array.from(
      { length: MAX_FILTERS_PER_GROUP + 1 },
      (_, i) => `filter[${i}]=name:eq:v${i}`
    ).join('&')

    expect(() => parseQueryStringFilters(queryString)).toThrow(
      /maximum of 50 filters/i
    )
  })
})

describe('extractTypedSearchFields', () => {
  it('extracts filterable numeric and date fields by default', () => {
    const metadata = {
      amount: { type: 'float', filterable: true, columnId: 'amount' },
      created: { type: 'date', filterable: true, columnId: 'created' },
      name: { type: 'keyword', filterable: true, columnId: 'name' }
    } as const

    expect(extractTypedSearchFields(metadata)).toEqual({
      numericFields: ['amount'],
      dateFields: ['created']
    })
  })

  it('treats absent filterable as eligible (follows filterable default)', () => {
    const metadata = {
      amount: { type: 'float', columnId: 'amount' }
    } as const

    expect(extractTypedSearchFields(metadata)).toEqual({
      numericFields: ['amount'],
      dateFields: []
    })
  })

  it('excludes non-filterable fields not opted in via searchable', () => {
    const metadata = {
      billed: { type: 'float', filterable: false, columnId: 'billed' }
    } as const

    expect(extractTypedSearchFields(metadata)).toEqual({
      numericFields: [],
      dateFields: []
    })
  })

  it('includes searchable display-only fields even when not filterable', () => {
    const metadata = {
      potential: { type: 'float', filterable: true, columnId: 'potential' },
      billed: {
        type: 'float',
        filterable: false,
        searchable: true,
        columnId: 'billed'
      }
    } as const

    expect(extractTypedSearchFields(metadata)).toEqual({
      numericFields: ['potential', 'billed'],
      dateFields: []
    })
  })

  it('lets searchable: false opt a filterable field out of typed search', () => {
    const metadata = {
      amount: {
        type: 'float',
        filterable: true,
        searchable: false,
        columnId: 'amount'
      }
    } as const

    expect(extractTypedSearchFields(metadata)).toEqual({
      numericFields: [],
      dateFields: []
    })
  })
})

describe('extractSearchableFilterFields', () => {
  it('returns filterable fields plus searchable-only fields', () => {
    const metadata = {
      potential: { type: 'float', filterable: true, columnId: 'potential' },
      billed: {
        type: 'float',
        filterable: false,
        searchable: true,
        columnId: 'billed'
      },
      hidden: { type: 'float', filterable: false, columnId: 'hidden' }
    } as const

    expect(extractSearchableFilterFields(metadata)).toEqual([
      'potential',
      'billed'
    ])
  })

  it('matches extractFilterableFields when nothing opts into searchable', () => {
    const metadata = {
      name: { type: 'keyword', filterable: true, columnId: 'name' },
      age: { type: 'float', filterable: false, columnId: 'age' }
    } as const

    expect(extractSearchableFilterFields(metadata)).toEqual(
      extractFilterableFields(metadata)
    )
  })
})

describe('extractSortableFields', () => {
  it('should return sortable field names', () => {
    const metadata = {
      name: {
        type: 'keyword',
        filterable: true,
        sortable: false,
        columnId: 'name'
      },
      age: { type: 'float', filterable: false, sortable: true, columnId: 'age' }
    } as const

    expect(extractSortableFields(metadata)).toEqual(['age'])
  })

  it('should return an empty array when no sortable fields exist', () => {
    const metadata = {
      name: {
        type: 'keyword',
        filterable: true,
        sortable: false,
        columnId: 'name'
      }
    } as const

    expect(extractSortableFields(metadata)).toEqual([])
  })
})

describe('extractDistinctableFields', () => {
  it('should prefer explicitly configured distinctable fields', () => {
    const metadata = {
      explicit_field: {
        type: 'keyword',
        filterable: true,
        distinctable: true,
        columnId: 'explicitField'
      },
      inferred_candidate: {
        type: 'keyword',
        filterable: true,
        columnId: 'inferredCandidate'
      }
    } as const

    expect(extractDistinctableFields(metadata)).toEqual(['explicit_field'])
  })

  it('should infer distinctable fields from filterable keyword fields when explicit flags are absent', () => {
    const metadata = {
      keyword_filterable: {
        type: 'keyword',
        filterable: true,
        columnId: 'keywordFilterable'
      },
      keyword_not_filterable: {
        type: 'keyword',
        filterable: false,
        columnId: 'keywordNotFilterable'
      },
      float_filterable: {
        type: 'float',
        filterable: true,
        columnId: 'floatFilterable'
      }
    } as const

    expect(extractDistinctableFields(metadata)).toEqual(['keyword_filterable'])
  })

  it('should return an empty array when no distinctable fields exist', () => {
    const metadata = {
      float_field: {
        type: 'float',
        filterable: true,
        columnId: 'floatField'
      },
      keyword_not_filterable: {
        type: 'keyword',
        filterable: false,
        columnId: 'keywordNotFilterable'
      }
    } as const

    expect(extractDistinctableFields(metadata)).toEqual([])
  })
})
