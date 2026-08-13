import fs from 'node:fs'
import path from 'node:path'
import busboy from 'busboy'
import type { Request } from 'express'
import { get } from 'lodash'
import { v4 as uuidv4 } from 'uuid'
import {
  getExceptionMessage,
  NotFoundError,
  ValidationError
} from '@/library-common-resources/errors/exceptions'
import type { Nullable } from '@/library-common-resources/types/helpers'
import { ensureArray } from '@/library-common-resources/utils/guards'
import { CommonDomain } from '@/library-common-resources/validators/domains/Common'
import { ContractDomain } from '@/library-common-resources/validators/domains/Contract'
import type { UserDomain } from '@/library-common-resources/validators/domains/User'
import { BaseEnvironment } from '@/src/environment/BaseEnvironment'
import { isDefined } from '@/src/lib/isDefined'

// Progress tracking types only used here. No need to have them in common resources
interface UploadProgress {
  fileId: string
  receivedBytes: number
  totalBytes: number
  status: 'uploading' | 'uploaded' | 'error'
  uploadedAt?: string
  error?: string
}

interface UploadResult {
  fileId: string
  size: number
  status: 'uploaded'
  uploadedAt: string
}

export class ContractsController extends BaseEnvironment {
  private readonly FILES_FOLDER = './files'
  private readonly PROGRESS_UPDATE_INTERVAL = 500 // Update every 500ms
  private readonly PROGRESS_UPDATE_BYTES = 100 * 1024 // Or every 100KB

  constructor(environment: any) {
    super(environment)
    this._initializeFilesDirectory()
  }

  /**
   * Retrieve contracts.
   */
  async getContracts(
    listParams: ContractDomain.ContractsGetListParams,
    userContext: UserDomain.UserContext
  ): Promise<ContractDomain.ContractsGetResponse> {
    const results =
      await this.environment.dataService.searchDocumentsByListParams(
        this.environment.appConfig.indices.truepayContracts,
        listParams,
        userContext
      )

    const contracts =
      results.parseHitsWithMetadata<ContractDomain.ContractsGetResponse>(
        ContractDomain.validators.ContractSchema,
        {
          strategy: 'filter'
        }
      )

    return contracts
  }

  /**
   * Retrieve the details of one contract.
   */
  async getOneContract(
    params: ContractDomain.ContractDetailsGetParams,
    userContext: UserDomain.UserContext
  ): Promise<Nullable<ContractDomain.ContractDetailsGetResponse>> {
    const listParams =
      ContractDomain.validators.ContractsGetListParamsSchema.parse({})

    const listParamsFilters: ContractDomain.ContractsGetListParams = {
      ...listParams,
      filter: listParams.filter.concat({
        field: 'id',
        operator: 'eq',
        value: params.contractId
      })
    }

    const results =
      await this.environment.dataService.searchDocumentsByListParams(
        this.environment.appConfig.indices.truepayContracts,
        listParamsFilters,
        userContext
      )

    const contracts =
      results.parseHitsWithMetadata<ContractDomain.ContractsGetResponse>(
        ContractDomain.validators.ContractSchema,
        {
          strategy: 'filter'
        }
      )

    if (contracts.metadata.pagination?.size === 1) {
      return contracts.data[0]
    }

    return null
  }

  /**
   * Create a new contract.
   * Status defaults to 'created' when creating a new contract (before file upload).
   */
  async createContract(
    body: ContractDomain.ContractsPostRequest,
    userContext: UserDomain.UserContext
  ): Promise<ContractDomain.Contract> {
    // Validate organization IDs if provided
    if (body.organization_ids && body.organization_ids.length > 0) {
      await this._validateOrganizationIds(
        body.organization_ids,
        userContext.requestId,
        userContext.userId
      )
    }

    // Generate UUID for the new contract
    const contractId = uuidv4().toString()

    // Set default status to 'created' - contract created but no file uploaded yet
    const contractData: ContractDomain.Contract = {
      ...body,
      id: contractId,
      status: 'created'
    }

    // Validate with schema
    const validatedContract =
      ContractDomain.validators.ContractSchema.parse(contractData)

    // Create document in Elasticsearch
    await this.environment.dataService.createOrUpdateDocument(
      this.environment.appConfig.indices.truepayContracts,
      contractId,
      validatedContract,
      userContext.requestId,
      userContext.userId
    )

    this.logger.info({
      message: 'Successfully created contract',
      requestId: userContext.requestId,
      userId: userContext.userId,
      metadata: {
        contractId,
        contractName: validatedContract.contract_name,
        status: validatedContract.status
      }
    })

    return validatedContract
  }

  /**
   * Update an existing contract.
   * Validates organization IDs if being updated.
   */
  async updateContract(
    contractId: string,
    body: ContractDomain.ContractsPutRequest,
    userContext: UserDomain.UserContext
  ): Promise<ContractDomain.Contract> {
    // Fetch existing contract to ensure it exists
    const existingContract = await this.getOneContract(
      { contractId },
      userContext
    )

    if (!existingContract) {
      throw new NotFoundError(`Contract with ID ${contractId} not found`)
    }

    // Validate organization IDs if being updated
    if (body.organization_ids && body.organization_ids.length > 0) {
      await this._validateOrganizationIds(
        body.organization_ids,
        userContext.requestId,
        userContext.userId
      )
    }

    // Merge partial updates with existing data
    const updatedContractData: ContractDomain.Contract = {
      ...existingContract,
      ...body,
      id: contractId // Ensure ID cannot be changed
    }

    // Validate with schema
    const validatedContract =
      ContractDomain.validators.ContractSchema.parse(updatedContractData)

    // Update document in Elasticsearch
    await this.environment.dataService.createOrUpdateDocument(
      this.environment.appConfig.indices.truepayContracts,
      contractId,
      validatedContract,
      userContext.requestId,
      userContext.userId
    )

    this.logger.info({
      message: 'Successfully updated contract',
      requestId: userContext.requestId,
      userId: userContext.userId,
      metadata: {
        contractId,
        contractName: validatedContract.contract_name,
        status: validatedContract.status
      }
    })

    return validatedContract
  }

