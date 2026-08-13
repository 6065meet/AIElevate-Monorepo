import axios from 'axios'
import { CommonDomain } from '@/library-common-resources/validators/domains/Common'
import { ContractDomain } from '@/library-common-resources/validators/domains/Contract'
import { Endpoint, getApiUrl } from '@/src/types/endpoints'
import RestServiceBase from './RestServiceBase'

/**
 * REST service for contracts-related API operations
 * Provides methods for retrieving and managing contract data
 */
export default class ContractsRestService extends RestServiceBase {
  /**
   * Retrieves a list of contracts with optional query parameters for filtering and sorting
   * Now uses GET /contracts with list params query string format
   *
   * @param queryParams - Optional URLSearchParams for filtering, sorting, and pagination
   */
  async getContracts(
    queryParams?: URLSearchParams
  ): Promise<ContractDomain.ContractsGetResponse> {
    return this.get({
      endpoint: Endpoint.LIST_CONTRACTS,
      request: {},
      requestSchema: undefined,
      responseSchema: ContractDomain.validators.ContractsGetResponseSchema,
      queryParams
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
   * Now supports optional query parameters for filtering, sorting, and pagination
   */
  async getContractCharges(
    request: {
      id: string
    },
    queryParams?: URLSearchParams
  ): Promise<ContractDomain.ContractStandardChargesGetResponse> {
    return this.get({
      endpoint: Endpoint.GET_CONTRACT_CHARGES,
      request: {},
      requestSchema: undefined,
      responseSchema:
        ContractDomain.validators.ContractStandardChargesGetResponseSchema,
      tokens: { id: request.id },
      queryParams
    })
  }

  /**
   * Retrieves all charges across all contracts
   * Now supports optional query parameters for filtering, sorting, and pagination
   */
  async getAllCharges(
    queryParams?: URLSearchParams
  ): Promise<ContractDomain.ContractStandardChargesGetResponse> {
    return this.get({
      endpoint: Endpoint.GET_ALL_CHARGES,
      request: {},
      requestSchema: undefined,
      responseSchema:
        ContractDomain.validators.ContractStandardChargesGetResponseSchema,
      queryParams
    })
  }

  // Note: getContractChargeFilterOptions removed - endpoint no longer exists in backend

  /**
   * Retrieves provisions for a specific contract by ID
   * Now supports optional query parameters for filtering, sorting, and pagination
   */
  async getContractProvisions(
    request: {
      id: string
    },
    queryParams?: URLSearchParams
  ): Promise<ContractDomain.ContractProvisionsGetResponse> {
    return this.get({
      endpoint: Endpoint.GET_CONTRACT_PROVISIONS,
      request: {},
      requestSchema: undefined,
      responseSchema:
        ContractDomain.validators.ContractProvisionsGetResponseSchema,
      tokens: { id: request.id },
      queryParams
    })
  }

  /**
   * Retrieves modifiers for a specific contract by ID
   * Now supports optional query parameters for filtering, sorting, and pagination
   */
  async getContractModifiers(
    request: {
      id: string
    },
    queryParams?: URLSearchParams
  ): Promise<ContractDomain.ContractModifiersGetResponse> {
    return this.get({
      endpoint: Endpoint.GET_CONTRACT_MODIFIERS,
      request: {},
      requestSchema: undefined,
      responseSchema:
        ContractDomain.validators.ContractModifiersGetResponseSchema,
      tokens: { id: request.id },
      queryParams
    })
  }

  /**
   * Retrieves distinct field values for contract modifiers
   * @param request - Contract ID
   * @param queryParams - Query parameters (field, search, size)
   */
  async getContractModifiersDistinctValues(
    request: { id: string },
    queryParams: URLSearchParams
  ): Promise<CommonDomain.DistinctFieldValuesResponse> {
    try {
      return await this.get({
        endpoint: Endpoint.GET_CONTRACT_MODIFIERS_DISTINCT_VALUES,
        request: {},
        requestSchema: undefined,
        responseSchema:
          CommonDomain.validators.DistinctFieldValuesResponseSchema,
        tokens: { id: request.id },
        queryParams
      })
    } catch (error) {
      // Return empty array on 404 to handle missing contracts gracefully
      if (axios.isAxiosError(error) && error.response?.status === 404) {
        return { values: [] }
      }
      throw error
    }
  }

  /**
   * Retrieves distinct field values for contract provisions
   * @param request - Contract ID
   * @param queryParams - Query parameters (field, search, size)
   */
  async getContractProvisionsDistinctValues(
    request: { id: string },
    queryParams: URLSearchParams
  ): Promise<CommonDomain.DistinctFieldValuesResponse> {
    try {
      return await this.get({
        endpoint: Endpoint.GET_CONTRACT_PROVISIONS_DISTINCT_VALUES,
        request: {},
        requestSchema: undefined,
        responseSchema:
          CommonDomain.validators.DistinctFieldValuesResponseSchema,
        tokens: { id: request.id },
        queryParams
      })
    } catch (error) {
      // Return empty array on 404 to handle missing contracts gracefully
      if (axios.isAxiosError(error) && error.response?.status === 404) {
        return { values: [] }
      }
      throw error
    }
  }

  /**
   * Retrieves a list of payers
   */
  async getPayers(): Promise<ContractDomain.PayersGetResponse> {
    return this.get({
      endpoint: Endpoint.LIST_CONTRACT_PAYERS,
      request: {},
      requestSchema: undefined,
      responseSchema: ContractDomain.validators.PayersGetResponseSchema
    })
  }

  /**
   * Retrieves distinct field values for contract charges
   * @param request - Contract ID (optional, omit for all contracts)
   * @param queryParams - Query parameters (field, search, size)
   */
  async getContractChargesDistinctValues(
    request: { id?: string },
    queryParams: URLSearchParams
  ): Promise<CommonDomain.DistinctFieldValuesResponse> {
    const endpoint = request.id
      ? Endpoint.GET_CONTRACT_CHARGES_DISTINCT_VALUES
      : Endpoint.GET_ALL_CHARGES_DISTINCT_VALUES

    try {
      return await this.get({
        endpoint,
        request: {},
        requestSchema: undefined,
        responseSchema:
          CommonDomain.validators.DistinctFieldValuesResponseSchema,
        tokens: request.id ? { id: request.id } : undefined,
        queryParams
      })
    } catch (error) {
      // Return empty array on 404 to handle missing contracts gracefully
      if (axios.isAxiosError(error) && error.response?.status === 404) {
        return { values: [] }
      }
      throw error
    }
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

  /**
   * Deletes a standard charge by ID
   * @param chargeId - The unique identifier of the charge to delete
   * @returns Confirmation message
   */
  async deleteStandardCharge(
    chargeId: string
  ): Promise<ContractDomain.ContractStandardChargeDeleteResponse> {
    return this.delete({
      endpoint: Endpoint.DELETE_STANDARD_CHARGE,
      request: {},
      requestSchema: undefined,
      responseSchema:
        ContractDomain.validators.ContractStandardChargeDeleteResponseSchema,
      tokens: { chargeId }
    })
  }
}
