/**
 * Utility functions for building Elasticsearch queries
 */

import type { WildcardQuery } from '../schemas/elasticSearch'

/**
 * Build a wildcard query for a specific field
 */
export function buildWildcardQuery(
  field: string,
  pattern: string
): WildcardQuery {
  return {
    wildcard: {
      [field]: {
        value: pattern,
        case_insensitive: true
      }
    }
  }
}

/**
 * Build wildcard queries for all searchable fields
 */
export function buildFieldWildcardQueries(
  searchTerm: string,
  fields: string[]
): WildcardQuery[] {
  // Simple prefix matching - search term followed by wildcard
  const pattern = `${searchTerm}*`

  return fields.map(field => buildWildcardQuery(field, pattern))
}
