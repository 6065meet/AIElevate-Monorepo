import { describe, expect, it } from 'vitest'
import { z } from 'zod'
import type { CommonDomain } from '../../../../validators/domains/Common'
import { SearchResults } from '..'

describe('SearchResults', () => {
  const mockSchema = z.object({
    _id: z.string(),
    name: z.string(),
    email: z.string()
  })

  const mockSchemaWithId = z.object({
    id: z.string(),
    _id: z.string(),
    name: z.string(),
    email: z.string()
  })

  const createMockResults = (
    hits: CommonDomain.EsHit[]
  ): CommonDomain.EsSearchResults => ({
    hits: {
      total: { value: hits.length, relation: 'eq' },
      hits
    }
  })

  const createMockHit = (
    id: string,
    source: Record<string, unknown>
  ): CommonDomain.EsHit => ({
    _index: 'test-index',
    _id: id,
    _source: source,
    _score: null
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

    describe('ID management', () => {
      it('should use _source.id when available', () => {
        const mockResults = createMockResults([
          createMockHit('es-generated-id', {
            id: 'custom-id-123',
            name: 'Alice',
            email: 'alice@example.com'
          })
        ])
        const searchResults = new SearchResults(mockResults)
        const result = searchResults.parseHits(mockSchemaWithId)

        expect(result).toHaveLength(1)
        expect(result[0].id).toBe('custom-id-123')
        expect(result[0]._id).toBe('es-generated-id')
      })

      it('should fallback to _id when _source.id is not available', () => {
        const mockResults = createMockResults([
          createMockHit('fallback-id-456', {
            name: 'Bob',
            email: 'bob@example.com'
          })
        ])
        const searchResults = new SearchResults(mockResults)
        const result = searchResults.parseHits(mockSchemaWithId)

        expect(result).toHaveLength(1)
        expect(result[0].id).toBe('fallback-id-456')
        expect(result[0]._id).toBe('fallback-id-456')
      })

      it('should handle multiple hits with mixed id presence', () => {
        const mockResults = createMockResults([
          createMockHit('es-id-1', {
            id: 'custom-1',
            name: 'Alice',
            email: 'alice@example.com'
          }),
          createMockHit('es-id-2', {
            name: 'Bob',
            email: 'bob@example.com'
          }),
          createMockHit('es-id-3', {
            id: 'custom-3',
            name: 'Charlie',
            email: 'charlie@example.com'
          })
        ])
        const searchResults = new SearchResults(mockResults)
        const result = searchResults.parseHits(mockSchemaWithId)

        expect(result).toHaveLength(3)
        expect(result[0].id).toBe('custom-1')
        expect(result[1].id).toBe('es-id-2') // fallback to _id
        expect(result[2].id).toBe('custom-3')
      })

      it('should use _source.id even when it is an empty string', () => {
        const mockResults = createMockResults([
          createMockHit('es-id-empty', {
            id: '',
            name: 'Test',
            email: 'test@example.com'
          })
        ])
        const searchResults = new SearchResults(mockResults)
        const result = searchResults.parseHits(mockSchemaWithId)

        expect(result).toHaveLength(1)
        expect(result[0].id).toBe('')
        expect(result[0]._id).toBe('es-id-empty')
      })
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

    describe('ID management', () => {
      it('should use _source.id when available', () => {
        const mockResults = createMockResults([
          createMockHit('es-generated-id', {
            id: 'custom-id-789',
            name: 'Alice',
            email: 'alice@example.com'
          })
        ])
        const searchResults = new SearchResults(mockResults)
        const result = searchResults.selectFirstParsedHit(mockSchemaWithId)

        expect(result).not.toBeNull()
        expect(result?.id).toBe('custom-id-789')
        expect(result?._id).toBe('es-generated-id')
      })

      it('should fallback to _id when _source.id is not available', () => {
        const mockResults = createMockResults([
          createMockHit('fallback-id-999', {
            name: 'Bob',
            email: 'bob@example.com'
          })
        ])
        const searchResults = new SearchResults(mockResults)
        const result = searchResults.selectFirstParsedHit(mockSchemaWithId)

        expect(result).not.toBeNull()
        expect(result?.id).toBe('fallback-id-999')
        expect(result?._id).toBe('fallback-id-999')
      })

      it('should use _source.id from first hit even when multiple hits exist', () => {
        const mockResults = createMockResults([
          createMockHit('es-id-first', {
            id: 'custom-first',
            name: 'Alice',
            email: 'alice@example.com'
          }),
          createMockHit('es-id-second', {
            id: 'custom-second',
            name: 'Bob',
            email: 'bob@example.com'
          })
        ])
        const searchResults = new SearchResults(mockResults)
        const result = searchResults.selectFirstParsedHit(mockSchemaWithId)

        expect(result).not.toBeNull()
        expect(result?.id).toBe('custom-first')
        expect(result?._id).toBe('es-id-first')
      })

      it('should use _source.id even when it is an empty string', () => {
        const mockResults = createMockResults([
          createMockHit('es-id-empty-str', {
            id: '',
            name: 'Test',
            email: 'test@example.com'
          })
        ])
        const searchResults = new SearchResults(mockResults)
        const result = searchResults.selectFirstParsedHit(mockSchemaWithId)

        expect(result).not.toBeNull()
        expect(result?.id).toBe('')
        expect(result?._id).toBe('es-id-empty-str')
      })
    })
  })
})
