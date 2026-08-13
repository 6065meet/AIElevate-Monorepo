import type { z } from 'zod'
import { ensureArray } from '@/library-common-resources/utils/guards'
import type { CommonDomain } from '@/library-common-resources/validators/domains/Common'

/**
 * Wrapper class for Elasticsearch search results.
 */
export class SearchResults {
  // The Elasticsearch search results
  results: CommonDomain.EsSearchResults

  constructor(results: CommonDomain.EsSearchResults) {
    this.results = results
  }

  /**
   * Returns true if the search results are empty.
   */
  isEmpty(): boolean {
    return (
      !this.results ||
      !this.results.hits ||
      !Array.isArray(this.results.hits.hits) ||
      this.results.hits.hits.length === 0
    )
  }

  /**
   * Parse hits from search results using the provided Zod schema.
   */
  parseHits<TSchema extends z.ZodType>(zodSchema: TSchema): z.infer<TSchema>[] {
    if (this.isEmpty()) {
      return []
    }

    return ensureArray(this.results.hits.hits).map(hit => {
      return zodSchema.parse({
        ...hit._source,
        // Use _source.id if available, otherwise fallback to _id
        id: hit._source.id ?? hit._id,
        _id: hit._id
      })
    })
  }

  /**
   * Parse and return the first hit from search results using the provided Zod schema.
   */
  selectFirstParsedHit<TSchema extends z.ZodType>(
    zodSchema: TSchema
  ): z.infer<TSchema> | null {
    if (this.isEmpty()) {
      return null
    }

    const firstHit = ensureArray(this.results.hits.hits)[0]
    return zodSchema.parse({
      ...firstHit._source,
      // Use _source.id if available, otherwise fallback to _id
      id: firstHit._source.id ?? firstHit._id,
      _id: firstHit._id
    })
  }

  /**
   * Returns the raw Elasticsearch search results.
   */
  getRawResults(): CommonDomain.EsSearchResults {
    return this.results
  }

  /**
   * Get raw hits without parsing.
   */
  getHits(): CommonDomain.EsSearchResults['hits']['hits'] {
    return this.results?.hits?.hits ?? []
  }

  /**
   * Get total count from results.
   */
  getTotal(): number {
    return this.results?.hits?.total?.value ?? 0
  }
}
