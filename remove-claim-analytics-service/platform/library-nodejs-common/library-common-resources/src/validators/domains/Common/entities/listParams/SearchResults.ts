import type { z } from 'zod'
import { ensureArray } from '../../../../../utils/guards'
import type { CommonDomain } from '../..'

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
      return zodSchema.parse({ ...hit._source, _id: hit._id })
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
    return zodSchema.parse({ ...firstHit._source, _id: firstHit._id })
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