  /**
   * Retrieve payers.
   */
  async getPayers(
    listParams: ContractDomain.PayersGetListParams,
    userContext: UserDomain.UserContext
  ): Promise<ContractDomain.PayersGetResponse> {
    const results =
      await this.environment.dataService.searchDocumentsByListParams(
        this.environment.appConfig.indices.truepayPayers,
        listParams,
        userContext
      )

    const payers =
      results.parseHitsWithMetadata<ContractDomain.PayersGetResponse>(
        ContractDomain.validators.PayerSchema,
        {
          strategy: 'filter'
        }
      )

    return payers
  }

  /**
   * Retrieve modifiers of a contract.
   */
  async getContractModifiers(
    params: ContractDomain.ContractModifiersGetParams,
    listParams: ContractDomain.ContractModifiersGetListParams,
    userContext: UserDomain.UserContext
  ): Promise<ContractDomain.ContractModifiersGetResponse> {
    const listParamsFilters: ContractDomain.ContractModifiersGetListParams = {
      ...listParams,
      filter: listParams.filter.concat({
        field: 'contract_id',
        operator: 'eq',
        value: params.contractId
      })
    }

    const results =
      await this.environment.dataService.searchDocumentsByListParams(
        this.environment.appConfig.indices.contractModifiers,
        listParamsFilters,
        userContext
      )

    const modifiers =
      results.parseHitsWithMetadata<ContractDomain.ContractModifiersGetResponse>(
        ContractDomain.validators.ContractModifierSchema,
        {
          strategy: 'filter'
        }
      )

    return modifiers
  }

  /**
   * Retrieve standard charges for all or a given contract.
   */
  async getContractStandardCharges(
    params: Nullable<ContractDomain.ContractStandardChargesGetParams>,
    listParams: ContractDomain.ContractStandardChargesGetListParams,
    userContext: UserDomain.UserContext
  ): Promise<ContractDomain.ContractStandardChargesGetResponse> {
    const listParamsFilters: ContractDomain.ContractStandardChargesGetListParams =
      params
        ? {
            ...listParams,
            filter: listParams.filter.concat({
              field: 'contract_id',
              operator: 'eq',
              value: params.contractId
            })
          }
        : listParams

    const results =
      await this.environment.dataService.searchDocumentsByListParams(
        this.environment.appConfig.indices.contractStandardCharges,
        listParamsFilters,
        userContext
      )

    const standardCharges =
      results.parseHitsWithMetadata<ContractDomain.ContractStandardChargesGetResponse>(
        ContractDomain.validators.ContractStandardChargeSchema,
        {
          strategy: 'filter'
        }
      )

    return standardCharges
  }

  /**
   * Retrieve distinct field values for contract standard charges
   * Returns a list of unique values for a specific field (e.g., modifiers, drug_unit_of_measurement)
   */
  async getContractStandardChargesDistinctFieldValues(
    params: Nullable<ContractDomain.ContractStandardChargesGetParams>,
    queryParams: ContractDomain.ContractStandardChargesDistinctFieldValuesParams,
    userContext: UserDomain.UserContext
  ): Promise<CommonDomain.DistinctFieldValuesResponse> {
    // Build the Elasticsearch aggregation query
    const esQuery = CommonDomain.DistinctFieldValuesToEsQuery.build(queryParams)

    // Add contract_id filter if params are provided
    if (params?.contractId) {
      const existingQuery = esQuery.query
      esQuery.query = {
        bool: {
          must: [existingQuery]
        }
      }

      // Add term query for contract_id filtering
      // Note: contract_id is a keyword field (not text), so no .keyword suffix needed
      if ('bool' in esQuery.query && esQuery.query.bool.must) {
        esQuery.query.bool.must.push({
          term: {
            contract_id: {
              value: params.contractId
            }
          }
        })
      }
    }

    // Execute the aggregation query
    const results = await this.environment.dataService.searchRawDocuments(
      this.environment.appConfig.indices.contractStandardCharges,
      esQuery,
      userContext.requestId,
      userContext.userId
    )

    // Extract distinct values from aggregation results
    const extractedValues =
      CommonDomain.DistinctFieldValuesToEsQuery.extractValues(results)

    return extractedValues
  }

  /**
   * Retrieve distinct field values for contract modifiers
   * Returns a list of unique values for a specific field (e.g., modifier_code, license_number)
   */
  async getContractModifiersDistinctFieldValues(
    params: ContractDomain.ContractModifiersGetParams,
    queryParams: ContractDomain.ContractModifiersDistinctFieldValuesParams,
    userContext: UserDomain.UserContext
  ): Promise<CommonDomain.DistinctFieldValuesResponse> {
    // Build the Elasticsearch aggregation query
    const esQuery = CommonDomain.DistinctFieldValuesToEsQuery.build(queryParams)

    // Add contract_id filter
    const existingQuery = esQuery.query
    esQuery.query = {
      bool: {
        must: [existingQuery]
      }
    }

    // Add term query for contract_id filtering
    // Note: contract_id is a keyword field (not text), so no .keyword suffix needed
    if ('bool' in esQuery.query && esQuery.query.bool.must) {
      esQuery.query.bool.must.push({
        term: {
          contract_id: {
            value: params.contractId
          }
        }
      })
    }

    // Execute the aggregation query
    const results = await this.environment.dataService.searchRawDocuments(
      this.environment.appConfig.indices.contractModifiers,
      esQuery,
      userContext.requestId,
      userContext.userId
    )

    // Extract distinct values from aggregation results
    const extractedValues =
      CommonDomain.DistinctFieldValuesToEsQuery.extractValues(results)

    return extractedValues
  }

