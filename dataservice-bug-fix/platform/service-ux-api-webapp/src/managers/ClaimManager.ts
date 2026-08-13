import { Schemas } from '@/library-common-resources/schemas'
import { ClaimDomain } from '@/library-common-resources/validators/domains/Claim'
import { BaseEnvironment } from '@/src/environment/BaseEnvironment'
import {
  CLAIM_FIELDS,
  type ClaimApiField,
  ES_FIELDS,
  SEARCHABLE_FIELDS
} from '../config/claimFields'
import {
  mapClaimToDetails,
  transformEsToApi
} from '../mappers/claimFieldMapper'
import type { FeedbackRequest } from '../schemas/claims'
import type {
  BoolQuery,
  MultiMatchQuery,
  SearchQuery
} from '../schemas/elasticSearch'
import {
  buildFieldWildcardQueries,
  buildWildcardQuery
} from '../utils/queryUtil'

export class ClaimManager extends BaseEnvironment {
  /**
   * Build sort configuration for a field
   */
  private buildSort(sort?: { field: string; order?: string }): any[] {
    const field = sort?.field
    const order = sort?.order || 'asc'

    // Special handling for patientName: sort by firstname, then lastname
    if (field === 'patientName') {
      return [
        { 'patient.firstname': { order: order } },
        { 'patient.lastname': { order: order } },
        { id: { order: order } },
        '_score'
      ]
    }

    const fieldConfig = CLAIM_FIELDS[field as ClaimApiField]
    if (!fieldConfig?.sortable) {
      // Fallback to id for consistent sorting when requested field is not sortable
      return [
        { id: { order: order } },
        '_score' // _score is always unique and provides final tiebreaker
      ]
    }

    const sortField = fieldConfig.esField

    // Build sort array with tiebreakers, avoiding duplicates
    const sortArray: any[] = [{ [sortField]: { order: order } }]

    // Add id as tiebreaker only if it's different from the main sort field
    if (sortField !== 'id') {
      sortArray.push({ id: { order: order } })
    }

    // Always add _score as final tiebreaker
    sortArray.push('_score')

    return sortArray
  }

  /**
   * Build Elasticsearch query
   */
  private buildElasticsearchQuery(request: ClaimDomain.ClaimListRequest): any {
    const {
      pageSize = 50,
      search,
      sort,
      searchAfter,
      organizationIds,
      dateRange,
      claimFilters
    } = request

    const query: any = {
      size: pageSize + 1, // Request one extra to determine if there are more pages
      _source: ES_FIELDS,
      query: { bool: { filter: [] } },
      sort: this.buildSort(sort)
    }

    // Organization filter
    if (organizationIds && organizationIds.length > 0) {
      query.query.bool.filter.push({
        terms: { organization_id: organizationIds }
      })
    }

    // Date range filter
    if (dateRange) {
      query.query.bool.filter.push({
        range: {
          source_modified_at: {
            gte: dateRange.start,
            lte: dateRange.end
          }
        }
      })
    }

    // Claim filters
    if (claimFilters && claimFilters.length > 0) {
      const filterQueries = this.buildFilters(claimFilters)
      query.query.bool.filter.push(...filterQueries)
    }

    // Search across all searchable fields
    if (search?.trim()) {
      const searchTerm = search.trim().toLowerCase()
      const searchQueries = this.buildSearchQueries(searchTerm)

      query.query.bool.should = searchQueries
      query.query.bool.minimum_should_match = 1
    }

    if (searchAfter) query.search_after = searchAfter

    return query
  }

