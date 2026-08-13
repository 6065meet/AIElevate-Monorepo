import { describe, expect, it } from 'vitest'
import { buildConsolidatedDenialCodes } from '../consolidatedDenialCode'

describe('buildConsolidatedDenialCodes', () => {
  it('returns an empty array for empty input', () => {
    expect(buildConsolidatedDenialCodes([])).toEqual([])
  })

  it('returns a single entry for a single code', () => {
    expect(buildConsolidatedDenialCodes(['CO-4'])).toEqual([
      { code: 'CO-4', count: 1 }
    ])
  })

  it('deduplicates repeated codes and counts occurrences', () => {
    const result = buildConsolidatedDenialCodes(['CO-4', 'CO-4', 'PR-96'])
    expect(result).toContainEqual({ code: 'CO-4', count: 2 })
    expect(result).toContainEqual({ code: 'PR-96', count: 1 })
    expect(result).toHaveLength(2)
  })

  it('sorts entries lexicographically by code', () => {
    const result = buildConsolidatedDenialCodes(['PR-96', 'CO-4', 'CO-11'])
    expect(result.map(e => e.code)).toEqual(['CO-11', 'CO-4', 'PR-96'])
  })

  it('preserves sort order when all codes appear exactly once', () => {
    const result = buildConsolidatedDenialCodes(['Z1', 'A1', 'M3'])
    expect(result.map(e => e.code)).toEqual(['A1', 'M3', 'Z1'])
  })

  it('correctly counts three or more occurrences of the same code', () => {
    const result = buildConsolidatedDenialCodes(['CO-97', 'CO-97', 'CO-97'])
    expect(result).toEqual([{ code: 'CO-97', count: 3 }])
  })

  it('handles multiple codes each with duplicates and returns them sorted', () => {
    const input = ['PR-96', 'CO-4', 'PR-96', 'CO-4', 'CO-4', 'N130']
    const result = buildConsolidatedDenialCodes(input)
    expect(result).toEqual([
      { code: 'CO-4', count: 3 },
      { code: 'N130', count: 1 },
      { code: 'PR-96', count: 2 }
    ])
  })
})
