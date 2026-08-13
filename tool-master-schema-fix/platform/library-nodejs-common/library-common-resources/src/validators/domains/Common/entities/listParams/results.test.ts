import { describe, expect, it } from 'vitest'
import { extractDistinctValues } from './results'

describe('extractDistinctValues', () => {
  it('extracts string values for a field', () => {
    const response = {
      distinctData: [{ payer_name: 'Aetna' }, { payer_name: 'Cigna' }]
    }

    expect(extractDistinctValues(response, 'payer_name')).toEqual([
      'Aetna',
      'Cigna'
    ])
  })

  it('flattens multi-valued (array) fields, e.g. denial codes', () => {
    const response = {
      distinctData: [
        { denialCodes: ['CO16'] },
        { denialCodes: ['CO45', 'M51'] },
        { denialCodes: 'PR1' }
      ]
    }

    expect(extractDistinctValues(response, 'denialCodes')).toEqual([
      'CO16',
      'CO45',
      'M51',
      'PR1'
    ])
  })

  it('filters out blank and non-string values', () => {
    const response = {
      distinctData: [
        { field: '' },
        { field: '  ' },
        { field: 7 },
        { field: null },
        { other: 'ignored' },
        { field: ['', 3, 'kept'] }
      ]
    }

    expect(extractDistinctValues(response, 'field')).toEqual(['kept'])
  })

  it('returns an empty list when distinctData is absent', () => {
    expect(extractDistinctValues({}, 'field')).toEqual([])
  })
})