  /**
   * Retrieve distinct field values for contract provisions
   * Returns a list of unique values for a specific field (e.g., description)
   */
  async getContractProvisionsDistinctFieldValues(
    params: ContractDomain.ContractProvisionsGetParams,
    queryParams: ContractDomain.ContractProvisionsDistinctFieldValuesParams,
    userContext: UserDomain.UserContext
  ): Promise<CommonDomain.DistinctFieldValuesResponse> {
    // Build the Elasticsearch aggregation query
    const esQuery = CommonDomain.DistinctFieldValuesToEsQuery.build(queryParams)

    // Add contract_id filter
    const existingQuery = esQuery.query
    esQuery.query = {
      bool: {
        must: [existingQuery]
      }
    }

    // Add term query for contract_id filtering
    // Note: contract_id is a keyword field (not text), so no .keyword suffix needed
    if ('bool' in esQuery.query && esQuery.query.bool.must) {
      esQuery.query.bool.must.push({
        term: {
          contract_id: {
            value: params.contractId
          }
        }
      })
    }

    // Execute the aggregation query
    const results = await this.environment.dataService.searchRawDocuments(
      this.environment.appConfig.indices.contractProvisions,
      esQuery,
      userContext.requestId,
      userContext.userId
    )

    // Extract distinct values from aggregation results
    const extractedValues =
      CommonDomain.DistinctFieldValuesToEsQuery.extractValues(results)

    return extractedValues
  }

  /**
   * Retrieve provisions of a contract.
   */
  async getContractProvisions(
    params: ContractDomain.ContractProvisionsGetParams,
    listParams: ContractDomain.ContractProvisionsGetListParams,
    userContext: UserDomain.UserContext
  ): Promise<ContractDomain.ContractProvisionsGetResponse> {
    const listParamsFilters: ContractDomain.ContractProvisionsGetListParams = {
      ...listParams,
      filter: listParams.filter.concat({
        field: 'contract_id',
        operator: 'eq',
        value: params.contractId
      })
    }

    const results =
      await this.environment.dataService.searchDocumentsByListParams(
        this.environment.appConfig.indices.contractProvisions,
        listParamsFilters,
        userContext
      )

    const provisions =
      results.parseHitsWithMetadata<ContractDomain.ContractProvisionsGetResponse>(
        ContractDomain.validators.ContractProvisionSchema,
        {
          strategy: 'filter'
        }
      )

    return provisions
  }

