import type { AkvKey } from '@/library-common-resources/constants'
import { getExceptionMessage } from '@/library-common-resources/errors/exceptions'
import { SearchResults } from '@/library-common-resources/utils/parsers/SearchResults'
import { CommonDomain } from '@/library-common-resources/validators/domains/Common'
import { ListParamsSearchResults } from '@/library-common-resources/validators/domains/Common/entities/listParams/ListParamsSearchResults'
import type { EsQuery } from '@/library-common-resources/validators/domains/Common/entities/listParams/ListParamsToEsQuery'
import { ListParamsToEsQuery } from '@/library-common-resources/validators/domains/Common/entities/listParams/ListParamsToEsQuery'
import type { UserDomain } from '@/library-common-resources/validators/domains/User'
import { BaseEnvironment } from '@/src/environment/BaseEnvironment'
import type { DocIdsPayload, DocumentUpdateArray } from '../types/data-service'

/**
 * Wraps gateway-backed data and workflow API calls used throughout the webapp.
 */
export class DataService extends BaseEnvironment {
  /**
   * Public API Methods
   */

  /**
   * Get a document by ID.
   */
  async getDocument(
    index: string,
    docId: string,
    requestId?: string,
    userId?: string
  ): Promise<any> {
    const url = `${this.appConfig.apiGatewayUrl}/data/api/v1/data/indices/${index}/docs/${docId}`
    try {
      const response = await this.environment.fetchClient.get(url)
      return response.data
    } catch (error) {
      this.logger.error({
        message: 'Gateway call failed while getting document',
        requestId: requestId || 'unknown',
        userId: userId || 'unknown',
        metadata: {
          error: getExceptionMessage(error)
        }
      })
      throw error
    }
  }

  /**
   * Fetch a single document's `_source` by Elasticsearch `_id`, constrained to
   * the given organization scope filters. Returns `null` when no in-scope
   * document matches the id (i.e. the document doesn't exist or belongs to an
   * organization outside the caller's accessible set).
   *
   * Use this for by-id reads that must respect the organization scope; plain
   * `getDocument` bypasses any query-level filter and would leak across orgs.
   */
  async getScopedDocumentSource(
    index: string,
    docId: string,
    scopeFilters: EsQuery[],
    requestId?: string,
    userId?: string
  ): Promise<Record<string, unknown> | null> {
    const rawResults = await this.searchRawDocuments(
      index,
      {
        size: 1,
        query: {
          bool: { filter: [{ ids: { values: [docId] } }, ...scopeFilters] }
        }
      },
      requestId,
      userId
    )

    return rawResults.hits.hits[0]?._source ?? null
  }

  /**
   * Get multiple documents.
   */
  async getDocuments(
    index: string,
    size?: number,
    requestid?: string,
    userid?: string
  ): Promise<any> {
    let url = `${this.appConfig.apiGatewayUrl}/data/api/v1/data/indices/${index}/docs`
    try {
      if (size !== undefined) {
        url += `?size=${size}`
      }

      const response = await this.environment.fetchClient.get(url)
      return response.data
    } catch (error) {
      this.logger.error({
        message: 'Gateway call failed while getting documents',
        requestId: requestid || 'unknown',
        userId: userid || 'unknown',
        metadata: {
          error: getExceptionMessage(error)
        }
      })
      throw error
    }
  }

  /**
   * Search documents.
   * Prefer using searchDocuments if you need wrapped SearchResults.
   */
  async searchRawDocuments(
    index: string,
    requestBody: any,
    requestid?: string,
    userid?: string,
    options?: {
      populateSourceId?: boolean
    }
  ): Promise<CommonDomain.EsSearchResults> {
    const url = `${this.appConfig.apiGatewayUrl}/data/api/v1/data/indices/${index}/search`

    try {
      const response = await this.environment.fetchClient.post(
        url,
        JSON.stringify(requestBody),
        {
          headers: { 'Content-Type': 'application/json' }
        }
      )

      const data = CommonDomain.validators.EsSearchResultsSchema.parse(
        response.data
      )

      if (options?.populateSourceId ?? true) {
        // Ensure each hit has an 'id' field in its _source
        data.hits.hits.forEach(hit => {
          if (hit._id && !hit._source.id) {
            hit._source.id = hit._id
          }
        })
      }

      return data
    } catch (error) {
      this.logger.error({
        message: 'Gateway call failed while searching documents',
        requestId: requestid || 'unknown',
        userId: userid || 'unknown',
        metadata: {
          error: getExceptionMessage(error)
        }
      })
      throw error
    }
  }

