import axios from 'axios'
import { z } from 'zod'
import { ensureValue } from '@/library-common-resources/utils/guards/ensureValue'
import { ClaimDomain } from '@/library-common-resources/validators/domains/Claim'
import { CommonDomain } from '@/library-common-resources/validators/domains/Common'
import {
  buildListParamsQuery,
  createListParamsFieldMapping
} from '@/library-common-resources/validators/domains/Common/entities/listParams'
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

  /**
   * Retrieves a single charge by ID
   * @param chargeId - Charge ID to fetch
   * @param contractId - Contract ID (optional - if not provided, searches all charges)
   * @returns The charge if found, undefined otherwise
   */
  async getChargeById(
    chargeId: string,
    contractId?: string | null
  ): Promise<ContractDomain.ContractStandardCharge | undefined> {
    // Use buildListParamsQuery helper to construct the filter
    const queryParams = buildListParamsQuery({
      startRow: 0,
      pageSize: 1,
      selectedFilters: {
        id: [chargeId]
      },
      // Create 1:1 field mapping for 'id'
      fieldMapping: createListParamsFieldMapping({
        id: { columnId: 'id' }
      })
    })

    let response: ContractDomain.ContractStandardChargesGetResponse

    if (contractId) {
      response = await this.getContractCharges({ id: contractId }, queryParams)
    } else {
      response = await this.getAllCharges(queryParams)
    }

    // Return the first charge (should be the only one)
    return response.data[0]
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
   * Creates a new contract provision
   * @param data - The provision data to create (excludes id, includes contract_id)
   * @returns The created provision with assigned id
   */
  async createContractProvision(
    data: Omit<ContractDomain.ContractProvision, 'id'>
  ): Promise<ContractDomain.ContractProvision> {
    return this.post({
      endpoint: Endpoint.POST_CONTRACT_PROVISION,
      request: data,
      requestSchema:
        ContractDomain.validators.ContractProvisionPostRequestSchema,
      responseSchema: ContractDomain.validators.ContractProvisionSchema
    })
  }

  /**
   * Updates an existing contract provision
   * @param provisionId - The ID of the provision to update
   * @param data - The provision data to update (partial)
   * @returns The updated provision
   */
  async updateContractProvision(
    provisionId: string,
    data: ContractDomain.ContractProvisionPutRequest
  ): Promise<ContractDomain.ContractProvision> {
    return this.put({
      endpoint: Endpoint.PUT_CONTRACT_PROVISION,
      request: data,
      requestSchema:
        ContractDomain.validators.ContractProvisionPutRequestSchema,
      responseSchema: ContractDomain.validators.ContractProvisionSchema,
      tokens: { provisionId }
    })
  }

  /**
   * Deletes a contract provision
   * @param provisionId - The ID of the provision to delete
   * @returns Deletion confirmation message
   */
  async deleteContractProvision(
    provisionId: string
  ): Promise<ContractDomain.ContractProvisionDeleteResponse> {
    return this.delete({
      endpoint: Endpoint.DELETE_CONTRACT_PROVISION,
      request: {},
      requestSchema: undefined,
      responseSchema:
        ContractDomain.validators.ContractProvisionDeleteResponseSchema,
      tokens: { provisionId }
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
   * Creates a new contract modifier
   * @param data - The modifier data to create (excludes id, includes contract_id)
   * @returns The created modifier with assigned id
   */
  async createContractModifier(
    data: Omit<ContractDomain.ContractModifier, 'id'>
  ): Promise<ContractDomain.ContractModifier> {
    return this.post({
      endpoint: Endpoint.POST_CONTRACT_MODIFIER,
      request: data,
      requestSchema:
        ContractDomain.validators.ContractModifierPostRequestSchema,
      responseSchema: ContractDomain.validators.ContractModifierSchema
    })
  }

  /**
   * Updates an existing contract modifier
   * @param modifierId - The ID of the modifier to update
   * @param data - The modifier data to update (partial)
   * @returns The updated modifier
   */
  async updateContractModifier(
    modifierId: string,
    data: ContractDomain.ContractModifierPutRequest
  ): Promise<ContractDomain.ContractModifier> {
    return this.put({
      endpoint: Endpoint.PUT_CONTRACT_MODIFIER,
      request: data,
      requestSchema: ContractDomain.validators.ContractModifierPutRequestSchema,
      responseSchema: ContractDomain.validators.ContractModifierSchema,
      tokens: { modifierId }
    })
  }

  /**
   * Deletes a contract modifier
   * @param modifierId - The ID of the modifier to delete
   * @returns Deletion confirmation message
   */
  async deleteContractModifier(
    modifierId: string
  ): Promise<ContractDomain.ContractModifierDeleteResponse> {
    return this.delete({
      endpoint: Endpoint.DELETE_CONTRACT_MODIFIER,
      request: {},
      requestSchema: undefined,
      responseSchema:
        ContractDomain.validators.ContractModifierDeleteResponseSchema,
      tokens: { modifierId }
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
   * Retrieves ALL payers by fetching all pages if needed
   * Handles pagination automatically to ensure all payers are returned
   * Uses maximum allowed page size (1000) to minimize API calls
   */
  async getPayers(): Promise<ContractDomain.PayersGetResponse> {
    const allPayers: ContractDomain.Payer[] = []
    let currentPage = 1
    let hasMore = true

    // Fetch all pages using maximum allowed size (1000)
    while (hasMore) {
      const queryParams = new URLSearchParams({
        size: '1000',
        page: currentPage.toString()
      })

      const response = await this.get({
        endpoint: Endpoint.LIST_CONTRACT_PAYERS,
        request: {},
        requestSchema: undefined,
        responseSchema: ContractDomain.validators.PayersGetResponseSchema,
        queryParams
      })

      // Accumulate payers from this page
      allPayers.push(...(response.data || []))

      // Check if there are more pages
      if (
        response.metadata.pagination &&
        response.metadata.pagination.type === 'offset'
      ) {
        hasMore = response.metadata.pagination.hasMore
        currentPage++
      } else {
        hasMore = false
      }
    }

    // Return combined response with all payers
    return {
      data: allPayers,
      metadata: {
        pagination: {
          type: 'offset',
          page: 1,
          size: allPayers.length,
          total: allPayers.length,
          totalPages: 1,
          hasMore: false
        },
        sort: [],
        filter: []
      }
    }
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
   * Creates a new contract
   * @param contractData - Contract data to create
   * @returns Created contract with generated ID
   */
  async createContract(
    contractData: ContractDomain.ContractsPostRequest
  ): Promise<ContractDomain.Contract> {
    return this.post({
      endpoint: Endpoint.CREATE_CONTRACT,
      request: contractData,
      requestSchema: ContractDomain.validators.ContractsPostRequestSchema,
      responseSchema: ContractDomain.validators.ContractSchema
    })
  }

  /**
   * Updates an existing contract
   * @param contractId - The ID of the contract to update
   * @param contractData - Partial contract data to update
   * @returns Updated contract
   */
  async updateContract(
    contractId: string,
    contractData: ContractDomain.ContractsPutRequest
  ): Promise<ContractDomain.Contract> {
    return this.put({
      endpoint: Endpoint.GET_CONTRACT_DETAILS,
      request: contractData,
      requestSchema: ContractDomain.validators.ContractsPutRequestSchema,
      responseSchema: ContractDomain.validators.ContractSchema,
      tokens: { id: contractId }
    })
  }

  /**
   * Uploads a contract file via the AI agent endpoint for an existing contract
   * Returns the upload result with fileId for progress tracking
   * @param file - The file to upload
   * @param contractId - The ID of the existing contract to attach the file to
   */
  async uploadContractAgent(
    file: File,
    contractId: string
  ): Promise<ContractDomain.ContractUploadResponse> {
    const formData = new FormData()
    formData.append('file', file)

    // Use the endpoint constant with token replacement for contractId
    const fullUrl = getApiUrl(Endpoint.UPLOAD_CONTRACT_AGENT, { contractId })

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

  getContractUploadProgressUrl(contractId: string): string {
    return getApiUrl(Endpoint.UPLOAD_CONTRACT_PROGRESS, { contractId })
  }

  /**
   * Deletes a contract by ID
   * @param contractId - The unique identifier of the contract to delete
   * @returns Deletion summary with counts of deleted items
   */
  async deleteContract(
    contractId: string
  ): Promise<ContractDomain.ContractDeleteResponse> {
    return this.delete({
      endpoint: Endpoint.DELETE_CONTRACT,
      request: {},
      requestSchema: undefined,
      responseSchema: ContractDomain.validators.ContractDeleteResponseSchema,
      tokens: { id: contractId }
    })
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

  /**
   * Creates a new standard charge
   * @param charge - The charge data to create (without id)
   * @returns The created charge with generated id
   */
  async createStandardCharge(
    charge: ContractDomain.ContractStandardChargePostRequest
  ): Promise<ContractDomain.ContractStandardCharge> {
    return this.post({
      endpoint: Endpoint.POST_STANDARD_CHARGE,
      request: charge,
      requestSchema:
        ContractDomain.validators.ContractStandardChargePostRequestSchema,
      responseSchema: ContractDomain.validators.ContractStandardChargeSchema
    })
  }

  /**
   * Updates an existing standard charge
   * @param chargeId - The unique identifier of the charge to update
   * @param charge - The partial charge data to update
   * @returns The updated charge
   */
  async updateStandardCharge(
    chargeId: string,
    charge: ContractDomain.ContractStandardChargePutRequest
  ): Promise<ContractDomain.ContractStandardCharge> {
    return this.put({
      endpoint: Endpoint.PUT_STANDARD_CHARGE,
      request: charge,
      requestSchema:
        ContractDomain.validators.ContractStandardChargePutRequestSchema,
      responseSchema: ContractDomain.validators.ContractStandardChargeSchema,
      tokens: { chargeId }
    })
  }

  /**
   * Activates a contract (sets status to 'active')
   * @param contractId - The unique identifier of the contract to activate
   * @returns The updated contract with 'active' status
   */
  async activateContract(contractId: string): Promise<ContractDomain.Contract> {
    return this.put({
      endpoint: Endpoint.PUBLISH_CONTRACT,
      request: {},
      requestSchema: z.object({}), // Empty object schema for PUT with no body
      responseSchema: ContractDomain.validators.ContractSchema,
      tokens: {
        contractId,
        status:
          ensureValue<ContractDomain.ContractsStatusParams['status']>('publish')
      }
    })
  }

  /**
   * Deactivates a contract (sets status to 'inactive')
   * @param contractId - The unique identifier of the contract to deactivate
   * @returns The updated contract with 'inactive' status
   */
  async deactivateContract(
    contractId: string
  ): Promise<ContractDomain.Contract> {
    return this.put({
      endpoint: Endpoint.PUBLISH_CONTRACT,
      request: {},
      requestSchema: z.object({}), // Empty object schema for PUT with no body
      responseSchema: ContractDomain.validators.ContractSchema,
      tokens: {
        contractId,
        status:
          ensureValue<ContractDomain.ContractsStatusParams['status']>(
            'deactivate'
          )
      }
    })
  }

  /**
   * Retrieves top N claims for a given code/payer combination
   * @param request - Request parameters including organizationIds, topN, codeType, code, and optional payerId/payerName
   * @returns List of top claims based on potential amount
   */
  async getTopClaims(request: {
    organizationIds: string[]
    topN: number
    codeType: string
    code: string
    payerId?: string
    payerName?: string
  }): Promise<ClaimDomain.ClaimListResponse> {
    return this.post({
      endpoint: Endpoint.GET_TOP_CLAIMS,
      request,
      requestSchema: z.object({
        organizationIds: z.array(z.string()),
        topN: z.number(),
        codeType: z.string(),
        code: z.string(),
        payerId: z.string().optional(),
        payerName: z.string().optional()
      }),
      responseSchema: ClaimDomain.validators.ClaimListResponseSchema
    })
  }
}
