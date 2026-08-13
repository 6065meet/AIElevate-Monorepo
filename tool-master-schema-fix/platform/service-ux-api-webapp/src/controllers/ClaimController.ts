import type { Readable } from 'node:stream'
import { NotFoundError } from '@/library-common-resources/errors/exceptions'
import { Schemas } from '@/library-common-resources/schemas'
import { ClaimDomain } from '@/library-common-resources/validators/domains/Claim'
import type { EsQuery } from '@/library-common-resources/validators/domains/Common/entities/listParams/ListParamsToEsQuery'
import type { UserDomain } from '@/library-common-resources/validators/domains/User'
import { BaseEnvironment } from '@/src/environment/BaseEnvironment'
import {
  buildOrgScopedNotFoundError,
  trackUserActivityEvent,
  validateOrgId
} from '@/src/lib/routes-helper-functions'
import {
  CLAIM_FIELDS,
  type ClaimApiField,
  ES_FIELDS,
  SEARCHABLE_FIELDS
} from '../config/claimFields'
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

export class ClaimController extends BaseEnvironment {
  /**
   * Retrieve claims using ListParams.
   * Used for debug only for now. Will be certainly used for Claims v2.
   */
  async getClaimsWithListParams(
    listParams: ClaimDomain.ClaimGetListParams,
    userContext: UserDomain.UserContext
  ): Promise<ClaimDomain.ClaimGetListResponse> {
    const results =
      await this.environment.dataService.searchDocumentsByListParams(
        this.appConfigEntity.getEsIndex('claims'),
        listParams,
        userContext,
        { trackTotalHits: true }
      )

    const claims =
      results.parseHitsWithMetadata<ClaimDomain.ClaimGetListResponse>(
        ClaimDomain.validators.ClaimSummarySchema,
        {
          strategy: 'filter'
        }
      )

    return claims
  }

  async getClaims(
    body: ClaimDomain.ClaimListRequest,
    requestId?: string,
    userId?: string
  ): Promise<ClaimDomain.ClaimListResponse> {
    const validatedBody =
      ClaimDomain.validators.ClaimListRequestSchema.parse(body)

    // Populate Org Ids (validate and possibly populate)
    const orgIds = validatedBody.organizationIds
    validatedBody.organizationIds = await validateOrgId(
      this.environment,
      orgIds
    )

    // If no organizations are accessible, return empty results without calling ES
    if (
      !validatedBody.organizationIds ||
      validatedBody.organizationIds.length === 0
    ) {
      return ClaimDomain.validators.ClaimListResponseSchema.parse({
        totals: { count: 0 },
        docs: []
      })
    }

    // Build the Elasticsearch query for claim search
    const query = this.buildElasticsearchQuery(validatedBody)

    this.logger.info({
      message: 'Executing claims search',
      requestId,
      userId,
      metadata: {
        pageSize: validatedBody.pageSize,
        hasSearch: !!validatedBody.search,
        hasSort: !!validatedBody.sort,
        hasSearchAfter: !!validatedBody.searchAfter,
        organizationCount: validatedBody.organizationIds?.length || 0
      }
    })

    const searchResults = await this.environment.dataService.searchDocuments(
      this.appConfigEntity.getEsIndex('claims'),
      query,
      requestId,
      userId
    )

    // Transform results using simplified mapping
    const rawClaims = searchResults.parseHits(
      ClaimDomain.validators.ClaimSummarySchema
    )

    // Handle pagination logic
    const pageSize = validatedBody.pageSize || 50
    const hasMoreResults = rawClaims.length > pageSize

    // Always limit to pageSize, regardless of how many results we got
    const finalClaims = rawClaims.slice(0, pageSize)

    // Set searchAfter only if we have more results available
    let nextSearchAfter: any[] | undefined
    if (hasMoreResults) {
      // Get searchAfter from the LAST result we're actually returning (not the extra one)
      // This way we search for results AFTER the last returned result
      const lastReturnedHit =
        searchResults.getRawResults().hits.hits[pageSize - 1] // Last result we're returning
      nextSearchAfter = lastReturnedHit.sort
    }

    const claims = ClaimDomain.validators.ClaimListResponseSchema.parse({
      totals: {
        count: searchResults.getRawResults().hits.total.value
      },
      docs: finalClaims,
      searchAfter: nextSearchAfter
    })

    return claims
  }

