import { ContractDomain } from '@/library-common-resources/validators/domains/Contract'
import { Endpoint } from '@/src/types/endpoints'
import { ContractDomainLocal } from '@/src/validators/domains/Contract'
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

  /**
   * Retrieves a list of payers
   */
  async getPayers(
    request: ContractDomainLocal.PayersGetRequest
  ): Promise<ContractDomainLocal.PayersGetResponse> {
    return this.get({
      endpoint: Endpoint.GET_CONTRACT_PAYERS,
      request,
      requestSchema: ContractDomainLocal.validators.PayersGetRequestSchema,
      responseSchema: ContractDomainLocal.validators.PayersGetResponseSchema
    })
  }
}