  /**
   * Build Elasticsearch filters from claim filters
   */
  private buildFilters(claimFilters: ClaimDomain.ClaimFilter[]): any[] {
    const filters: any[] = []

    for (const filter of claimFilters) {
      if (filter.type === 'TERMS') {
        // Special handling for patientName since it's a composite field
        if (filter.field === 'patientName') {
          // For patient names, we need to search across firstname and lastname fields
          const patientNameQueries = filter.values.map((fullName: string) => {
            const names = fullName.trim().split(/\s+/)
            if (names.length >= 2) {
              const [firstName, ...lastNameParts] = names
              const lastName = lastNameParts.join(' ')
              return {
                bool: {
                  must: [
                    { term: { 'patient.firstname': firstName } },
                    { term: { 'patient.lastname': lastName } }
                  ]
                }
              }
              /* Note: This should never happen as middleware will always provide filter with both first and last name.
                 Fall back in case only one name is provided. */
            } else {
              // Single name - could be either first or last name
              return {
                bool: {
                  should: [
                    { term: { 'patient.firstname': names[0] } },
                    { term: { 'patient.lastname': names[0] } }
                  ],
                  minimum_should_match: 1
                }
              }
            }
          })

          filters.push({
            bool: {
              should: patientNameQueries,
              minimum_should_match: 1
            }
          })
        } else if (filter.field === 'denialCodes') {
          // Special handling for denialCodes since it's a nested field
          // Use bool with should to support multiple values with case-insensitive matching
          // Check both carc_code and rarc_code fields
          const codeQueries = filter.values.flatMap(code => [
            {
              term: {
                'services.adjustments.carc_code': {
                  value: code,
                  case_insensitive: true
                }
              }
            },
            {
              term: {
                'services.adjustments.rarc_code': {
                  value: code,
                  case_insensitive: true
                }
              }
            }
          ])

          filters.push({
            nested: {
              path: 'services.adjustments',
              query: {
                bool: {
                  should: codeQueries,
                  minimum_should_match: 1
                }
              }
            }
          })
        } else {
          // Regular TERMS filter for single fields
          const fieldConfig = CLAIM_FIELDS[filter.field as ClaimApiField]
          const esField = fieldConfig?.esField || filter.field
          filters.push({
            terms: {
              [esField]: filter.values
            }
          })
        }
      } else if (filter.type === 'RANGE') {
        const fieldConfig = CLAIM_FIELDS[filter.field as ClaimApiField]
        const esField = fieldConfig?.esField || filter.field
        const rangeQuery: any = {}

        if (filter.gte_value !== undefined) {
          rangeQuery.gte = filter.gte_value
        }
        if (filter.lte_value !== undefined) {
          rangeQuery.lte = filter.lte_value
        }

        if (Object.keys(rangeQuery).length > 0) {
          filters.push({
            range: {
              [esField]: rangeQuery
            }
          })
        }
      }
    }

    return filters
  }

  /**
   * Build all search query strategies for a search term
   */
  private buildSearchQueries(searchTerm: string): SearchQuery[] {
    const searchQueries: SearchQuery[] = []
    const isMultiWord = searchTerm.includes(' ')

    // Separate regular and nested searchable fields
    const regularSearchableFields: string[] = []
    const nestedFields: { path: string; field: string }[] = []

    for (const [fieldName, config] of SEARCHABLE_FIELDS) {
      if (fieldName === 'denialCodes') {
        // Special handling for nested denial codes field - search both carc_code and rarc_code
        nestedFields.push(
          {
            path: 'services.adjustments',
            field: 'services.adjustments.carc_code'
          },
          {
            path: 'services.adjustments',
            field: 'services.adjustments.rarc_code'
          }
        )
      } else {
        regularSearchableFields.push(config.esField)
      }
    }

    // Patient name searches (cross-field matching)
    if (isMultiWord) {
      searchQueries.push(...this.buildPatientNameQueries(searchTerm))
    }

    // Individual field searches (wildcards) for regular fields
    searchQueries.push(
      ...buildFieldWildcardQueries(searchTerm, regularSearchableFields)
    )

    // Add nested queries for denial codes
    for (const { path, field } of nestedFields) {
      if (isMultiWord) {
        // For multi-word denial code searches, treat each word as a separate code
        // and create a should query (OR logic) for each code
        const codes = searchTerm.split(/\s+/).filter(w => w.length > 0)
        const codeQueries = codes.map(code => ({
          wildcard: {
            [field]: {
              value: `${code}*`,
              case_insensitive: true
            }
          }
        }))

        searchQueries.push({
          nested: {
            path: path,
            query: {
              bool: {
                should: codeQueries,
                minimum_should_match: 1
              }
            }
          }
        })
      } else {
        // Single denial code search
        searchQueries.push({
          nested: {
            path: path,
            query: {
              wildcard: {
                [field]: {
                  value: `${searchTerm}*`,
                  case_insensitive: true
                }
              }
            }
          }
        })
      }
    }

    return searchQueries
  }