  /**
   * Search documents and return wrapped SearchResults
   */
  async searchDocuments(
    index: string,
    requestBody: any,
    requestid?: string,
    userid?: string
  ): Promise<SearchResults> {
    const searchResultsRow = await this.searchRawDocuments(
      index,
      requestBody,
      requestid,
      userid
    )

    return new SearchResults(searchResultsRow)
  }

  /**
   * Search documents using list params (offset or cursor pagination + sort + filter).
   */
  async searchDocumentsByListParams<
    TListParams extends
      | CommonDomain.OffsetPaginationListParams
      | CommonDomain.CursorPaginationListParams
  >(
    index: string,
    listParams: TListParams,
    userContext: UserDomain.UserContext,
    options?: {
      scopeFilters?: EsQuery[]
      trackTotalHits?: boolean | number
    }
  ): Promise<ListParamsSearchResults> {
    // extractAll attaches any computed runtime_mappings (e.g. the combined
    // patient name) from the list params field metadata, and ANDs any
    // server-injected scope filters (e.g. the organization access constraint).
    const esQuery = ListParamsToEsQuery.extractAll(listParams, {
      scopeFilters: options?.scopeFilters,
      trackTotalHits: options?.trackTotalHits
    })

    try {
      const searchResults = await this.searchDocuments(
        index,
        esQuery,
        userContext.requestId,
        userContext.userId
      )

      return new ListParamsSearchResults(
        searchResults.getRawResults(),
        listParams,
        { executedEsQuery: esQuery }
      )
    } catch (error) {
      this.logger.error({
        message: 'Failed to search documents with list params',
        requestId: userContext.requestId || 'unknown',
        userId: userContext.userId || 'unknown',
        metadata: {
          error: getExceptionMessage(error)
        }
      })
      throw error
    }
  }

  /**
   * Create a new document.
   */
  async createDocument(
    index: string,
    requestBody: any,
    requestId?: string,
    userId?: string
  ): Promise<CommonDomain.EsCreateDocumentResponse> {
    const url = `${this.appConfig.apiGatewayUrl}/data/api/v1/data/indices/${index}`
    try {
      // Wrap the request body in "document_body"
      const wrappedBody = { document_body: requestBody }

      const response = await this.environment.fetchClient.post(
        url,
        wrappedBody,
        {
          headers: { 'Content-Type': 'application/json' }
        }
      )

      return CommonDomain.validators.EsCreateDocumentResponseSchema.parse(
        response.data
      )
    } catch (error) {
      this.logger.error({
        message: 'Gateway call failed while creating document',
        requestId: requestId || 'unknown',
        userId: userId || 'unknown',
        metadata: {
          error: getExceptionMessage(error)
        }
      })
      throw error
    }
  }

  /**
   * Create or update a document by ID.
   */
  async createOrUpdateDocument(
    index: string,
    docId: string,
    requestBody: any,
    requestid?: string,
    userid?: string
  ): Promise<CommonDomain.ServiceAiDataCreateOrUpdateResponse> {
    const url = `${this.appConfig.apiGatewayUrl}/data/api/v1/data/indices/${index}/${docId}`

    try {
      const response = await this.environment.fetchClient.put(
        url,
        JSON.stringify(requestBody),
        {
          headers: { 'Content-Type': 'application/json' }
        }
      )
      return response.data
    } catch (error) {
      this.logger.error({
        message: 'Gateway call failed while creating/updating document',
        requestId: requestid || 'unknown',
        userId: userid || 'unknown',
        metadata: {
          error: getExceptionMessage(error)
        }
      })
      throw error
    }
  }

