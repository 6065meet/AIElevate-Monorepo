import { ContractDomain } from '@/library-common-resources/validators/domains/Contract'
import { Endpoint, getApiUrl } from '@/src/types/endpoints'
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
  ): Promise<ContractDomain.ContractsGetPaginatedResponse> {
    return this.post({
      endpoint: Endpoint.LIST_CONTRACTS,
      request,
      requestSchema: ContractDomain.validators.ContractsGetRequestSchema,
      responseSchema:
        ContractDomain.validators.ContractsGetPaginatedResponseSchema
    })
  }

  /**
   * Retrieves a specific contract by ID (for loading into create/update form)
   */
  async getContractById(contractId: string): Promise<ContractDomain.Contract> {
    const response = await this.getContractDetails({ id: contractId })
    return response
  }

  /**
   * Retrieves details for a specific contract by ID
   */
  async getContractDetails(
    request: ContractDomain.ContractDetailsGetRequest
  ): Promise<ContractDomain.ContractDetailsGetResponse> {
    return this.get({
      endpoint: Endpoint.GET_CONTRACT_DETAILS,
      request,
      requestSchema: ContractDomain.validators.ContractDetailsGetRequestSchema,
      responseSchema:
        ContractDomain.validators.ContractDetailsGetResponseSchema,
      tokens: { id: request.id }
    })
  }

  /**
   * Retrieves charges for a specific contract by ID
   */
  async getContractCharges(
    request: ContractDomain.ContractChargesListRequest & { id: string }
  ): Promise<ContractDomain.ContractChargesListResponse> {
    const { id, ...body } = request
    return this.post({
      endpoint: Endpoint.GET_CONTRACT_CHARGES,
      request: body,
      requestSchema: ContractDomain.validators.ContractChargesListRequestSchema,
      responseSchema:
        ContractDomain.validators.ContractChargesListResponseSchema,
      tokens: { id }
    })
  }

  /**
   * Retrieves filter options for contract charges
   */
  async getContractChargeFilterOptions(
    request: ContractDomain.ContractChargeFilterOptionsRequest & {
      id: string
    }
  ): Promise<ContractDomain.ContractChargeFilterOptionsResponse> {
    const { id, ...body } = request
    return this.post({
      endpoint: Endpoint.GET_CONTRACT_CHARGE_FILTER_OPTIONS,
      request: body,
      requestSchema:
        ContractDomain.validators.ContractChargeFilterOptionsRequestSchema,
      responseSchema:
        ContractDomain.validators.ContractChargeFilterOptionsResponseSchema,
      tokens: { id }
    })
  }

  /**
   * Retrieves provisions for a specific contract by ID
   */
  async getContractProvisions(
    request: ContractDomain.ContractProvisionsListRequest & { id: string }
  ): Promise<ContractDomain.ContractProvisionsListResponse> {
    const { id, ...body } = request
    return this.post({
      endpoint: Endpoint.GET_CONTRACT_PROVISIONS,
      request: body,
      requestSchema:
        ContractDomain.validators.ContractProvisionsListRequestSchema,
      responseSchema:
        ContractDomain.validators.ContractProvisionsListResponseSchema,
      tokens: { id }
    })
  }

  /**
   * Retrieves modifiers for a specific contract by ID
   */
  async getContractModifiers(
    request: ContractDomain.ContractModifiersListRequest & { id: string }
  ): Promise<ContractDomain.ContractModifiersListResponse> {
    const { id, ...body } = request
    return this.post({
      endpoint: Endpoint.GET_CONTRACT_MODIFIERS,
      request: body,
      requestSchema:
        ContractDomain.validators.ContractModifiersListRequestSchema,
      responseSchema:
        ContractDomain.validators.ContractModifiersListResponseSchema,
      tokens: { id }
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
   * Creates a new contract and returns contract ID with upload URL
   */
  async createContract(
    request: ContractDomain.ContractCreateRequest
  ): Promise<ContractDomain.ContractCreateResponse> {
    return this.post({
      endpoint: Endpoint.CREATE_CONTRACT,
      request,
      requestSchema: ContractDomain.validators.ContractCreateRequestSchema,
      responseSchema: ContractDomain.validators.ContractCreateResponseSchema
    })
  }

  /**
   * Updates an existing contract with new details
   */
  async updateContract(
    contractId: string,
    request: ContractDomain.ContractPatchRequest
  ): Promise<ContractDomain.ContractPatchResponse> {
    return this.patch({
      endpoint: Endpoint.UPDATE_CONTRACT,
      request,
      requestSchema: ContractDomain.validators.ContractPatchRequestSchema,
      responseSchema: ContractDomain.validators.ContractPatchResponseSchema,
      tokens: { id: contractId }
    })
  }

  /**
   * Uploads a contract file using the uploadUrl from contract creation
   */
  async uploadContract(
    uploadUrl: string,
    file: File
  ): Promise<ContractDomain.ContractUploadResponse> {
    const formData = new FormData()
    formData.append('file', file)

    // Get the full API URL by appending the relative uploadUrl to the base URL
    const fullUrl = getApiUrl(uploadUrl as Endpoint)

    // Use axios instance directly for file upload with FormData
    const axiosInstance = this._getAxiosInstance()
    const response = await axiosInstance({
      method: 'put',
      url: fullUrl,
      data: formData,
      withCredentials: true
    })

    // Validate response
    const parsedResponse =
      ContractDomain.validators.ContractUploadResponseSchema.safeParse(
        response.data
      )

    if (!parsedResponse.success) {
      throw new Error(
        `Failed to parse upload contract response: ${JSON.stringify(parsedResponse.error)}`
      )
    }

    return parsedResponse.data
  }
}
