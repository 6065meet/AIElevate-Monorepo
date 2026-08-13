import {
  buildFieldWildcardQueries,
  buildMultiWordWildcardPattern,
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

  describe('buildMultiWordWildcardPattern', () => {
    it('converts multi-word search to wildcard pattern', () => {
      const result = buildMultiWordWildcardPattern('AARP MCR Advantage')

      expect(result).toBe('*AARP*MCR*Advantage*')
    })

    it('handles two words', () => {
      const result = buildMultiWordWildcardPattern('Blue Cross')

      expect(result).toBe('*Blue*Cross*')
    })

    it('handles single word', () => {
      const result = buildMultiWordWildcardPattern('Medicare')

      expect(result).toBe('*Medicare*')
    })

    it('handles extra whitespace', () => {
      const result = buildMultiWordWildcardPattern('  AARP   MCR   Advantage  ')

      expect(result).toBe('*AARP*MCR*Advantage*')
    })

    it('handles empty string', () => {
      const result = buildMultiWordWildcardPattern('')

      expect(result).toBe('*')
    })

    it('handles whitespace-only string', () => {
      const result = buildMultiWordWildcardPattern('   ')

      expect(result).toBe('*')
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

    it('builds multi-word wildcard queries for multi-word search', () => {
      const result = buildFieldWildcardQueries('AARP MCR', testFields)

      expect(result).toEqual([
        {
          wildcard: {
            field1: {
              value: '*AARP*MCR*',
              case_insensitive: true
            }
          }
        },
        {
          wildcard: {
            field2: {
              value: '*AARP*MCR*',
              case_insensitive: true
            }
          }
        },
        {
          wildcard: {
            field3: {
              value: '*AARP*MCR*',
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