  /**
   * Build patient name cross-field search queries
   */
  private buildPatientNameQueries(
    searchTerm: string
  ): (MultiMatchQuery | BoolQuery)[] {
    const queries = this.buildPatientNameSearchQueries(searchTerm)
    // Filter to only return MultiMatchQuery and BoolQuery types for getClaims compatibility
    return queries.filter(
      query => 'multi_match' in query || 'bool' in query
    ) as (MultiMatchQuery | BoolQuery)[]
  }

  /**
   * Build patient name search queries - shared logic for both getClaims and getFilterOptions
   */
  private buildPatientNameSearchQueries(searchTerm: string): SearchQuery[] {
    const words = searchTerm.split(/\s+/).filter(w => w.length > 0)
    const queries: SearchQuery[] = []

    const PATIENT_FIELDS = ['patient.firstname', 'patient.lastname']

    if (words.length >= 2) {
      // Multi-word search: use sophisticated matching
      const [firstName, ...lastNameParts] = words
      const lastName = lastNameParts.join(' ')

      // Cross-fields search for exact multi-word matching
      queries.push({
        multi_match: {
          query: searchTerm,
          fields: PATIENT_FIELDS,
          type: 'cross_fields',
          operator: 'and'
        }
      })

      // Explicit firstname + lastname wildcards for partial matching
      queries.push({
        bool: {
          must: [
            buildWildcardQuery('patient.firstname', `${firstName}*`),
            buildWildcardQuery('patient.lastname', `${lastName}*`)
          ]
        }
      })
    } else {
      // Single word - search both firstname and lastname with wildcards
      queries.push(
        buildWildcardQuery('patient.firstname', `${searchTerm}*`),
        buildWildcardQuery('patient.lastname', `${searchTerm}*`)
      )
    }

    return queries
  }

  async getClaims(
    body: ClaimDomain.ClaimListRequest,
    requestId: string,
    userId?: string
  ): Promise<ClaimDomain.ClaimListResponse> {
    try {
      // Build the Elasticsearch query for claim search
      const query = this.buildElasticsearchQuery(body)

      this.logger.info({
        message: 'Executing claims search',
        requestId,
        userId,
        metadata: {
          pageSize: body.pageSize,
          hasSearch: !!body.search,
          hasSort: !!body.sort,
          hasSearchAfter: !!body.searchAfter,
          organizationCount: body.organizationIds?.length || 0
        }
      })

      const results = await this.environment.dataService.searchDocuments(
        this.appConfig.indices.claims,
        query,
        requestId,
        userId
      )

      // Transform results using simplified mapping
      const rawClaims = results.hits.hits.map(transformEsToApi)

      // Handle pagination logic
      const pageSize = body.pageSize || 50
      const hasMoreResults = rawClaims.length > pageSize

      // Always limit to pageSize, regardless of how many results we got
      const finalClaims = rawClaims.slice(0, pageSize)

      // Set searchAfter only if we have more results available
      let nextSearchAfter: any[] | undefined
      if (hasMoreResults) {
        // Get searchAfter from the LAST result we're actually returning (not the extra one)
        // This way we search for results AFTER the last returned result
        const lastReturnedHit = results.hits.hits[pageSize - 1] // Last result we're returning
        nextSearchAfter = lastReturnedHit.sort
      }

      const claims = ClaimDomain.validators.ClaimListResponseSchema.parse({
        totals: {
          count: results.hits.total.value
        },
        docs: finalClaims,
        searchAfter: nextSearchAfter
      })

      return claims
    } catch (error) {
      this.logger.error({
        message: 'Error while retrieving claims',
        requestId,
        userId,
        metadata: {
          error: error instanceof Error ? error.message : 'Unknown error'
        }
      })
      throw error
    }
  }

  async getClaim(
    claimId: string,
    requestId: string,
    userId?: string
  ): Promise<ClaimDomain.ClaimGetResponse> {
    try {
      const query = {
        query: {
          term: {
            id: claimId
          }
        },
        size: 1
      }

      const searchResults = await this.environment.dataService.searchDocuments(
        this.appConfig.indices.claims,
        query,
        requestId,
        userId
      )

      if (!searchResults?.hits?.hits?.length) {
        const error = new Error(`Claim not found: ${claimId}`)
        ;(error as any).statusCode = 404
        throw error
      }

      const hit = searchResults.hits.hits[0]
      const results = Schemas.validators.claim
        // NOTE: Need to convert to ISO string to match the format expected, since
        // data is inconsistent in the ISO format from the source. We can
        // potentially remove this in the future.
        // - @tomeara (2025-09-05)
        .parse({
          ...hit._source,
          created_at: new Date(hit._source.created_at).toISOString(),
          updated_at: new Date(hit._source.updated_at).toISOString()
        })

      const finalResults = mapClaimToDetails(results)

      return finalResults
    } catch (error) {
      this.logger.error({
        message: 'Error while retrieving claim',
        requestId,
        userId,
        metadata: {
          claimId,
          error: error instanceof Error ? error.message : 'Unknown error'
        }
      })
      throw error
    }
  }