  async getTopClaimsByContract(
    request: ClaimDomain.ClaimTopNRequest,
    requestId?: string,
    userId?: string
  ): Promise<ClaimDomain.ClaimListResponse> {
    const {
      organizationIds,
      topN = 10,
      payerId = '',
      payerName = '',
      codeType,
      code
    } = request

    const validatedOrganizationIds = await validateOrgId(
      this.environment,
      organizationIds
    )

    // Escape wildcard characters in payerName to prevent unintended pattern matching
    // First escape backslashes, then escape * and ?
    const escapedPayerName = payerName
      .replace(/\\/g, '\\\\')
      .replace(/[*?]/g, '\\$&')

    // Build the Elasticsearch query using the provided filter values
    const query = {
      size: topN,
      query: {
        bool: {
          must: [
            {
              terms: {
                organization_id: validatedOrganizationIds
              }
            },
            {
              bool: {
                should: [
                  {
                    term: {
                      'payer.id': payerId
                    }
                  },
                  {
                    wildcard: {
                      'payer.name': {
                        value: `*${escapedPayerName}*`,
                        case_insensitive: true
                      }
                    }
                  }
                ],
                minimum_should_match: 1
              }
            },
            {
              nested: {
                path: 'services',
                query: {
                  bool: {
                    must: [
                      {
                        prefix: {
                          'services.procedure.type': codeType
                        }
                      },
                      {
                        term: {
                          'services.procedure.value': code
                        }
                      }
                    ]
                  }
                }
              }
            }
          ]
        }
      },
      // Sort by potential amount descending to get "top" claims
      sort: [
        { 'service_totals.potential_amount': { order: 'desc' } },
        { id: { order: 'asc' } }
      ]
    }

    this.logger.info({
      message: 'Executing top claims by contract search',
      requestId,
      userId,
      metadata: {
        organizationCount: validatedOrganizationIds.length,
        payerId,
        payerName,
        codeType,
        code,
        topN
      }
    })

    const searchResults = await this.environment.dataService.searchDocuments(
      this.appConfigEntity.getEsIndex('claims'),
      query,
      requestId,
      userId
    )

    const claims = searchResults.parseHits(
      ClaimDomain.validators.ClaimSummarySchema
    )

    return {
      totals: {
        count: searchResults.getTotal()
      },
      docs: claims
    }
  }

  /**
   * Retrieve detailed information for a specific claim by ID, including mapping to API response format.
   */
  async getClaim(
    claimId: string,
    requestId?: string,
    userId?: string,
    scopeFilters?: EsQuery[]
  ): Promise<ClaimDomain.ClaimGetResponse> {
    const document = await this._fetchClaimDocument(
      claimId,
      requestId,
      userId,
      scopeFilters
    )

    const results = Schemas.validators.claim
      // NOTE: Need to convert to ISO string to match the format expected, since
      // data is inconsistent in the ISO format from the source. We can
      // potentially remove this in the future.
      // - @tomeara (2025-09-05)
      .parse({
        ...document,
        created_at: new Date(document.created_at).toISOString(),
        updated_at: new Date(document.updated_at).toISOString()
      })

    const finalResults = ClaimDomain.validators.ClaimSchema.parse(results)

    await trackUserActivityEvent(this.environment, {
      event_type: 'claims_viewed',
      user_id: userId,
      request_id: requestId,
      claim_id: finalResults.id,
      organization_ids: finalResults.organization_id
        ? [finalResults.organization_id]
        : undefined
    })

    return finalResults
  }

  /**
   * Fetches a claim's raw `_source` by Elasticsearch document id.
   *
   * When `scopeFilters` are provided (Claim Flow v2 / beta callers), the claim
   * is fetched via a search that ANDs an `ids` query with the organization
   * scope filter, so a claim outside the caller's accessible organizations
   * resolves to "not found" instead of leaking across orgs. Without
   * `scopeFilters` (legacy `/claims` callers) the original unscoped
   * `getDocument` by `_id` behavior is preserved.
   */
  private async _fetchClaimDocument(
    claimId: string,
    requestId?: string,
    userId?: string,
    scopeFilters?: EsQuery[]
  ): Promise<any> {
    if (scopeFilters && scopeFilters.length > 0) {
      const source = await this.environment.dataService.getScopedDocumentSource(
        this.appConfigEntity.getEsIndex('claims'),
        claimId,
        scopeFilters,
        requestId,
        userId
      )

      if (!source) {
        throw await buildOrgScopedNotFoundError(this.environment, {
          index: this.appConfigEntity.getEsIndex('claims'),
          unscopedMatch: { ids: { values: [claimId] } },
          message: `Document '${claimId}' not found`,
          requestId,
          userId
        })
      }

      return source
    }

    const response = await this.environment.dataService.getDocument(
      this.appConfigEntity.getEsIndex('claims'),
      claimId,
      requestId,
      userId
    )

    return response.properties
  }

