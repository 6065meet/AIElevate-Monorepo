import { countAndSortDenialCodes, sortDenialCodeMap } from '../denialCodes'

describe('denialCodes utilities', () => {
  describe('countAndSortDenialCodes', () => {
    it('should count and sort codes with duplicates descending, then alphabetically', () => {
      const codes = ['CO-45', 'CO-97', 'CO-45', 'CO-96', 'CO-45', 'CO-97']
      const result = countAndSortDenialCodes(codes)

      expect(result).toEqual([
        { code: 'CO-45', count: 3 },
        { code: 'CO-97', count: 2 },
        { code: 'CO-96', count: 1 }
      ])
    })

    it('should sort alphabetically when all codes have the same count', () => {
      const codes = ['CO-97', 'CO-45', 'CO-96']
      const result = countAndSortDenialCodes(codes)

      expect(result).toEqual([
        { code: 'CO-45', count: 1 },
        { code: 'CO-96', count: 1 },
        { code: 'CO-97', count: 1 }
      ])
    })

    it('should handle codes with mixed counts and sort correctly', () => {
      const codes = ['A', 'B', 'A', 'C', 'B', 'A', 'D']
      const result = countAndSortDenialCodes(codes)

      expect(result).toEqual([
        { code: 'A', count: 3 },
        { code: 'B', count: 2 },
        { code: 'C', count: 1 },
        { code: 'D', count: 1 }
      ])
    })

    it('should sort alphabetically within same count groups', () => {
      const codes = ['Z', 'Y', 'Z', 'A', 'B', 'A']
      const result = countAndSortDenialCodes(codes)

      expect(result).toEqual([
        { code: 'A', count: 2 },
        { code: 'Z', count: 2 },
        { code: 'B', count: 1 },
        { code: 'Y', count: 1 }
      ])
    })

    it('should handle empty array', () => {
      const codes: string[] = []
      const result = countAndSortDenialCodes(codes)

      expect(result).toEqual([])
    })

    it('should handle single code', () => {
      const codes = ['CO-45']
      const result = countAndSortDenialCodes(codes)

      expect(result).toEqual([{ code: 'CO-45', count: 1 }])
    })

    it('should handle all identical codes', () => {
      const codes = ['CO-45', 'CO-45', 'CO-45']
      const result = countAndSortDenialCodes(codes)

      expect(result).toEqual([{ code: 'CO-45', count: 3 }])
    })

    it('should handle real-world denial codes', () => {
      const codes = [
        'CO-45',
        'CO-97',
        'CO-45',
        'N/A',
        'M80',
        'COB15',
        'COB15',
        'CO-45'
      ]
      const result = countAndSortDenialCodes(codes)

      expect(result).toEqual([
        { code: 'CO-45', count: 3 },
        { code: 'COB15', count: 2 },
        { code: 'CO-97', count: 1 },
        { code: 'M80', count: 1 },
        { code: 'N/A', count: 1 }
      ])
    })

    it('should handle numeric-looking codes correctly', () => {
      const codes = ['100', '20', '100', '5']
      const result = countAndSortDenialCodes(codes)

      expect(result).toEqual([
        { code: '100', count: 2 },
        { code: '20', count: 1 },
        { code: '5', count: 1 }
      ])
    })

    it('should use locale-aware sorting for alphabetical ordering', () => {
      const codes = ['Zebra', 'apple', 'Banana', 'cherry']
      const result = countAndSortDenialCodes(codes)

      // localeCompare should handle case-insensitive sorting
      expect(result.map(r => r.code)).toEqual([
        'apple',
        'Banana',
        'cherry',
        'Zebra'
      ])
    })
  })

  describe('sortDenialCodeMap', () => {
    it('should sort map by count descending, then alphabetically', () => {
      const codeMap = {
        'CO-45': 3,
        'CO-97': 2,
        'CO-96': 1
      }
      const result = sortDenialCodeMap(codeMap)

      expect(result).toEqual([
        ['CO-45', 3],
        ['CO-97', 2],
        ['CO-96', 1]
      ])
    })

    it('should sort alphabetically when all counts are equal', () => {
      const codeMap = {
        'CO-97': 1,
        'CO-45': 1,
        'CO-96': 1
      }
      const result = sortDenialCodeMap(codeMap)

      expect(result).toEqual([
        ['CO-45', 1],
        ['CO-96', 1],
        ['CO-97', 1]
      ])
    })

    it('should handle empty map', () => {
      const codeMap = {}
      const result = sortDenialCodeMap(codeMap)

      expect(result).toEqual([])
    })

    it('should handle single entry', () => {
      const codeMap = { 'CO-45': 5 }
      const result = sortDenialCodeMap(codeMap)

      expect(result).toEqual([['CO-45', 5]])
    })

    it('should sort alphabetically within same count groups', () => {
      const codeMap = {
        Z: 2,
        A: 2,
        Y: 1,
        B: 1
      }
      const result = sortDenialCodeMap(codeMap)

      expect(result).toEqual([
        ['A', 2],
        ['Z', 2],
        ['B', 1],
        ['Y', 1]
      ])
    })

    it('should handle real-world scenario from ClaimEntity mostFrequentDenialCodes', () => {
      const codeMap = {
        'CO-45': 3,
        'CO-97': 2,
        'CO-96': 1,
        'CO-98': 1,
        'N/A': 2
      }
      const result = sortDenialCodeMap(codeMap)

      expect(result).toEqual([
        ['CO-45', 3],
        ['CO-97', 2],
        ['N/A', 2],
        ['CO-96', 1],
        ['CO-98', 1]
      ])
    })

    it('should handle mixed case codes', () => {
      const codeMap = {
        COB15: 2,
        M80: 1,
        'CO-45': 2,
        N1: 1
      }
      const result = sortDenialCodeMap(codeMap)

      expect(result).toEqual([
        ['CO-45', 2],
        ['COB15', 2],
        ['M80', 1],
        ['N1', 1]
      ])
    })

    it('should handle zero counts', () => {
      const codeMap = {
        'CO-45': 3,
        'CO-96': 0,
        'CO-97': 1
      }
      const result = sortDenialCodeMap(codeMap)

      expect(result).toEqual([
        ['CO-45', 3],
        ['CO-97', 1],
        ['CO-96', 0]
      ])
    })

    it('should maintain consistency with countAndSortDenialCodes result', () => {
      // Same input should produce equivalent output
      const codes = ['CO-45', 'CO-97', 'CO-45', 'CO-96']
      const fromArray = countAndSortDenialCodes(codes)

      const codeMap = {
        'CO-45': 2,
        'CO-97': 1,
        'CO-96': 1
      }
      const fromMap = sortDenialCodeMap(codeMap)

      // Convert to comparable format
      const arrayResult = fromArray.map(({ code, count }) => [code, count])
      expect(arrayResult).toEqual(fromMap)
    })
  })

  describe('integration scenarios', () => {
    it('should handle claim details overview scenario with duplicate COB15', () => {
      // Scenario from staging: claim with duplicate COB15 codes
      const codeMap = {
        COB15: 2,
        M80: 1
      }
      const result = sortDenialCodeMap(codeMap)

      expect(result).toEqual([
        ['COB15', 2],
        ['M80', 1]
      ])

      // Verify COB15 should show with count (2), M80 with count 1
      expect(result[0][0]).toBe('COB15')
      expect(result[0][1]).toBe(2)
      expect(result[1][0]).toBe('M80')
      expect(result[1][1]).toBe(1)
    })

    it('should handle table cell scenario with multiple services', () => {
      // Scenario: extracting codes from multiple services' adjustments
      const codes = [
        'CO-45',
        'N/A',
        'CO-97',
        'N/A',
        'CO-45',
        'N/A',
        'CO-45',
        'CO-97',
        'CO-96'
      ]
      const result = countAndSortDenialCodes(codes)

      expect(result).toEqual([
        { code: 'CO-45', count: 3 },
        { code: 'N/A', count: 3 },
        { code: 'CO-97', count: 2 },
        { code: 'CO-96', count: 1 }
      ])

      // Verify first two should display with (3), third with (2)
      expect(result[0].count).toBe(3)
      expect(result[1].count).toBe(3)
      expect(result[2].count).toBe(2)
    })
  })
})