  /**
   * Delete a contract and all its associated data (modifiers, standard charges, provisions).
   * Uses a child-first deletion strategy with retries to ensure data consistency.
   * Throws NotFoundError if contract doesn't exist.
   */
  async deleteContract(
    params: ContractDomain.ContractDetailsGetParams,
    userContext: UserDomain.UserContext
  ): Promise<ContractDomain.ContractDeleteResponse> {
    const { contractId } = params

    // Step 1: Verify contract exists
    this.logger.info({
      message: 'Starting contract deletion',
      requestId: userContext.requestId,
      userId: userContext.userId,
      metadata: { contractId }
    })

    const contract = await this.getOneContract(params, userContext)
    if (!contract) {
      this.logger.warn({
        message: 'Contract not found for deletion',
        requestId: userContext.requestId,
        userId: userContext.userId,
        metadata: { contractId }
      })
      throw new NotFoundError(`Contract with ID ${contractId} not found`)
    }

    // Step 2: Delete all child entities first (with retry logic)
    const childDeletionResults: {
      modifiers: CommonDomain.ServiceAiDataDeleteBulkResponse
      charges: CommonDomain.ServiceAiDataDeleteBulkResponse
      provisions: CommonDomain.ServiceAiDataDeleteBulkResponse
    } = {
      modifiers: { deleted: 0, errors: [] },
      charges: { deleted: 0, errors: [] },
      provisions: { deleted: 0, errors: [] }
    }

    // Step 2a: Delete contract modifiers
    try {
      const modifierIds = await this._getChildDocumentIds(
        this.environment.appConfig.indices.contractModifiers,
        contractId,
        userContext
      )

      if (modifierIds.length > 0) {
        this.logger.info({
          message: 'Deleting contract modifiers',
          requestId: userContext.requestId,
          userId: userContext.userId,
          metadata: { contractId, count: modifierIds.length }
        })

        childDeletionResults.modifiers =
          await this._deleteChildDocumentsWithRetry(
            this.environment.appConfig.indices.contractModifiers,
            modifierIds,
            'modifiers',
            userContext
          )
      }
    } catch (error) {
      this.logger.error({
        message: 'Failed to delete contract modifiers',
        requestId: userContext.requestId,
        userId: userContext.userId,
        metadata: {
          contractId,
          error: getExceptionMessage(error)
        }
      })
      // Continue with other deletions even if modifiers fail
    }

    // Step 2b: Delete contract standard charges
    try {
      const chargeIds = await this._getChildDocumentIds(
        this.environment.appConfig.indices.contractStandardCharges,
        contractId,
        userContext
      )

      if (chargeIds.length > 0) {
        this.logger.info({
          message: 'Deleting contract standard charges',
          requestId: userContext.requestId,
          userId: userContext.userId,
          metadata: { contractId, count: chargeIds.length }
        })

        childDeletionResults.charges =
          await this._deleteChildDocumentsWithRetry(
            this.environment.appConfig.indices.contractStandardCharges,
            chargeIds,
            'standard charges',
            userContext
          )
      }
    } catch (error) {
      this.logger.error({
        message: 'Failed to delete contract standard charges',
        requestId: userContext.requestId,
        userId: userContext.userId,
        metadata: {
          contractId,
          error: getExceptionMessage(error)
        }
      })
      // Continue with other deletions
    }

    // Step 2c: Delete contract provisions
    try {
      const provisionIds = await this._getChildDocumentIds(
        this.environment.appConfig.indices.contractProvisions,
        contractId,
        userContext
      )

      if (provisionIds.length > 0) {
        this.logger.info({
          message: 'Deleting contract provisions',
          requestId: userContext.requestId,
          userId: userContext.userId,
          metadata: { contractId, count: provisionIds.length }
        })

        childDeletionResults.provisions =
          await this._deleteChildDocumentsWithRetry(
            this.environment.appConfig.indices.contractProvisions,
            provisionIds,
            'provisions',
            userContext
          )
      }
    } catch (error) {
      this.logger.error({
        message: 'Failed to delete contract provisions',
        requestId: userContext.requestId,
        userId: userContext.userId,
        metadata: {
          contractId,
          error: getExceptionMessage(error)
        }
      })
      // Continue to contract deletion
    }

    // Step 3: Calculate total results from child deletions
    const totalChildDeleted =
      childDeletionResults.modifiers.deleted +
      childDeletionResults.charges.deleted +
      childDeletionResults.provisions.deleted

    const allChildErrors = [
      ...childDeletionResults.modifiers.errors,
      ...childDeletionResults.charges.errors,
      ...childDeletionResults.provisions.errors
    ]

    this.logger.info({
      message: 'Child entity deletion complete',
      requestId: userContext.requestId,
      userId: userContext.userId,
      metadata: {
        contractId,
        totalChildDeleted,
        errorCount: allChildErrors.length,
        breakdown: {
          modifiers: childDeletionResults.modifiers.deleted,
          charges: childDeletionResults.charges.deleted,
          provisions: childDeletionResults.provisions.deleted
        }
      }
    })

    // Step 4: Delete the contract itself
    let contractDeleted = 0
    const contractErrors: any[] = []

    try {
      this.logger.info({
        message: 'Deleting contract',
        requestId: userContext.requestId,
        userId: userContext.userId,
        metadata: { contractId }
      })

      await this.environment.dataService.deleteDocument(
        this.environment.appConfig.indices.truepayContracts,
        contractId,
        userContext.requestId,
        userContext.userId
      )

      contractDeleted = 1

      this.logger.info({
        message: 'Successfully deleted contract',
        requestId: userContext.requestId,
        userId: userContext.userId,
        metadata: { contractId }
      })
    } catch (error) {
      this.logger.error({
        message: 'Failed to delete contract',
        requestId: userContext.requestId,
        userId: userContext.userId,
        metadata: {
          contractId,
          error: getExceptionMessage(error)
        }
      })

      contractErrors.push({
        _id: contractId,
        error: 'deletion_failed',
        message: getExceptionMessage(error)
      })
    }

    // Step 5: Return aggregated results
    const totalDeleted = totalChildDeleted + contractDeleted
    const allErrors = [...allChildErrors, ...contractErrors]

    this.logger.info({
      message: 'Contract deletion complete',
      requestId: userContext.requestId,
      userId: userContext.userId,
      metadata: {
        contractId,
        totalDeleted,
        contractDeleted,
        childDeleted: totalChildDeleted,
        errorCount: allErrors.length
      }
    })

    return {
      contracts: contractDeleted,
      modifiers: childDeletionResults.modifiers.deleted,
      provisions: childDeletionResults.provisions.deleted,
      standard_charges: childDeletionResults.charges.deleted,
      errors: allErrors
    }
  }

  /**
   * Update contract status based on action.
   * Maps 'publish' action to 'active' status and 'deactivate' action to 'inactive' status.
   * Throws NotFoundError if contract doesn't exist.
   */
  async updateContractStatus(
    params: ContractDomain.ContractsStatusParams,
    userContext: UserDomain.UserContext
  ): Promise<ContractDomain.Contract> {
    const { contractId, status: action } = params

    // Map action to actual status value
    const statusMap: Record<
      'publish' | 'deactivate',
      ContractDomain.ContractStatusEnum
    > = {
      publish: 'active',
      deactivate: 'inactive'
    }

    const newStatus = statusMap[action]

    // Fetch existing contract
    const existingContract = await this.getOneContract(
      { contractId },
      userContext
    )
    if (!existingContract) {
      this.logger.warn({
        message: 'Contract not found for status update',
        requestId: userContext.requestId,
        userId: userContext.userId,
        metadata: { contractId, action }
      })
      throw new NotFoundError(`Contract with ID ${contractId} not found`)
    }

    // Update status
    const updatedContract: ContractDomain.Contract = {
      ...existingContract,
      status: newStatus
    }

    // Validate with schema
    const validatedContract =
      ContractDomain.validators.ContractSchema.parse(updatedContract)

    // Update document in Elasticsearch
    await this.environment.dataService.createOrUpdateDocument(
      this.environment.appConfig.indices.truepayContracts,
      contractId,
      validatedContract,
      userContext.requestId,
      userContext.userId
    )

    this.logger.info({
      message: 'Successfully updated contract status',
      requestId: userContext.requestId,
      userId: userContext.userId,
      metadata: {
        contractId,
        contractName: validatedContract.contract_name,
        action,
        previousStatus: existingContract.status,
        newStatus
      }
    })

    return validatedContract
  }

