import { getExceptionMessage } from '@/library-common-resources/errors/exceptions'
import { CommonDomain } from '@/library-common-resources/validators/domains/Common'
import { BaseEnvironment } from '@/src/environment/BaseEnvironment'

/**
 * DataService provides interface for interacting with service-ai-data via the API Gateway.
 */
export class DataService extends BaseEnvironment {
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
   * Search documents.
   */
  async searchRawDocuments(
    index: string,
    requestBody: any,
    requestid?: string,
    userid?: string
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

      // Ensure each hit has an 'id' field in its _source
      data.hits.hits.forEach(hit => {
        if (hit._id && !hit._source.id) {
          hit._source.id = hit._id
        }
      })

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
   * Search documents (alias for searchRawDocuments to match library interface).
   */
  async searchDocuments(
    index: string,
    requestBody: any,
    requestid?: string,
    userid?: string
  ): Promise<CommonDomain.EsSearchResults> {
    return await this.searchRawDocuments(index, requestBody, requestid, userid)
  }

  /**
   * Delete a document by ID.
   */
  async deleteDocument(
    index: string,
    docId: string,
    requestId?: string,
    userId?: string
  ): Promise<{ message: string }> {
    const url = `${this.appConfig.apiGatewayUrl}/data/api/v1/data/indices/${index}/${docId}`

    try {
      const response = await this.environment.fetchClient.delete(url)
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
}
