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
 * Convert multi-word search term into wildcard pattern
 * Example: "AARP MCR Advantage" -> "*AARP*MCR*Advantage*"
 */
export function buildMultiWordWildcardPattern(searchTerm: string): string {
  return `${searchTerm
    .split(/\s+/)
    .filter(word => word.length > 0)
    .map(word => `*${word}`)
    .join('')}*`
}

/**
 * Build wildcard queries for all searchable fields
 */
export function buildFieldWildcardQueries(
  searchTerm: string,
  fields: string[]
): WildcardQuery[] {
  const isMultiWord = searchTerm.includes(' ')

  return fields.map(field => {
    if (isMultiWord) {
      const pattern = buildMultiWordWildcardPattern(searchTerm)
      return buildWildcardQuery(field, pattern)
    } else {
      return buildWildcardQuery(field, `${searchTerm}*`)
    }
  })
}