  /**
   * Retrieve a single standard charge by ID
   */
  async getOneStandardCharge(
    chargeId: string,
    userContext: UserDomain.UserContext
  ): Promise<ContractDomain.ContractStandardCharge> {
    const charge = await this.environment.dataService
      .getDocument(
        this.environment.appConfig.indices.contractStandardCharges,
        chargeId,
        userContext.requestId,
        userContext.userId
      )
      .catch(error => {
        if (error instanceof NotFoundError) {
          error.message = `Standard charge with ID ${chargeId} not found`
        }
        throw error
      })

    if (!charge?.properties) {
      throw new NotFoundError(`Standard charge with ID ${chargeId} not found`)
    }

    return charge.properties
  }

  /**
   * Create a new standard charge
   */
  async createStandardCharge(
    body: Omit<ContractDomain.ContractStandardCharge, 'id'>,
    userContext: UserDomain.UserContext
  ): Promise<ContractDomain.ContractStandardCharge> {
    // Validate contract exists
    await this._validateContractExists(body.contract_id, userContext)

    // Generate UUID for the new charge
    const chargeId = uuidv4().toString()

    // Prepare document with ID
    const chargeData: ContractDomain.ContractStandardCharge = {
      ...body,
      id: chargeId
    }

    // Create document
    await this.environment.dataService.createOrUpdateDocument(
      this.environment.appConfig.indices.contractStandardCharges,
      chargeId,
      chargeData,
      userContext.requestId,
      userContext.userId
    )

    return chargeData
  }

  /**
   * Update an existing standard charge
   */
  async updateStandardCharge(
    chargeId: string,
    body: ContractDomain.ContractStandardChargePutRequest,
    userContext: UserDomain.UserContext
  ): Promise<ContractDomain.ContractStandardCharge> {
    // Fetch existing charge to ensure it exists
    const existingCharge = await this.environment.dataService
      .getDocument(
        this.environment.appConfig.indices.contractStandardCharges,
        chargeId,
        userContext.requestId,
        userContext.userId
      )
      .catch(error => {
        if (error instanceof NotFoundError) {
          error.message = `Standard charge with ID ${chargeId} not found`
        }
        throw error
      })

    if (!existingCharge?.properties) {
      throw new NotFoundError(`Standard charge with ID ${chargeId} not found`)
    }

    // If contract_id is being updated, validate the new contract exists
    if (
      body.contract_id &&
      body.contract_id !== existingCharge.properties.contract_id
    ) {
      await this._validateContractExists(body.contract_id, userContext)
    }

    // Merge partial updates with existing data
    const updatedChargeData: ContractDomain.ContractStandardCharge = {
      ...existingCharge.properties,
      ...body,
      id: chargeId // Ensure ID cannot be changed
    }

    // Update document
    await this.environment.dataService.createOrUpdateDocument(
      this.environment.appConfig.indices.contractStandardCharges,
      chargeId,
      updatedChargeData,
      userContext.requestId,
      userContext.userId
    )

    return updatedChargeData
  }

  /**
   * Delete a standard charge
   */
  async deleteStandardCharge(
    chargeId: string,
    userContext: UserDomain.UserContext
  ): Promise<{ message: string }> {
    // Verify charge exists before attempting deletion
    const existingCharge = await this.environment.dataService
      .getDocument(
        this.environment.appConfig.indices.contractStandardCharges,
        chargeId,
        userContext.requestId,
        userContext.userId
      )
      .catch(error => {
        if (error instanceof NotFoundError) {
          error.message = `Standard charge with ID ${chargeId} not found`
        }
        throw error
      })

    if (!existingCharge?.properties) {
      throw new NotFoundError(`Standard charge with ID ${chargeId} not found`)
    }

    // Delete the charge
    await this.environment.dataService.deleteDocument(
      this.environment.appConfig.indices.contractStandardCharges,
      chargeId,
      userContext.requestId,
      userContext.userId
    )

    return {
      message: `Standard charge ${chargeId} deleted successfully`
    }
  }

  /**
   * Get the filename for a contract CSV file
   */
  getContractFilename(fileId: string): string {
    this._validateFileUUID(fileId)
    return `${fileId}.csv`
  }

  /**
   * Get the file path for a contract CSV file
   */
  getContractFilePath(fileId: string): string {
    this._validateFileUUID(fileId)
    return path.join(this.FILES_FOLDER, this.getContractFilename(fileId))
  }

  /**
   * Write progress data to file
   */
  async writeProgress(data: UploadProgress): Promise<void> {
    // Ensure files directory exists
    await fs.promises.mkdir(this.FILES_FOLDER, { recursive: true })

    const progressPath = this._getProgressFilePath(data.fileId)

    // Write directly to progress file
    await fs.promises.writeFile(progressPath, JSON.stringify(data), 'utf-8')
  }

  /**
   * Read progress data from file
   */
  async readProgress(contractId: string): Promise<UploadProgress | null> {
    const progressPath = this._getProgressFilePath(contractId)

    try {
      const content = await fs.promises.readFile(progressPath, 'utf-8')
      return JSON.parse(content) as UploadProgress
    } catch (error) {
      // File doesn't exist or is invalid
      return null
    }
  }

