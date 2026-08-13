import { ContractDomain } from '@/library-common-resources/validators/domains/Contract'
import { Endpoint, getApiUrl } from '@/src/types/endpoints'
import RestServiceBase from './RestServiceBase'

/**
 * REST service for contracts-related API operations
 * Provides methods for retrieving and managing contract data
 */
export default class ContractsRestService extends RestServiceBase {
  /**
   * Retrieves a list of contracts
   * Now uses GET /contracts instead of POST /contracts/list
   */
  async getContracts(): Promise<ContractDomain.ContractsGetPaginatedResponse> {
    return this.get({
      endpoint: Endpoint.LIST_CONTRACTS,
      request: {},
      requestSchema: undefined,
      responseSchema:
        ContractDomain.validators.ContractsGetPaginatedResponseSchema
    })
  }

  /**
   * Retrieves a specific contract by ID (for loading into create/update form)
   */
  async getContractById(
    contractId: string
  ): Promise<ContractDomain.ContractDetailsGetResponse> {
    const response = await this.getContractDetails({ id: contractId })
    return response
  }

  /**
   * Retrieves details for a specific contract by ID
   */
  async getContractDetails(request: {
    id: string
  }): Promise<ContractDomain.ContractDetailsGetResponse> {
    return this.get({
      endpoint: Endpoint.GET_CONTRACT_DETAILS,
      request: {},
      requestSchema: undefined,
      responseSchema:
        ContractDomain.validators.ContractDetailsGetResponseSchema,
      tokens: { id: request.id }
    })
  }

  /**
   * Retrieves charges for a specific contract by ID
   */
  async getContractCharges(request: {
    id: string
  }): Promise<ContractDomain.ContractChargesListResponse> {
    return this.get({
      endpoint: Endpoint.GET_CONTRACT_CHARGES,
      request: {},
      requestSchema: undefined,
      responseSchema:
        ContractDomain.validators.ContractChargesListResponseSchema,
      tokens: { id: request.id }
    })
  }

  /**
   * Retrieves all charges across all contracts
   */
  async getAllCharges(): Promise<ContractDomain.ContractChargesListResponse> {
    return this.get({
      endpoint: Endpoint.GET_ALL_CHARGES,
      request: {},
      requestSchema: undefined,
      responseSchema:
        ContractDomain.validators.ContractChargesListResponseSchema
    })
  }

  // Note: getContractChargeFilterOptions removed - endpoint no longer exists in backend

  /**
   * Retrieves provisions for a specific contract by ID
   */
  async getContractProvisions(request: {
    id: string
  }): Promise<ContractDomain.ContractProvisionsListResponse> {
    return this.get({
      endpoint: Endpoint.GET_CONTRACT_PROVISIONS,
      request: {},
      requestSchema: undefined,
      responseSchema:
        ContractDomain.validators.ContractProvisionsListResponseSchema,
      tokens: { id: request.id }
    })
  }

  /**
   * Retrieves modifiers for a specific contract by ID
   */
  async getContractModifiers(request: {
    id: string
  }): Promise<ContractDomain.ContractModifiersListResponse> {
    return this.get({
      endpoint: Endpoint.GET_CONTRACT_MODIFIERS,
      request: {},
      requestSchema: undefined,
      responseSchema:
        ContractDomain.validators.ContractModifiersListResponseSchema,
      tokens: { id: request.id }
    })
  }

  /**
   * Retrieves a list of payers
   */
  async getPayers(
    request: ContractDomain.PayersGetRequest = {}
  ): Promise<ContractDomain.PayersGetPaginatedResponse> {
    return this.post({
      endpoint: Endpoint.LIST_CONTRACT_PAYERS,
      request,
      requestSchema: ContractDomain.validators.PayersGetRequestSchema,
      responseSchema: ContractDomain.validators.PayersGetPaginatedResponseSchema
    })
  }

  /**
   * Retrieves the contract template CSV content
   */
  async getContractTemplate(): Promise<ContractDomain.ContractTemplateGetResponse> {
    return this.get({
      endpoint: Endpoint.GET_CONTRACT_TEMPLATE,
      request: {},
      requestSchema: undefined, // No request schema needed for empty request
      responseSchema:
        ContractDomain.validators.ContractTemplateGetResponseSchema
    })
  }

  /**
   * Uploads a contract file via the AI agent endpoint
   * Returns the upload result with fileId for progress tracking
   */
  async uploadContractAgent(
    file: File
  ): Promise<ContractDomain.ContractUploadResponse> {
    const formData = new FormData()
    formData.append('file', file)

    // Get the full API URL
    const fullUrl = getApiUrl(Endpoint.UPLOAD_CONTRACT_AGENT)

    // Use axios instance directly for file upload with FormData
    const axiosInstance = this._getAxiosInstance()
    const response = await axiosInstance({
      method: 'post',
      url: fullUrl,
      data: formData,
      withCredentials: true
    })

    // Validate the response using the proper schema from common resources
    const validatedData =
      ContractDomain.validators.ContractUploadResponseSchema.parse(
        response.data
      )

    return validatedData
  }
}