  /**
   * Delete a document by ID.
   */
  async deleteDocument(
    index: string,
    docId: string,
    requestId?: string,
    userId?: string
  ): Promise<CommonDomain.ServiceAiDataDeleteResponse> {
    const encodeddocId = encodeURIComponent(docId)
    const url = `${this.appConfig.apiGatewayUrl}/data/api/v1/data/indices/${index}/${encodeddocId}`
    try {
      const response = await this.environment.fetchClient.delete(url, {
        headers: { 'Content-Type': 'application/json' }
      })
      return response.data
    } catch (error) {
      this.logger.error({
        message: 'Gateway call failed while deleting document',
        requestId: requestId || 'unknown',
        userId: userId || 'unknown',
        metadata: {
          error: getExceptionMessage(error)
        }
      })

      throw error
    }
  }

  /**
   * Update multiple documents in bulk.
   */
  async bulkPutDocuments(
    index: string,
    requestBody: DocumentUpdateArray,
    requestid?: string,
    userid?: string
  ): Promise<any> {
    const url = `${this.appConfig.apiGatewayUrl}/data/api/v1/data/indices/${index}/docs/bulk`

    try {
      const response = await this.environment.fetchClient.put(
        url,
        JSON.stringify(requestBody),
        {
          headers: { 'Content-Type': 'application/json' }
        }
      )
      return response.data
    } catch (error) {
      this.logger.error({
        message: 'Gateway call failed while updating documents',
        requestId: requestid,
        userId: userid,
        metadata: {
          error: getExceptionMessage(error)
        }
      })
      throw error
    }
  }

  /**
   * Update multiple documents with a query.
   */
  async updateByQueryDocuments(
    index: string,
    requestBody: any,
    requestid?: string,
    userid?: string
  ): Promise<CommonDomain.UpdateByQueryResponse> {
    const url = `${this.appConfig.apiGatewayUrl}/data/api/v1/data/indices/${index}/docs/update-by-query`

    try {
      const response = await this.environment.fetchClient.post(
        url,
        JSON.stringify(requestBody),
        {
          headers: { 'Content-Type': 'application/json' }
        }
      )

      return CommonDomain.validators.UpdateByQueryResponseSchema.parse(
        response.data
      )
    } catch (error) {
      this.logger.error({
        message: 'Gateway call failed while updating documents',
        requestId: requestid,
        userId: userid,
        metadata: {
          error: getExceptionMessage(error)
        }
      })
      throw error
    }
  }

  /**
   * Delete multiple documents in bulk.
   */
  async bulkDeleteDocuments(
    index: string,
    requestBody: DocIdsPayload,
    requestid?: string,
    userid?: string
  ): Promise<CommonDomain.ServiceAiDataDeleteBulkResponse> {
    const url = `${this.appConfig.apiGatewayUrl}/data/api/v1/data/indices/${index}/docs/bulk`
    const headers = {
      'Content-Type': 'application/json',
      Accept: 'application/json'
    }

    try {
      const response = await this.environment.fetchClient.delete(
        url,
        requestBody,
        {
          headers
        }
      )
      return CommonDomain.validators.ServiceAiDataDeleteBulkResponseSchema.parse(
        response.data
      )
    } catch (error) {
      this.logger.error({
        message: 'Gateway call failed while deleting documents',
        requestId: requestid,
        userId: userid,
        metadata: {
          error: getExceptionMessage(error)
        }
      })
      throw error
    }
  }

  /**
   * Delete multiple documents with a query.
   */
  async deleteByQueryDocuments(
    index: string,
    requestBody: any,
    requestid?: string,
    userid?: string
  ): Promise<CommonDomain.DeleteByQueryResponse> {
    const url = `${this.appConfig.apiGatewayUrl}/data/api/v1/data/indices/${index}/docs/delete-by-query`

    try {
      const response = await this.environment.fetchClient.post(
        url,
        JSON.stringify(requestBody),
        {
          headers: { 'Content-Type': 'application/json' }
        }
      )

      return CommonDomain.validators.DeleteByQueryResponseSchema.parse(
        response.data
      )
    } catch (error) {
      this.logger.error({
        message: 'Gateway call failed while deleting documents',
        requestId: requestid,
        userId: userid,
        metadata: {
          error: getExceptionMessage(error)
        }
      })
      throw error
    }
  }

