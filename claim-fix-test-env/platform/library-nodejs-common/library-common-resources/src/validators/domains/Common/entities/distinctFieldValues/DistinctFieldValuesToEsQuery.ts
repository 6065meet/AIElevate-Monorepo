import type { EsSearchResults } from '../elasticSearch'
import type { DistinctFieldValuesParams } from '.'

/**
 * Minimal Elasticsearch types for aggregation queries
 */
type EsTermsAggregation = {
  field: string
  size: number
  order?: { _key: 'asc' | 'desc' }
}

type EsAggregations = {
  distinct_values: {
    terms: EsTermsAggregation
  }
}

type EsQuery =
  | { match_all: Record<string, never> }
  | { wildcard: Record<string, { value: string; case_insensitive?: boolean }> }
  | { term: Record<string, { value: string | number | boolean }> }
  | {
      bool: {
        must?: EsQuery[]
        should?: EsQuery[]
        must_not?: EsQuery[]
      }
    }

/**
 * Elasticsearch aggregation query parameters for distinct field values
 */
export type EsDistinctFieldValuesQuery = {
  query: EsQuery
  aggs: EsAggregations
  size: 0 // We only want aggregation results, not documents
}

/**
 * Builder for transforming distinct field values params to Elasticsearch aggregation queries
 *
 * @example
 * // Build aggregation query
 * const params = { field: 'drug_unit_of_measurement', search: 'mil', size: 50 }
 * const esQuery = DistinctFieldValuesToEsQuery.build(params)
 *
 * // Execute query
 * const results = await esClient.search({ index: 'charges', ...esQuery })
 *
 * // Extract values
 * const values = DistinctFieldValuesToEsQuery.extractValues(results)
 */
export class DistinctFieldValuesToEsQuery {
  /**
   * Build Elasticsearch aggregation query from distinct field values params
   */
  static build(
    params: Pick<
      DistinctFieldValuesParams<any>,
      'field' | 'search' | 'size'
    > & {
      field: string
    }
  ): EsDistinctFieldValuesQuery {
    const { field, search, size = 100 } = params

    // Build query - if search term is provided, use wildcard query
    const query: EsQuery = search
      ? {
          wildcard: {
            [field]: {
              value: `*${search}*`,
              case_insensitive: true
            }
          }
        }
      : { match_all: {} }

    // Build aggregation to get distinct values
    const aggs: EsAggregations = {
      distinct_values: {
        terms: {
          field: field, // Use field as provided - field mapping determines if .keyword suffix needed
          size,
          order: { _key: 'asc' } // Sort alphabetically
        }
      }
    }

    return {
      query,
      aggs,
      size: 0 // Only return aggregation results, not documents
    }
  }

  /**
   * Extract distinct values from Elasticsearch aggregation results
   * Filters out null/undefined values and converts all to strings
   */
  static extractValues(results: EsSearchResults): { values: string[] } {
    // Safely extract aggregations with runtime checks
    const aggregations = results.aggregations
    if (!aggregations || typeof aggregations !== 'object') {
      return { values: [] }
    }

    const distinctValues = aggregations.distinct_values
    if (!distinctValues || typeof distinctValues !== 'object') {
      return { values: [] }
    }

    const buckets = Array.isArray((distinctValues as any).buckets)
      ? (distinctValues as any).buckets
      : []

    const values = buckets
      .map((bucket: any) => bucket.key)
      .filter((key: any): key is string | number | boolean => key != null)
      .map((key: string | number | boolean) => String(key))
      .filter((value: string) => value.trim() !== '')

    return { values }
  }
}