  /**
   * Delete progress file
   */
  async deleteProgress(fileId: string): Promise<void> {
    const progressPath = this._getProgressFilePath(fileId)

    try {
      await fs.promises.unlink(progressPath)
    } catch (error) {
      // File doesn't exist, ignore
    }
  }

  /**
   * Handle contract file upload with progress tracking
   * Sends contract file to chargemaster processing workflow after upload
   */
  async uploadContractFileAndSendToProcessing(
    req: Request,
    params: ContractDomain.ContractDetailsGetParams,
    totalBytes: number,
    requestId?: string,
    userId?: string
  ): Promise<UploadResult> {
    const fileId = uuidv4().toString()
    const filePath = this.getContractFilePath(fileId)

    let receivedBytes = 0
    let lastProgressUpdate = Date.now()

    // Get contract and validate it exists
    const contract = await this.getOneContract(
      { contractId: params.contractId },
      {
        requestId: requestId,
        userId: userId
      }
    )

    if (!contract) {
      throw new NotFoundError(
        `Contract with ID ${params.contractId} not found for file upload`
      )
    }

    // Update contract status to 'uploading'
    const updatedContract: ContractDomain.Contract = {
      ...contract,
      status: 'uploading'
    }

    const validatedContract =
      ContractDomain.validators.ContractSchema.parse(updatedContract)

    await this.environment.dataService.createOrUpdateDocument(
      this.environment.appConfig.indices.truepayContracts,
      params.contractId,
      validatedContract,
      requestId || 'unknown',
      userId || 'unknown'
    )

    // Initialize progress tracking
    await this.writeProgress({
      fileId,
      receivedBytes: 0,
      totalBytes,
      status: 'uploading'
    })

    try {
      // Parse multipart/form-data using busboy
      await new Promise<void>((resolve, reject) => {
        const bb = busboy({ headers: req.headers })
        let fileProcessed = false

        bb.on('file', (name, file, info) => {
          fileProcessed = true

          // Create write stream to save file
          const writeStream = fs.createWriteStream(filePath)

          file.on('data', async (chunk: Buffer) => {
            receivedBytes += chunk.length
            writeStream.write(chunk)

            // Throttle progress updates
            const now = Date.now()
            const timeSinceLastUpdate = now - lastProgressUpdate
            const bytesSinceLastUpdate =
              receivedBytes % this.PROGRESS_UPDATE_BYTES

            if (
              timeSinceLastUpdate >= this.PROGRESS_UPDATE_INTERVAL ||
              bytesSinceLastUpdate < chunk.length
            ) {
              lastProgressUpdate = now
              await this.writeProgress({
                fileId,
                receivedBytes,
                totalBytes,
                status: 'uploading'
              }).catch(() => {
                // Ignore write errors during streaming
              })
            }
          })

          file.on('end', () => {
            writeStream.end()
          })

          writeStream.on('finish', () => {
            resolve()
          })

          writeStream.on('error', reject)
          file.on('error', reject)
        })

        bb.on('error', reject)

        bb.on('close', () => {
          if (!fileProcessed) {
            reject(new Error('No file found in multipart upload'))
          }
        })

        req.pipe(bb)
      })

      // Write final progress before cleanup
      const uploadedAt = new Date().toISOString()
      await this.writeProgress({
        fileId,
        receivedBytes,
        totalBytes,
        status: 'uploaded',
        uploadedAt
      })

      // Update contract status to 'processing' before triggering workflow
      const processingContract = await this.getOneContract(
        { contractId: params.contractId },
        {
          requestId: requestId,
          userId: userId
        }
      )

      if (!processingContract) {
        throw new NotFoundError(
          `Contract with ID ${params.contractId} not found after file upload`
        )
      }

      const processingUpdatedContract: ContractDomain.Contract = {
        ...processingContract,
        status: 'processing'
      }

      const validatedProcessingContract =
        ContractDomain.validators.ContractSchema.parse(
          processingUpdatedContract
        )

      await this.environment.dataService.createOrUpdateDocument(
        this.environment.appConfig.indices.truepayContracts,
        params.contractId,
        validatedProcessingContract,
        requestId || 'unknown',
        userId || 'unknown'
      )

      // Trigger chargemaster processing workflow
      const filename = this.getContractFilename(fileId)

      await this.environment.dataService
        .chargemasterProcessing(
          filename,
          contract.id,
          contract.payer_id,
          fileId,
          requestId,
          userId
        )
        .catch(error => {
          this.logger.error({
            message: 'Failed to trigger chargemaster workflow after upload',
            requestId,
            userId,
            metadata: {
              fileId,
              filename,
              error: getExceptionMessage(error)
            }
          })

          throw error
        })

      // Give SSE clients a moment to read final status before cleanup
      setTimeout(() => {
        this.deleteProgress(fileId).catch(() => {
          // Ignore cleanup errors
        })
      }, 2000)

      return {
        fileId: fileId,
        size: receivedBytes,
        status: 'uploaded',
        uploadedAt
      } satisfies UploadResult
    } catch (error) {
      // Write error status
      await this.writeProgress({
        fileId,
        receivedBytes,
        totalBytes,
        status: 'error',
        error: getExceptionMessage(error)
      })

      // Update contract status to 'uploading-error' so user can retry
      try {
        const errorContract = await this.getOneContract(
          { contractId: params.contractId },
          {
            requestId: requestId,
            userId: userId
          }
        )

        if (errorContract) {
          const errorUpdatedContract: ContractDomain.Contract = {
            ...errorContract,
            status: 'uploading-error'
          }

          const validatedErrorContract =
            ContractDomain.validators.ContractSchema.parse(errorUpdatedContract)

          await this.environment.dataService.createOrUpdateDocument(
            this.environment.appConfig.indices.truepayContracts,
            params.contractId,
            validatedErrorContract,
            requestId || 'unknown',
            userId || 'unknown'
          )
        }
      } catch (updateError) {
        this.logger.error({
          message: 'Failed to update contract status to uploading-error',
          requestId: requestId || 'unknown',
          userId: userId || 'unknown',
          metadata: {
            contractId: params.contractId,
            error: getExceptionMessage(updateError)
          }
        })
      }

      // Clean up partially written file
      try {
        await fs.promises.unlink(filePath)
        this.logger.info({
          message: 'Cleaned up partially uploaded file after error',
          requestId: requestId || 'unknown',
          userId: userId || 'unknown',
          metadata: {
            fileId,
            filePath
          }
        })
      } catch (unlinkError) {
        // File may not exist or already deleted, ignore
        this.logger.warn({
          message: 'Failed to clean up partially uploaded file',
          requestId: requestId || 'unknown',
          userId: userId || 'unknown',
          metadata: {
            fileId,
            filePath,
            error: getExceptionMessage(unlinkError)
          }
        })
      }

      // Give SSE clients a moment to read final status before cleanup
      setTimeout(() => {
        this.deleteProgress(fileId).catch(() => {
          // Ignore cleanup errors
        })
      }, 2000)

      throw error
    }
  }

