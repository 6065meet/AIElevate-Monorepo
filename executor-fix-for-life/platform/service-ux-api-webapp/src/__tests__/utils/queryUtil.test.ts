import {
  buildFieldWildcardQueries,
  buildWildcardQuery
} from '../../utils/queryUtil'

describe('queryUtil', () => {
  describe('buildWildcardQuery', () => {
    it('builds wildcard query with case insensitive matching', () => {
      const result = buildWildcardQuery('patient.name', 'john*')

      expect(result).toEqual({
        wildcard: {
          'patient.name': {
            value: 'john*',
            case_insensitive: true
          }
        }
      })
    })

    it('handles special characters in field names', () => {
      const result = buildWildcardQuery('patient.first-name', 'test*')

      expect(result).toEqual({
        wildcard: {
          'patient.first-name': {
            value: 'test*',
            case_insensitive: true
          }
        }
      })
    })

    it('handles empty pattern', () => {
      const result = buildWildcardQuery('field', '')

      expect(result).toEqual({
        wildcard: {
          field: {
            value: '',
            case_insensitive: true
          }
        }
      })
    })
  })

  describe('buildFieldWildcardQueries', () => {
    const testFields = ['field1', 'field2', 'field3']

    it('builds prefix queries for single word', () => {
      const result = buildFieldWildcardQueries('test', testFields)

      expect(result).toEqual([
        {
          wildcard: {
            field1: {
              value: 'test*',
              case_insensitive: true
            }
          }
        },
        {
          wildcard: {
            field2: {
              value: 'test*',
              case_insensitive: true
            }
          }
        },
        {
          wildcard: {
            field3: {
              value: 'test*',
              case_insensitive: true
            }
          }
        }
      ])
    })

    it('builds prefix queries for multi-word search (matches from start)', () => {
      const result = buildFieldWildcardQueries('AARP MCR', testFields)

      // Simple prefix matching: "AARP MCR" -> "AARP MCR*"
      // Matches "AARP MCR Advantage" but NOT "Blue AARP MCR" or "MCR AARP"
      expect(result).toEqual([
        {
          wildcard: {
            field1: {
              value: 'AARP MCR*',
              case_insensitive: true
            }
          }
        },
        {
          wildcard: {
            field2: {
              value: 'AARP MCR*',
              case_insensitive: true
            }
          }
        },
        {
          wildcard: {
            field3: {
              value: 'AARP MCR*',
              case_insensitive: true
            }
          }
        }
      ])
    })

    it('handles empty fields array', () => {
      const result = buildFieldWildcardQueries('test', [])

      expect(result).toEqual([])
    })

    it('handles single field', () => {
      const result = buildFieldWildcardQueries('test', ['singleField'])

      expect(result).toEqual([
        {
          wildcard: {
            singleField: {
              value: 'test*',
              case_insensitive: true
            }
          }
        }
      ])
    })
  })
})