  /**
   * Retrieve execution steps (logs) for a specific claim, sorted by most recent first.
   */
  async getClaimExecutionSteps(
    claimGuid: string,
    requestId?: string,
    userId?: string
  ): Promise<ClaimDomain.ClaimExecutionsSteps[]> {
    const claim = await this.getClaim(claimGuid, requestId, userId)

    if (!claim.execution_id && !claim.source_claim_guid) {
      return []
    }

    const shouldClauses: Array<Record<string, unknown>> = []

    const organizationFilter = claim.organization_id
      ? {
          bool: {
            should: [
              {
                term: {
                  organization_id: claim.organization_id
                }
              },
              {
                term: {
                  'organization_id.keyword': claim.organization_id
                }
              }
            ],
            minimum_should_match: 1
          }
        }
      : undefined

    if (claim.execution_id) {
      const executionMustClauses: Array<Record<string, unknown>> = [
        {
          term: {
            execution_id: claim.execution_id
          }
        }
      ]

      if (organizationFilter) {
        executionMustClauses.push(organizationFilter)
      }

      shouldClauses.push({
        bool: {
          must: executionMustClauses
        }
      })
    }

    if (claim.source_claim_guid) {
      const sourceClaimMustClauses: Array<Record<string, unknown>> = [
        {
          bool: {
            should: [
              {
                term: {
                  'claim_id.keyword': claim.source_claim_guid
                }
              },
              {
                term: {
                  claim_id: claim.source_claim_guid
                }
              }
            ],
            minimum_should_match: 1
          }
        }
      ]

      if (organizationFilter) {
        sourceClaimMustClauses.push(organizationFilter)
      }

      shouldClauses.push({
        bool: {
          must: sourceClaimMustClauses
        }
      })
    }

    const query = {
      query: {
        bool: {
          should: shouldClauses,
          minimum_should_match: 1
        }
      },
      sort: [
        {
          timestamp: {
            order: 'desc'
          }
        }
      ],
      // Set a reasonable limit for log events
      size: 500
    }

    const searchResults = await this.environment.dataService.searchDocuments(
      this.appConfigEntity.getEsIndex('execution_steps'),
      query,
      requestId,
      userId
    )

    const activities = searchResults.parseHits(
      ClaimDomain.validators.ClaimExecutionsSteps
    )

    return activities
  }

  getClaimEDIBuffer(
    claimId: string,
    requestId?: string,
    userId?: string,
    scopeFilters?: EsQuery[]
  ): Promise<{ filename: string; content: string; mimeType: string }> {
    return this.environment.claimEdiService.getClaimEDIBuffer(
      claimId,
      requestId,
      userId,
      scopeFilters
    )
  }

  getBulkClaimEdiArchive(
    body: ClaimDomain.ClaimEdiBulkDownloadRequest,
    requestId?: string,
    userId?: string
  ): Promise<{ filename: string; content: Readable; mimeType: string }> {
    return this.environment.claimEdiService.getBulkClaimEdiArchive(
      body,
      requestId,
      userId
    )
  }

  getBulkClaimEdiArchiveByEncounter(
    encounterId: string,
    body: ClaimDomain.ClaimEdiBulkDownloadByEncounterRequest,
    requestId?: string,
    userId?: string
  ): Promise<{ filename: string; content: Readable; mimeType: string }> {
    return this.environment.claimEdiService.getBulkClaimEdiArchiveByEncounter(
      encounterId,
      body,
      requestId,
      userId
    )
  }

  async logFeedback(
    body: FeedbackRequest,
    requestId?: string,
    userId?: string
  ): Promise<{ message: string }> {
    // Check if organization exists
    try {
      await this.environment.dataService.getDocument(
        this.appConfigEntity.getEsIndex('organizations'),
        body.orgID,
        requestId,
        userId
      )
    } catch (error) {
      if (error instanceof NotFoundError) {
        // Re-throw with more specific message
        error.message = `Organization with ID ${body.orgID} not found`
      }
      throw error
    }

    // Check if claim exists
    try {
      await this.environment.dataService.getDocument(
        this.appConfigEntity.getEsIndex('claims'),
        body.claimId,
        requestId,
        userId
      )
    } catch (error) {
      if (error instanceof NotFoundError) {
        // Re-throw with more specific message
        error.message = `Claim with ID ${body.claimId} not found`
      }
      throw error
    }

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
    return { message: 'Feedback logged successfully' }
  }