  /**
   * PRIVATE
   */

  /**
   * Validate that a contract exists
   * Throws NotFoundError if contract not found
   */
  private async _validateContractExists(
    contractId: string,
    userContext: UserDomain.UserContext
  ): Promise<void> {
    const contract = await this.getOneContract({ contractId }, userContext)

    if (!contract) {
      throw new NotFoundError(`Contract with ID ${contractId} not found`)
    }
  }

  /**
   * Get all document IDs for a given contract from a child index
   */
  private async _getChildDocumentIds(
    index: string,
    contractId: string,
    userContext: UserDomain.UserContext
  ): Promise<string[]> {
    const MAX_RESULTS = 10000 // Elasticsearch max window size

    // Build query to find all documents with matching contract_id
    const query = {
      query: {
        term: {
          contract_id: contractId
        }
      },
      size: MAX_RESULTS
    }

    const results = await this.environment.dataService.searchRawDocuments(
      index,
      query,
      userContext.requestId,
      userContext.userId
    )

    // Extract document IDs from hits
    const docIds = results.hits.hits.map(hit => hit._id)

    // Warn if we hit the limit (might be more documents)
    if (docIds.length >= MAX_RESULTS) {
      this.logger.warn({
        message:
          'Child document query reached maximum result window size. Some documents may not be included.',
        requestId: userContext.requestId,
        userId: userContext.userId,
        metadata: {
          index,
          contractId,
          retrievedCount: docIds.length,
          limit: MAX_RESULTS
        }
      })
    }

    return docIds
  }

  /**
   * Delete child documents with retry logic and exponential backoff.
   * Implements batching for large document sets.
   */
  private async _deleteChildDocumentsWithRetry(
    index: string,
    docIds: string[],
    entityType: string,
    userContext: UserDomain.UserContext,
    maxRetries = 5,
    initialDelayMs = 200
  ): Promise<CommonDomain.ServiceAiDataDeleteBulkResponse> {
    const BATCH_SIZE = 100 // Process in batches of 100 documents

    // If document count is small, delete all at once
    if (docIds.length <= BATCH_SIZE) {
      return this._batchDeleteDocuments(
        index,
        docIds,
        entityType,
        userContext,
        maxRetries,
        initialDelayMs
      )
    }

    // For large datasets, process in batches
    this.logger.info({
      message: `Processing ${entityType} deletion in batches`,
      requestId: userContext.requestId,
      userId: userContext.userId,
      metadata: {
        index,
        totalDocuments: docIds.length,
        batchSize: BATCH_SIZE,
        totalBatches: Math.ceil(docIds.length / BATCH_SIZE)
      }
    })

    let totalDeleted = 0
    const allErrors: any[] = []

    // Process each batch
    for (let i = 0; i < docIds.length; i += BATCH_SIZE) {
      const batch = docIds.slice(i, i + BATCH_SIZE)
      const batchNumber = Math.floor(i / BATCH_SIZE) + 1
      const totalBatches = Math.ceil(docIds.length / BATCH_SIZE)

      this.logger.info({
        message: `Processing ${entityType} batch ${batchNumber}/${totalBatches}`,
        requestId: userContext.requestId,
        userId: userContext.userId,
        metadata: {
          index,
          batchSize: batch.length,
          progress: `${i + batch.length}/${docIds.length}`
        }
      })

      try {
        const batchResult = await this._batchDeleteDocuments(
          index,
          batch,
          entityType,
          userContext,
          maxRetries,
          initialDelayMs
        )

        totalDeleted += batchResult.deleted
        allErrors.push(...batchResult.errors)

        this.logger.info({
          message: `Completed ${entityType} batch ${batchNumber}/${totalBatches}`,
          requestId: userContext.requestId,
          userId: userContext.userId,
          metadata: {
            index,
            batchDeleted: batchResult.deleted,
            batchErrors: batchResult.errors.length,
            totalDeleted,
            totalErrors: allErrors.length
          }
        })
      } catch (error) {
        this.logger.error({
          message: `Failed to delete ${entityType} batch ${batchNumber}/${totalBatches}`,
          requestId: userContext.requestId,
          userId: userContext.userId,
          metadata: {
            index,
            batchSize: batch.length,
            error: getExceptionMessage(error)
          }
        })

        // Add all batch IDs to errors and continue
        allErrors.push(
          ...batch.map(docId => ({
            _id: docId,
            error: 'batch_deletion_failed',
            message: getExceptionMessage(error)
          }))
        )
      }
    }

    return {
      deleted: totalDeleted,
      errors: allErrors
    }
  }