  async getClaimLogs(
    claimId: string,
    requestId: string,
    userId?: string
  ): Promise<ClaimDomain.ClaimLogEvent[]> {
    try {
      // Build query to search claim_log_events index
      const query = {
        query: {
          term: {
            claim_id: claimId
          }
        },
        size: 25,
        sort: [
          {
            started_at: {
              order: 'desc'
            }
          }
        ]
      }

      // Fetch activities from data service
      const searchResults = await this.environment.dataService.searchDocuments(
        this.appConfig.indices.claimLogEvents,
        query,
        requestId,
        userId
      )

      // Extract and transform the results
      const activities: ClaimDomain.ClaimLogEvent[] =
        searchResults?.hits?.hits?.map(
          (hit: { _source: ClaimDomain.ClaimLogEvent }) => hit._source
        ) || []

      return activities
    } catch (error) {
      this.logger.error({
        message: 'Error while retrieving claim logs',
        requestId,
        userId,
        metadata: {
          claimId,
          error: error instanceof Error ? error.message : 'Unknown error'
        }
      })
      throw error
    }
  }
  async getClaimEDIBuffer(
    claimId: string,
    requestId: string,
    userId?: string
  ): Promise<{ filename: string; content: Buffer; mimeType: string }> {
    try {
      const query = {
        query: {
          term: {
            id: claimId
          }
        },
        size: 1
      }

      const searchResults = await this.environment.dataService.searchDocuments(
        this.appConfig.indices.claims,
        query,
        requestId,
        userId
      )

      if (!searchResults?.hits?.hits?.length) {
        const error = new Error(`Claim not found: ${claimId}`)
        ;(error as any).statusCode = 404
        throw error
      }

      const hit = searchResults.hits.hits[0]
      const results = Schemas.validators.claim.parse({
        ...hit._source,
        created_at: new Date(hit._source.created_at).toISOString(),
        updated_at: new Date(hit._source.updated_at).toISOString()
      })

      const ediFile = results.recommendation?.x12_837

      if (!ediFile) {
        const error = new Error('EDI file not found for this claim')
        ;(error as any).statusCode = 404
        throw error
      }

      const content = Buffer.from(ediFile, 'utf-8')

      return {
        filename: `Claim_${claimId}.edi`,
        content,
        mimeType: 'application/edi-x12'
      }
    } catch (error: any) {
      let message = 'Unknown error'
      if (error instanceof Error) {
        message = error.message
      } else if (
        typeof error === 'object' &&
        error !== null &&
        'message' in error
      ) {
        message = String((error as any).message)
      } else if (typeof error === 'string') {
        message = error
      }

      const isNotFound =
        (error as any)?.response?.status === 404 ||
        (error as any)?.statusCode === 404

      const wrappedError = new Error(
        isNotFound ? `Claim EDI not found: ${claimId}` : message
      )
      ;(wrappedError as any).statusCode =
        (error as any)?.statusCode ?? (isNotFound ? 404 : 500)

      this.logger.error({
        message: 'Error while retrieving claim EDI data',
        requestId,
        userId,
        metadata: {
          claimId,
          error: wrappedError.message
        }
      })

      throw wrappedError
    }
  }

  /**
   * Log customer feedback for a claim
   */
  async logFeedback(
    body: FeedbackRequest,
    userId: string,
    requestId?: string
  ): Promise<void> {
    try {
      const feedbackEntry = {
        ts: new Date().toISOString(),
        service: 'service-ux-api-webapp',
        orgID: body.orgID,
        claimId: body.claimId,
        userId,
        feedbackType: body.feedbackType,
        comment: body.comment?.trim() || undefined
      }

      this.logger.info({
        message: 'Customer feedback logged',
        requestId,
        userId,
        metadata: {
          feedback: feedbackEntry
        }
      })
    } catch (error) {
      this.logger.error({
        message: 'Error logging customer feedback',
        requestId,
        userId,
        metadata: {
          orgID: body.orgID,
          claimId: body.claimId,
          feedbackType: body.feedbackType,
          comment: body.comment,
          // Include error details for debugging
          error: error instanceof Error ? error.message : String(error)
        }
      })
      throw error
    }
  }

