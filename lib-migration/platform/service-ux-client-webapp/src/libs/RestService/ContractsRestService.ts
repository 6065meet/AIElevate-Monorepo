import { ContractDomain } from '@/library-common-resources/validators/domains/Contract'
import { Endpoint } from '@/src/types/endpoints'
import RestServiceBase from './RestServiceBase'

/**
 * REST service for contracts-related API operations
 * Provides methods for retrieving and managing contract data
 */
export default class ContractsRestService extends RestServiceBase {
  /**
   * Retrieves a list of contracts based on the provided request criteria
   */
  async getContracts(
    request: ContractDomain.ContractsGetRequest
  ): Promise<ContractDomain.ContractsGetResponse> {
    return this.get({
      endpoint: Endpoint.GET_CONTRACTS,
      request,
      requestSchema: ContractDomain.validators.ContractsGetRequestSchema,
      responseSchema: ContractDomain.validators.ContractsGetResponseSchema
    })
  }
}
