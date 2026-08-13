import { describe, expect, it } from 'vitest'
import {
  extractDistinctableFields,
  extractFilterableFields,
  extractSortableFields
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