  /**
   * Get filter options using aggregations for efficiency
   */
  async getFilterOptions(
    request: ClaimDomain.ClaimFilterOptionsRequest,
    organizationIds?: string[],
    requestId?: string,
    userId?: string
  ): Promise<string[]> {
    try {
      const { field, search, limit = 50 } = request
      const searchTerm = search?.trim() || ''

      // Special handling for patientName since it's a composite field
      if (field === 'patientName') {
        return await this.getPatientNameFilterOptions(
          searchTerm,
          limit,
          organizationIds,
          requestId,
          userId
        )
      }

      // Special handling for denialCodes since it's a nested field
      if (field === 'denialCodes') {
        return await this.getDenialCodesFilterOptions(
          searchTerm,
          limit,
          organizationIds,
          requestId,
          userId
        )
      }

      // For single fields, use terms aggregation for efficiency
      const esField = CLAIM_FIELDS[field as ClaimApiField].esField

      // Define base query structure
      const baseQuery = {
        size: 0, // Don't return documents, only aggregation results
        query: {
          bool: {
            filter: [] as Array<Record<string, any>>
          }
        },
        aggs: {
          unique_values: {
            terms: {
              field: esField,
              size: limit,
              order: { _key: 'asc' },
              missing: '' // Handle docs where the field is missing
            }
          }
        }
      }

      // Add conditional properties using Object.assign for type safety
      const query = Object.assign(baseQuery, {
        query: {
          ...baseQuery.query,
          bool: {
            ...baseQuery.query.bool,
            ...(searchTerm && {
              should: [
                buildWildcardQuery(esField, `${searchTerm.toLowerCase()}*`)
              ],
              minimum_should_match: 1
            })
          }
        }
      })

      // Add organization filter if provided
      if (organizationIds && organizationIds.length > 0) {
        query.query.bool.filter.push({
          terms: { organization_id: organizationIds }
        })
      }

      const results = await this.environment.dataService.searchDocuments(
        this.appConfig.indices.claims,
        query,
        requestId,
        userId
      )

      // Extract unique values from aggregation results
      const buckets = results.aggregations?.unique_values?.buckets || []
      return buckets
        .map((bucket: any) => bucket.key)
        .filter((value: string) => value) // Remove empty values
        .sort()
    } catch (error) {
      this.logger.error({
        message: 'Error while retrieving filter options',
        requestId,
        userId,
        metadata: {
          field: request.field,
          search: request.search,
          limit: request.limit,
          error: error instanceof Error ? error.message : 'Unknown error'
        }
      })
      throw error
    }
  }

  /**
   * Get patient name filter options using composite aggregation for efficiency
   */
  private async getPatientNameFilterOptions(
    searchTerm: string,
    limit: number,
    organizationIds?: string[],
    requestId?: string,
    userId?: string
  ): Promise<string[]> {
    // Define base query structure
    const baseQuery = {
      size: 0,
      query: {
        bool: {
          filter: [] as Array<Record<string, any>>
        }
      },
      aggs: {
        patient_names: {
          composite: {
            size: limit,
            sources: [
              { firstname: { terms: { field: 'patient.firstname' } } },
              { lastname: { terms: { field: 'patient.lastname' } } }
            ]
          }
        }
      }
    }

    // Build the query with conditional properties
    const searchQueries = searchTerm
      ? this.buildPatientNameSearchQueries(searchTerm)
      : undefined

    const query = Object.assign(baseQuery, {
      query: {
        ...baseQuery.query,
        bool: {
          ...baseQuery.query.bool,
          ...(searchQueries && {
            should: searchQueries,
            minimum_should_match: 1
          })
        }
      }
    })

    // Add organization filter if provided
    if (organizationIds && organizationIds.length > 0) {
      query.query.bool.filter.push({
        terms: { organization_id: organizationIds }
      })
    }

    const results = await this.environment.dataService.searchDocuments(
      this.appConfig.indices.claims,
      query,
      requestId,
      userId
    )

    // Extract and combine first + last names from composite aggregation
    const buckets = results.aggregations?.patient_names?.buckets || []
    const uniqueNames = new Set<string>()

    for (const bucket of buckets) {
      const firstName = bucket.key.firstname || ''
      const lastName = bucket.key.lastname || ''
      const fullName = `${firstName} ${lastName}`.trim()

      // If no search term, include all names; otherwise filter by search term
      if (
        fullName &&
        (!searchTerm ||
          fullName.toLowerCase().includes(searchTerm.toLowerCase()))
      ) {
        uniqueNames.add(fullName)
      }
    }

    return Array.from(uniqueNames).sort()
  }

