import { z } from 'zod'
import type { CommonDomain } from '@/library-common-resources/validators/domains/Common'
import { SearchResults } from '../SearchResults'

type EsHit = {
  _index: string
  _id: string
  _source: Record<string, unknown>
  sort?: (string | number)[]
}

describe('SearchResults', () => {
  const mockSchema = z.object({
    _id: z.string(),
    name: z.string(),
    email: z.string()
  })

  const createMockResults = (hits: EsHit[]): CommonDomain.EsSearchResults => ({
    hits: {
      total: { value: hits.length, relation: 'eq' },
      hits: hits
    }
  })

  const createMockHit = (
    id: string,
    source: Record<string, unknown>
  ): EsHit => ({
    _index: 'test-index',
    _id: id,
    _source: source
  })

  describe('isEmpty', () => {
    it('should return true for null results', () => {
      // @ts-expect-error testing null case
      const searchResults = new SearchResults(null)
      expect(searchResults.isEmpty()).toBe(true)
    })

    it('should return true for undefined results', () => {
      // @ts-expect-error testing undefined case
      const searchResults = new SearchResults(undefined)
      expect(searchResults.isEmpty()).toBe(true)
    })

    it('should return true for results without hits', () => {
      const searchResults = new SearchResults(
        {} as CommonDomain.EsSearchResults
      )
      expect(searchResults.isEmpty()).toBe(true)
    })

    it('should return true for results with empty hits array', () => {
      const searchResults = new SearchResults(createMockResults([]))
      expect(searchResults.isEmpty()).toBe(true)
    })

    it('should return true for results with non-array hits', () => {
      const invalidResults = {
        hits: { total: { value: 0, relation: 'eq' }, hits: null }
      }
      // @ts-expect-error testing invalid hits type
      const searchResults = new SearchResults(invalidResults)
      expect(searchResults.isEmpty()).toBe(true)
    })

    it('should return false for results with hits', () => {
      const mockResults = createMockResults([
        createMockHit('1', { name: 'John', email: 'john@example.com' })
      ])
      const searchResults = new SearchResults(mockResults)
      expect(searchResults.isEmpty()).toBe(false)
    })
  })

  describe('parseHits', () => {
    it('should return empty array when results are empty', () => {
      const searchResults = new SearchResults(createMockResults([]))
      const result = searchResults.parseHits(mockSchema)
      expect(result).toEqual([])
    })

    it('should parse single hit with _id merged', () => {
      const mockResults = createMockResults([
        createMockHit('123', { name: 'Alice', email: 'alice@example.com' })
      ])
      const searchResults = new SearchResults(mockResults)
      const result = searchResults.parseHits(mockSchema)

      expect(result).toHaveLength(1)
      expect(result[0]).toEqual({
        _id: '123',
        name: 'Alice',
        email: 'alice@example.com'
      })
    })

    it('should parse multiple hits', () => {
      const mockResults = createMockResults([
        createMockHit('1', { name: 'Alice', email: 'alice@example.com' }),
        createMockHit('2', { name: 'Bob', email: 'bob@example.com' }),
        createMockHit('3', { name: 'Charlie', email: 'charlie@example.com' })
      ])
      const searchResults = new SearchResults(mockResults)
      const result = searchResults.parseHits(mockSchema)

      expect(result).toHaveLength(3)
      expect(result[0]._id).toBe('1')
      expect(result[1]._id).toBe('2')
      expect(result[2]._id).toBe('3')
    })

    it('should throw error when schema validation fails', () => {
      const mockResults = createMockResults([
        createMockHit('1', { name: 'Alice' }) // missing email
      ])
      const searchResults = new SearchResults(mockResults)

      expect(() => searchResults.parseHits(mockSchema)).toThrow()
    })
  })

  describe('selectFirstParsedHit', () => {
    it('should return null when results are empty', () => {
      const searchResults = new SearchResults(createMockResults([]))
      const result = searchResults.selectFirstParsedHit(mockSchema)
      expect(result).toBeNull()
    })

    it('should return first hit when multiple hits exist', () => {
      const mockResults = createMockResults([
        createMockHit('1', { name: 'Alice', email: 'alice@example.com' }),
        createMockHit('2', { name: 'Bob', email: 'bob@example.com' })
      ])
      const searchResults = new SearchResults(mockResults)
      const result = searchResults.selectFirstParsedHit(mockSchema)

      expect(result).toEqual({
        _id: '1',
        name: 'Alice',
        email: 'alice@example.com'
      })
    })

    it('should parse first hit with _id merged', () => {
      const mockResults = createMockResults([
        createMockHit('test-id', {
          name: 'Test User',
          email: 'test@example.com'
        })
      ])
      const searchResults = new SearchResults(mockResults)
      const result = searchResults.selectFirstParsedHit(mockSchema)

      expect(result).toEqual({
        _id: 'test-id',
        name: 'Test User',
        email: 'test@example.com'
      })
    })

    it('should throw error when first hit validation fails', () => {
      const mockResults = createMockResults([
        createMockHit('1', { name: 'Alice' }) // missing email
      ])
      const searchResults = new SearchResults(mockResults)

      expect(() => searchResults.selectFirstParsedHit(mockSchema)).toThrow()
    })
  })
})