  /**
   * Delete a batch of documents with retry logic and exponential backoff.
   * Retries failed deletions up to maxRetries times with exponential backoff.
   */
  private async _batchDeleteDocuments(
    index: string,
    docIds: string[],
    entityType: string,
    userContext: UserDomain.UserContext,
    maxRetries = 5,
    initialDelayMs = 200,
    attempt = 1
  ): Promise<CommonDomain.ServiceAiDataDeleteBulkResponse> {
    try {
      this.logger.info({
        message: `Deleting ${entityType} (attempt ${attempt}/${maxRetries})`,
        requestId: userContext.requestId,
        userId: userContext.userId,
        metadata: {
          index,
          docCount: docIds.length,
          attempt
        }
      })

      const result = await this.environment.dataService.bulkDeleteDocuments(
        index,
        { doc_ids: docIds },
        userContext.requestId,
        userContext.userId
      )

      // If there are errors and we have retries left, retry the failed documents
      if (result.errors.length > 0 && attempt < maxRetries) {
        this.logger.warn({
          message: `${entityType} deletion had errors, retrying failed documents`,
          requestId: userContext.requestId,
          userId: userContext.userId,
          metadata: {
            index,
            deleted: result.deleted,
            failed: result.errors.length,
            attempt,
            maxRetries
          }
        })

        // Extract failed document IDs for retry
        const failedIds = ensureArray(
          result.errors
            .map(err => get(err, '_id') || get(err, 'doc_id'))
            .filter(isDefined)
            .map(String)
        )

        if (failedIds.length > 0) {
          // Wait with exponential backoff
          const delayMs = initialDelayMs * 2 ** (attempt - 1)
          await new Promise(resolve => setTimeout(resolve, delayMs))

          // Retry failed documents
          const retryResult = await this._batchDeleteDocuments(
            index,
            failedIds,
            entityType,
            userContext,
            maxRetries,
            initialDelayMs,
            attempt + 1
          )

          // Combine results from this attempt and retry
          return {
            deleted: result.deleted + retryResult.deleted,
            errors: retryResult.errors // Only return errors that failed after all retries
          }
        }
      }

      this.logger.info({
        message: `Successfully deleted ${entityType}`,
        requestId: userContext.requestId,
        userId: userContext.userId,
        metadata: {
          index,
          deleted: result.deleted,
          errors: result.errors.length,
          attempts: attempt
        }
      })

      return result
    } catch (error) {
      // If we have retries left, retry the entire batch
      if (attempt < maxRetries) {
        this.logger.warn({
          message: `${entityType} deletion failed, retrying entire batch`,
          requestId: userContext.requestId,
          userId: userContext.userId,
          metadata: {
            index,
            docCount: docIds.length,
            attempt,
            maxRetries,
            error: getExceptionMessage(error)
          }
        })

        // Wait with exponential backoff
        const delayMs = initialDelayMs * 2 ** (attempt - 1)
        await new Promise(resolve => setTimeout(resolve, delayMs))

        // Retry entire batch
        return this._batchDeleteDocuments(
          index,
          docIds,
          entityType,
          userContext,
          maxRetries,
          initialDelayMs,
          attempt + 1
        )
      }

      // All retries exhausted, return all as errors
      this.logger.error({
        message: `Failed to delete ${entityType} after ${maxRetries} attempts`,
        requestId: userContext.requestId,
        userId: userContext.userId,
        metadata: {
          index,
          docCount: docIds.length,
          error: getExceptionMessage(error)
        }
      })

      return {
        deleted: 0,
        errors: docIds.map(docId => ({
          _id: docId,
          error: 'max_retries_exceeded',
          message: getExceptionMessage(error)
        }))
      }
    }
  }

  /**
   * Initialize files directory if it doesn't exist
   * Only in local env as files folder is a persistent volume in other environments
   */
  private _initializeFilesDirectory(): void {
    if (this.appConfig?.nodeEnv === 'local') {
      fs.mkdirSync(this.FILES_FOLDER, { recursive: true })
    }
  }

  /**
   * Validate file UUID format to prevent path traversal attacks
   */
  private _validateFileUUID(fileId: string): void {
    // Verify the fileId is a valid UUID format
    const uuidPattern =
      /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

    if (!uuidPattern.test(fileId)) {
      throw new ValidationError('Invalid file ID format. Must be a valid UUID.')
    }
  }

  /**
   * Get the file path for a progress tracking file
   */
  private _getProgressFilePath(fileId: string): string {
    this._validateFileUUID(fileId)
    return path.join(this.FILES_FOLDER, `${fileId}.progress`)
  }

  /**
   * Validate that all organization IDs exist
   * Validates all IDs in parallel for improved performance
   * @throws NotFoundError if any organization doesn't exist
   */
  private async _validateOrganizationIds(
    organizationIds: string[],
    requestId?: string,
    userId?: string
  ): Promise<void> {
    await Promise.all(
      organizationIds.map(async orgId => {
        try {
          await this.environment.dataService.getDocument(
            this.appConfig.indices.organization,
            orgId,
            requestId,
            userId
          )
        } catch (error) {
          if (error instanceof NotFoundError) {
            // Re-throw with more specific message
            error.message = `Organization with ID ${orgId} not found`
          }
          throw error
        }
      })
    )
  }
}