  /**
   * Get denial codes filter options using nested aggregation
   * Combines both CARC and RARC codes
   */
  private async getDenialCodesFilterOptions(
    searchTerm: string,
    limit: number,
    organizationIds?: string[],
    requestId?: string,
    userId?: string
  ): Promise<string[]> {
    const baseQuery = {
      size: 0,
      query: {
        bool: {
          filter: [] as Array<Record<string, any>>
        }
      },
      aggs: {
        denial_codes: {
          nested: {
            path: 'services.adjustments'
          },
          aggs: {
            // Separate aggregations with filters to only aggregate matching codes
            ...(searchTerm
              ? {
                  // Filter and aggregate CARC codes that match search term
                  filtered_carc_codes: {
                    filter: {
                      wildcard: {
                        'services.adjustments.carc_code': {
                          value: `${searchTerm}*`,
                          case_insensitive: true
                        }
                      }
                    },
                    aggs: {
                      unique_codes: {
                        terms: {
                          field: 'services.adjustments.carc_code',
                          size: limit,
                          order: { _key: 'asc' }
                        }
                      }
                    }
                  },
                  // Filter and aggregate RARC codes that match search term
                  filtered_rarc_codes: {
                    filter: {
                      wildcard: {
                        'services.adjustments.rarc_code': {
                          value: `${searchTerm}*`,
                          case_insensitive: true
                        }
                      }
                    },
                    aggs: {
                      unique_codes: {
                        terms: {
                          field: 'services.adjustments.rarc_code',
                          size: limit,
                          order: { _key: 'asc' }
                        }
                      }
                    }
                  }
                }
              : {
                  // No filter - aggregate all codes
                  unique_carc_codes: {
                    terms: {
                      field: 'services.adjustments.carc_code',
                      size: limit,
                      order: { _key: 'asc' }
                    }
                  },
                  unique_rarc_codes: {
                    terms: {
                      field: 'services.adjustments.rarc_code',
                      size: limit,
                      order: { _key: 'asc' }
                    }
                  }
                })
          }
        }
      }
    }

    // Add organization filter if provided
    if (organizationIds && organizationIds.length > 0) {
      baseQuery.query.bool.filter.push({
        terms: { organization_id: organizationIds }
      })
    }

    const results = await this.environment.dataService.searchDocuments(
      this.appConfig.indices.claims,
      baseQuery,
      requestId,
      userId
    )

    // Extract and combine unique CARC and RARC codes from nested aggregation results
    let carcBuckets: Array<{ key: string; doc_count: number }> = []
    let rarcBuckets: Array<{ key: string; doc_count: number }> = []

    if (searchTerm) {
      // When search term is provided, buckets are nested under filtered_*_codes
      carcBuckets =
        results.aggregations?.denial_codes?.filtered_carc_codes?.unique_codes
          ?.buckets || []
      rarcBuckets =
        results.aggregations?.denial_codes?.filtered_rarc_codes?.unique_codes
          ?.buckets || []
    } else {
      // When no search term, buckets are directly under denial_codes
      carcBuckets =
        results.aggregations?.denial_codes?.unique_carc_codes?.buckets || []
      rarcBuckets =
        results.aggregations?.denial_codes?.unique_rarc_codes?.buckets || []
    }

    // Combine both sets of codes, preserving duplicates
    const allCodes: string[] = [
      ...carcBuckets.filter(bucket => bucket.key).map(bucket => bucket.key),
      ...rarcBuckets.filter(bucket => bucket.key).map(bucket => bucket.key)
    ]

    return allCodes.sort().slice(0, limit)
  }
}