  async getFilterOptions(
    request: ClaimDomain.ClaimFilterOptionsRequest,
    organizationIds: string[] | undefined,
    requestId?: string,
    userId?: string
  ): Promise<ClaimDomain.ClaimFilterOptionsResponse> {
    // Validate and possibly populate organization IDs if provided
    let validatedOrgIds: string[] | undefined
    if (organizationIds && organizationIds.length > 0) {
      validatedOrgIds = await validateOrgId(this.environment, organizationIds)
    }

    const { field, search, limit = 50 } = request
    const searchTerm = search?.trim() || ''

    // Special handling for patientName since it's a composite field
    if (field === 'patientName') {
      const options = await this.getPatientNameFilterOptions(
        searchTerm,
        limit,
        validatedOrgIds,
        requestId,
        userId
      )

      return { field: request.field, options }
    }

    // Special handling for denialCodes since it's a nested field
    if (field === 'denialCodes') {
      const options = await this.getDenialCodesFilterOptions(
        searchTerm,
        limit,
        validatedOrgIds,
        requestId,
        userId
      )

      return { field: request.field, options }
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
    if (validatedOrgIds && validatedOrgIds.length > 0) {
      query.query.bool.filter.push({
        terms: { organization_id: validatedOrgIds }
      })
    }

    const results = await this.environment.dataService.searchRawDocuments(
      this.appConfigEntity.getEsIndex('claims'),
      query,
      requestId,
      userId
    )

    // Extract unique values from aggregation results
    const buckets = results.aggregations?.unique_values?.buckets || []
    const options = buckets
      .map((bucket: any) => bucket.key)
      .filter((value: string) => value) // Remove empty values
      .sort()

    return { field: request.field, options }
  }

  // Helper Functions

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
      track_total_hits: true,
      _source: ES_FIELDS,
      query: { bool: { filter: [] } },
      sort: this.buildSort(sort)
    }

    // Always filter out claims without service_totals
    query.query.bool.filter.push({
      exists: { field: 'service_totals' }
    })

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
          // Treat both '(unknown)' and '' as the "no CARC code" sentinel —
          // the former comes from the KPI chart click, the latter from the
          // ClaimFlow filter picker.
          const UNKNOWN_CARC_SENTINELS = new Set(['(unknown)', ''])
          const unknownSelected = filter.values.some(code =>
            UNKNOWN_CARC_SENTINELS.has(code)
          )
          const regularCodes = filter.values.filter(
            code => !UNKNOWN_CARC_SENTINELS.has(code)
          )

          const codeQueries: any[] = []

          // Add queries for regular codes
          if (regularCodes.length > 0) {
            codeQueries.push(
              ...regularCodes.flatMap(code => [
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
            )
          }

          // Add query for missing/empty codes if "(unknown)" is selected
          if (unknownSelected) {
            codeQueries.push(
              {
                bool: {
                  must_not: {
                    exists: { field: 'services.adjustments.carc_code' }
                  }
                }
              },
              {
                term: {
                  'services.adjustments.carc_code': ''
                }
              }
            )
          }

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
      // For denial codes, use simple prefix search (no multi-word splitting)
      searchQueries.push({
        nested: {
          path: path,
          query: {
            wildcard: {
              [field]: {
                value: `${searchTerm.replace(/\s+/g, '')}*`, // Remove spaces for denial code search
                case_insensitive: true
              }
            }
          }
        }
      })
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

    const results = await this.environment.dataService.searchRawDocuments(
      this.appConfigEntity.getEsIndex('claims'),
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
                          order: { _key: 'asc' },
                          missing: '(unknown)'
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
                      order: { _key: 'asc' },
                      missing: '(unknown)'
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

    const results = await this.environment.dataService.searchRawDocuments(
      this.appConfigEntity.getEsIndex('claims'),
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

    // Combine both sets of codes, including "(unknown)" for empty CARC codes only
    const allCodes: string[] = [
      ...carcBuckets.map(bucket => bucket.key || '(unknown)'),
      ...rarcBuckets.filter(bucket => bucket.key).map(bucket => bucket.key)
    ]

    return allCodes.sort().slice(0, limit)
  }
}