  /**
   * Trigger claim service cleanup for all artifacts tied to a deleted organization.
   */
  async deleteOrganizationClaimArtifacts(
    orgId: string,
    requestId?: string,
    userId?: string
  ): Promise<void> {
    const encodedOrgId = encodeURIComponent(orgId)
    const url = `${this.appConfig.apiGatewayUrl}/claim/api/v1/organizations/${encodedOrgId}`

    try {
      await this.environment.fetchClient.delete(url)
    } catch (error) {
      this.logger.error({
        message:
          'Gateway call failed while deleting organization claim artifacts',
        requestId: requestId || 'unknown',
        userId: userId || 'unknown',
        metadata: {
          orgId,
          error: getExceptionMessage(error)
        }
      })
      throw error
    }
  }

  /**
   * Set a key-value pair in the AKV store.
   */
  async setKeyValue(
    key: AkvKey,
    value: string,
    requestId?: string,
    userId?: string
  ): Promise<{ message: string }> {
    const url = `${this.appConfig.apiGatewayUrl}/data/api/v1/akv`
    try {
      const requestBody = { key, value }

      const response = await this.environment.fetchClient.post(
        url,
        JSON.stringify(requestBody),
        {
          headers: { 'Content-Type': 'application/json' }
        }
      )
      return response.data
    } catch (error) {
      this.logger.error({
        message: 'Gateway call failed while setting key-value pair',
        requestId: requestId || 'unknown',
        userId: userId || 'unknown',
        metadata: {
          error: getExceptionMessage(error)
        }
      })
      throw error
    }
  }

  /**
   * Get a key-value pair from the AKV store.
   */
  async getKeyValue(
    key: AkvKey,
    requestId?: string,
    userId?: string
  ): Promise<{ key: string; value: string }> {
    const encodedKey = encodeURIComponent(key)
    const url = `${this.appConfig.apiGatewayUrl}/data/api/v1/akv/${encodedKey}?use_cache=false`

    try {
      const response = await this.environment.fetchClient.get(url)
      return response.data
    } catch (error) {
      this.logger.error({
        message: 'Gateway call failed while getting key-value pair',
        requestId: requestId || 'unknown',
        userId: userId || 'unknown',
        metadata: {
          error: getExceptionMessage(error)
        }
      })
      throw error
    }
  }

  /**
   * POST /workflow/api/v1/workflows/compute/chargemaster
   * Request body: { query: string, params: { csv_filename: string } }
   * Returns: any
   */
  async chargemasterProcessing(
    csvFilename: string,
    contractId: string,
    payerId: string,
    payerName: string,
    fileId: string,
    requestId?: string,
    userId?: string
  ): Promise<any> {
    const url = `${this.appConfig.apiGatewayUrl}/workflow/api/v1/workflows/compute/chargemaster`

    try {
      this.logger.info({
        message: 'Triggering chargemaster workflow processing',
        requestId: requestId || 'unknown',
        userId: userId || 'unknown',
        metadata: {
          fileId,
          csvFilename,
          url
        }
      })

      // query is hardcoded for now since required but not needed from us.
      const requestBody = {
        query: '',
        params: {
          csv_filename: csvFilename,
          contract_id: contractId,
          payer_id: payerId,
          payer_name: payerName
        }
      }

      const response = await this.environment.fetchClient.post(
        url,
        JSON.stringify(requestBody),
        {
          headers: { 'Content-Type': 'application/json' }
        }
      )

      this.logger.info({
        message: 'Successfully triggered chargemaster workflow',
        requestId: requestId || 'unknown',
        userId: userId || 'unknown',
        metadata: {
          fileId,
          csvFilename
        }
      })

      return response.data
    } catch (error) {
      this.logger.error({
        message: 'Gateway call failed while triggering chargemaster workflow',
        requestId: requestId || 'unknown',
        userId: userId || 'unknown',
        metadata: {
          fileId,
          csvFilename: csvFilename,
          error: getExceptionMessage(error),
          url
        }
      })
      throw error
    }
  }
}
