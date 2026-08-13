import fs from 'node:fs'
import path from 'node:path'
import busboy from 'busboy'
import type { Request } from 'express'
import { v4 as uuidv4, v5 as uuidv5 } from 'uuid'
import {
  getExceptionMessage,
  NotFoundError,
  ValidationError
} from '@/library-common-resources/errors/exceptions'
import type { Nullable } from '@/library-common-resources/types/helpers'
import type { CommonDomain } from '@/library-common-resources/validators/domains/Common'
import { ContractDomain } from '@/library-common-resources/validators/domains/Contract'
import type { UserDomain } from '@/library-common-resources/validators/domains/User'
import { BaseEnvironment } from '@/src/environment/BaseEnvironment'
import type { EnvironmentContainer } from '@/src/environment/EnvironmentContainer'

type ContractChildDeleteRetryPlan = {
  label: string
  index: string
  docIds: Set<string>
  scanForRemaining: boolean
}

const CONTRACT_CHILD_RETRY_DELETE_BATCH_SIZE = 500

export class ContractsController extends BaseEnvironment {
  private readonly FILES_FOLDER = './files'
  private readonly PROGRESS_UPDATE_INTERVAL = 500 // Update every 500ms
  private readonly PROGRESS_UPDATE_BYTES = 100 * 1024 // Or every 100KB
  // UUID v5 namespace for generating deterministic fileIds from contractIds
  private readonly FILE_NAMESPACE = 'c421becc-b682-4e22-888f-ca2b627f4912'

  constructor(environment: EnvironmentContainer) {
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
        this.appConfigEntity.getEsIndex('truepay_contracts'),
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
        this.appConfigEntity.getEsIndex('truepay_contracts'),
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

    if (contracts.data.length !== 1) {
      return null
    }

    return contracts.data[0]
  }

  /**
   * Create a new contract.
   * Status defaults to 'created' when creating a new contract (before file upload).
   */
  async createContract(
    body: ContractDomain.ContractsPostRequest,
    userContext: UserDomain.UserContext
  ): Promise<ContractDomain.Contract> {
    // Generate UUID for the new contract
    const contractId = uuidv4().toString()

    await this.environment.contractService.assertContractNameIsUnique(
      body.contract_name,
      body.organization_ids ?? [],
      userContext
    )

    // Set default status to 'created' - contract created but no file uploaded yet
    const contractData =
      await this.environment.contractService.normalizeContractDisplayNames(
        {
          ...body,
          id: contractId,
          status: 'created',
          status_updated_at: new Date().toISOString()
        },
        userContext
      )

    // Validate with schema
    const validatedContract =
      ContractDomain.validators.ContractSchema.parse(contractData)

    // Create document in Elasticsearch
    await this.environment.dataService.createOrUpdateDocument(
      this.appConfigEntity.getEsIndex('truepay_contracts'),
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

    const updatedContractData =
      await this.environment.contractService.normalizeUpdatedContractDisplayNames(
        existingContract,
        body,
        userContext
      )

    // Un-expire contracts whose expiry conditions no longer apply. expireContractsHandler
    // only marks contracts as 'expired' (never the reverse), so extending the end date or
    // re-adding an organization on an expired contract needs to reset it here to 'inactive'
    // so the Activate Contract action becomes available again. Runs before the 'active'
    // guard below so the reset itself can't fail that guard.
    if (
      updatedContractData.status === 'expired' &&
      this._isNoLongerExpired(updatedContractData)
    ) {
      updatedContractData.status = 'inactive'
      updatedContractData.status_updated_at = new Date().toISOString()
    }

    // Mirror the updateContractStatus guard so PUT /contracts/:id can't be
    // used to activate a contract that has no organizations.
    if (
      updatedContractData.status === 'active' &&
      (!updatedContractData.organization_ids ||
        updatedContractData.organization_ids.length === 0)
    ) {
      this.logger.warn({
        message: 'Cannot activate contract with no organizations',
        requestId: userContext.requestId,
        userId: userContext.userId,
        metadata: {
          contractId,
          organizationIdsCount:
            updatedContractData.organization_ids?.length ?? 0
        }
      })
      throw new ValidationError(
        'Cannot activate a contract with no associated organizations'
      )
    }

    // Bump status_updated_at when the status is changing so downstream jobs
    // (e.g. cleanupStalledContractsHandler) and audit trails stay in sync
    // with updateContractStatus behavior.
    if (
      body.status !== undefined &&
      updatedContractData.status !== existingContract.status
    ) {
      updatedContractData.status_updated_at = new Date().toISOString()
    }

    await this.environment.contractService.assertContractNameIsUnique(
      updatedContractData.contract_name,
      updatedContractData.organization_ids ?? [],
      userContext,
      contractId
    )

    // Validate with schema
    const validatedContract =
      ContractDomain.validators.ContractSchema.parse(updatedContractData)

    // Update document in Elasticsearch
    await this.environment.dataService.createOrUpdateDocument(
      this.appConfigEntity.getEsIndex('truepay_contracts'),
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
        this.appConfigEntity.getEsIndex('truepay_payers'),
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

  async getOnePayer(
    params: ContractDomain.PayerGetParams,
    userContext: UserDomain.UserContext
  ): Promise<ContractDomain.PayerGetResponse> {
    const payerId = params.id

    const payer = await this.environment.dataService
      .getDocument(
        this.appConfigEntity.getEsIndex('truepay_payers'),
        params.id,
        userContext.requestId,
        userContext.userId
      )
      .catch(error => {
        if (error instanceof NotFoundError) {
          error.message = `Payer with ID ${payerId} not found`
        }
        throw error
      })

    if (!payer?.properties) {
      throw new NotFoundError(`Payer with ID ${payerId} not found`)
    }

    // id is stored as ES _id (not in _source), so inject it back into the response
    return { ...payer.properties, id: payerId }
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
        this.appConfigEntity.getEsIndex('contract_modifiers'),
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
        this.appConfigEntity.getEsIndex('contract_standard_charges'),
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
        this.appConfigEntity.getEsIndex('contract_provisions'),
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
   * Retrieve a single provision by ID
   */
  async getOneProvision(
    provisionId: string,
    userContext: UserDomain.UserContext
  ): Promise<ContractDomain.ContractProvision> {
    const provision = await this.environment.dataService
      .getDocument(
        this.appConfigEntity.getEsIndex('contract_provisions'),
        provisionId,
        userContext.requestId,
        userContext.userId
      )
      .catch(error => {
        if (error instanceof NotFoundError) {
          throw new NotFoundError(`Provision with ID ${provisionId} not found`)
        }
        throw error
      })

    if (!provision?.properties) {
      throw new NotFoundError(`Provision with ID ${provisionId} not found`)
    }

    return provision.properties
  }

  /**
   * Create a new provision
   */
  async createProvision(
    body: Omit<ContractDomain.ContractProvision, 'id'>,
    userContext: UserDomain.UserContext
  ): Promise<ContractDomain.ContractProvision> {
    // Validate contract exists
    await this._validateContractExists(body.contract_id, userContext)

    // Validate payer exists
    await this._validatePayerExists(
      body.payer_id,
      userContext.requestId,
      userContext.userId
    )

    // Generate UUID for the new provision
    const provisionId = uuidv4().toString()

    const provisionData: ContractDomain.ContractProvision = {
      ...body,
      id: provisionId
    }

    // Validate with schema
    const validatedProvision =
      ContractDomain.validators.ContractProvisionSchema.parse(provisionData)

    // Create document in Elasticsearch
    await this.environment.dataService.createOrUpdateDocument(
      this.appConfigEntity.getEsIndex('contract_provisions'),
      provisionId,
      validatedProvision,
      userContext.requestId,
      userContext.userId
    )

    this.logger.info({
      message: 'Successfully created provision',
      requestId: userContext.requestId,
      userId: userContext.userId,
      metadata: {
        provisionId,
        contractId: validatedProvision.contract_id
      }
    })

    return validatedProvision
  }

  /**
   * Update an existing provision
   */
  async updateProvision(
    provisionId: string,
    body: ContractDomain.ContractProvisionPutRequest,
    userContext: UserDomain.UserContext
  ): Promise<ContractDomain.ContractProvision> {
    // Fetch existing provision to ensure it exists
    const existing = await this.environment.dataService
      .getDocument(
        this.appConfigEntity.getEsIndex('contract_provisions'),
        provisionId,
        userContext.requestId,
        userContext.userId
      )
      .catch(error => {
        if (error instanceof NotFoundError) {
          throw new NotFoundError(`Provision with ID ${provisionId} not found`)
        }
        throw error
      })

    if (!existing?.properties) {
      throw new NotFoundError(`Provision with ID ${provisionId} not found`)
    }

    // Validate contract_id if being updated
    if (
      body.contract_id &&
      body.contract_id !== existing.properties.contract_id
    ) {
      await this._validateContractExists(body.contract_id, userContext)
    }

    // Validate payer_id if being updated
    if (body.payer_id && body.payer_id !== existing.properties.payer_id) {
      await this._validatePayerExists(
        body.payer_id,
        userContext.requestId,
        userContext.userId
      )
    }

    // Merge partial updates with existing data
    const updatedProvisionData: ContractDomain.ContractProvision = {
      ...existing.properties,
      ...body,
      id: provisionId // Ensure id is immutable
    }

    // Validate with schema
    const validatedProvision =
      ContractDomain.validators.ContractProvisionSchema.parse(
        updatedProvisionData
      )

    // Update document in Elasticsearch
    await this.environment.dataService.createOrUpdateDocument(
      this.appConfigEntity.getEsIndex('contract_provisions'),
      provisionId,
      validatedProvision,
      userContext.requestId,
      userContext.userId
    )

    this.logger.info({
      message: 'Successfully updated provision',
      requestId: userContext.requestId,
      userId: userContext.userId,
      metadata: {
        provisionId,
        contractId: validatedProvision.contract_id
      }
    })

    return validatedProvision
  }

  /**
   * Delete a provision
   */
  async deleteProvision(
    provisionId: string,
    userContext: UserDomain.UserContext
  ): Promise<{ message: string }> {
    // Verify provision exists
    const existing = await this.environment.dataService
      .getDocument(
        this.appConfigEntity.getEsIndex('contract_provisions'),
        provisionId,
        userContext.requestId,
        userContext.userId
      )
      .catch(error => {
        if (error instanceof NotFoundError) {
          throw new NotFoundError(`Provision with ID ${provisionId} not found`)
        }
        throw error
      })

    if (!existing?.properties) {
      throw new NotFoundError(`Provision with ID ${provisionId} not found`)
    }

    // Delete from Elasticsearch
    await this.environment.dataService.deleteDocument(
      this.appConfigEntity.getEsIndex('contract_provisions'),
      provisionId,
      userContext.requestId,
      userContext.userId
    )

    this.logger.info({
      message: 'Successfully deleted provision',
      requestId: userContext.requestId,
      userId: userContext.userId,
      metadata: {
        provisionId,
        contractId: existing.properties.contract_id
      }
    })

    return {
      message: `Provision ${provisionId} deleted successfully`
    }
  }

  /**
   * Retrieve a single modifier by ID
   */
  async getOneModifier(
    modifierId: string,
    userContext: UserDomain.UserContext
  ): Promise<ContractDomain.ContractModifier> {
    const modifier = await this.environment.dataService
      .getDocument(
        this.appConfigEntity.getEsIndex('contract_modifiers'),
        modifierId,
        userContext.requestId,
        userContext.userId
      )
      .catch(error => {
        if (error instanceof NotFoundError) {
          throw new NotFoundError(`Modifier with ID ${modifierId} not found`)
        }
        throw error
      })

    if (!modifier?.properties) {
      throw new NotFoundError(`Modifier with ID ${modifierId} not found`)
    }

    return modifier.properties
  }

  /**
   * Create a new modifier
   */
  async createModifier(
    body: Omit<ContractDomain.ContractModifier, 'id'>,
    userContext: UserDomain.UserContext
  ): Promise<ContractDomain.ContractModifier> {
    // Validate contract exists
    await this._validateContractExists(body.contract_id, userContext)

    // Validate payer exists
    await this._validatePayerExists(
      body.payer_id,
      userContext.requestId,
      userContext.userId
    )

    // Generate UUID for the new modifier
    const modifierId = uuidv4().toString()

    const modifierData: ContractDomain.ContractModifier = {
      ...body,
      id: modifierId
    }

    // Validate with schema
    const validatedModifier =
      ContractDomain.validators.ContractModifierSchema.parse(modifierData)

    // Create document in Elasticsearch
    await this.environment.dataService.createOrUpdateDocument(
      this.appConfigEntity.getEsIndex('contract_modifiers'),
      modifierId,
      validatedModifier,
      userContext.requestId,
      userContext.userId
    )

    this.logger.info({
      message: 'Successfully created modifier',
      requestId: userContext.requestId,
      userId: userContext.userId,
      metadata: {
        modifierId,
        contractId: validatedModifier.contract_id
      }
    })

    return validatedModifier
  }

  /**
   * Update an existing modifier
   */
  async updateModifier(
    modifierId: string,
    body: ContractDomain.ContractModifierPutRequest,
    userContext: UserDomain.UserContext
  ): Promise<ContractDomain.ContractModifier> {
    // Fetch existing modifier to ensure it exists
    const existing = await this.environment.dataService
      .getDocument(
        this.appConfigEntity.getEsIndex('contract_modifiers'),
        modifierId,
        userContext.requestId,
        userContext.userId
      )
      .catch(error => {
        if (error instanceof NotFoundError) {
          throw new NotFoundError(`Modifier with ID ${modifierId} not found`)
        }
        throw error
      })

    if (!existing?.properties) {
      throw new NotFoundError(`Modifier with ID ${modifierId} not found`)
    }

    // Validate contract_id if being updated
    if (
      body.contract_id &&
      body.contract_id !== existing.properties.contract_id
    ) {
      await this._validateContractExists(body.contract_id, userContext)
    }

    // Validate payer_id if being updated
    if (body.payer_id && body.payer_id !== existing.properties.payer_id) {
      await this._validatePayerExists(
        body.payer_id,
        userContext.requestId,
        userContext.userId
      )
    }

    // Merge partial updates with existing data
    const updatedModifierData: ContractDomain.ContractModifier = {
      ...existing.properties,
      ...body,
      id: modifierId // Ensure id is immutable
    }

    // Validate with schema
    const validatedModifier =
      ContractDomain.validators.ContractModifierSchema.parse(
        updatedModifierData
      )

    // Update document in Elasticsearch
    await this.environment.dataService.createOrUpdateDocument(
      this.appConfigEntity.getEsIndex('contract_modifiers'),
      modifierId,
      validatedModifier,
      userContext.requestId,
      userContext.userId
    )

    this.logger.info({
      message: 'Successfully updated modifier',
      requestId: userContext.requestId,
      userId: userContext.userId,
      metadata: {
        modifierId,
        contractId: validatedModifier.contract_id
      }
    })

    return validatedModifier
  }

  /**
   * Delete a modifier
   */
  async deleteModifier(
    modifierId: string,
    userContext: UserDomain.UserContext
  ): Promise<{ message: string }> {
    // Verify modifier exists
    const existing = await this.environment.dataService
      .getDocument(
        this.appConfigEntity.getEsIndex('contract_modifiers'),
        modifierId,
        userContext.requestId,
        userContext.userId
      )
      .catch(error => {
        if (error instanceof NotFoundError) {
          throw new NotFoundError(`Modifier with ID ${modifierId} not found`)
        }
        throw error
      })

    if (!existing?.properties) {
      throw new NotFoundError(`Modifier with ID ${modifierId} not found`)
    }

    // Delete from Elasticsearch
    await this.environment.dataService.deleteDocument(
      this.appConfigEntity.getEsIndex('contract_modifiers'),
      modifierId,
      userContext.requestId,
      userContext.userId
    )

    this.logger.info({
      message: 'Successfully deleted modifier',
      requestId: userContext.requestId,
      userId: userContext.userId,
      metadata: {
        modifierId,
        contractId: existing.properties.contract_id
      }
    })

    return {
      message: `Modifier ${modifierId} deleted successfully`
    }
  }

  /**
   * Delete a contract and all its associated data (modifiers, standard charges, provisions).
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

    // Step 2: Delete all child entities using delete-by-query
    const childDeletionResults: {
      modifiers: CommonDomain.EntityDeletionResult
      charges: CommonDomain.EntityDeletionResult
      provisions: CommonDomain.EntityDeletionResult
    } = {
      modifiers: { deleted: 0, errors: [] },
      charges: { deleted: 0, errors: [] },
      provisions: { deleted: 0, errors: [] }
    }

    const childDeletionRetryPlans: Record<
      'modifiers' | 'charges' | 'provisions',
      ContractChildDeleteRetryPlan
    > = {
      modifiers: {
        label: 'contract modifiers',
        index: this.appConfigEntity.getEsIndex('contract_modifiers'),
        docIds: new Set<string>(),
        scanForRemaining: false
      },
      charges: {
        label: 'contract standard charges',
        index: this.appConfigEntity.getEsIndex('contract_standard_charges'),
        docIds: new Set<string>(),
        scanForRemaining: false
      },
      provisions: {
        label: 'contract provisions',
        index: this.appConfigEntity.getEsIndex('contract_provisions'),
        docIds: new Set<string>(),
        scanForRemaining: false
      }
    }

    // Delete-by-query request body
    const DELETE_QUERY = {
      query: {
        term: {
          contract_id: contractId
        }
      }
    }

    // Step 2a: Delete contract modifiers
    try {
      this.logger.info({
        message: 'Deleting contract modifiers',
        requestId: userContext.requestId,
        userId: userContext.userId,
        metadata: { contractId }
      })

      const modifiersResult =
        await this.environment.dataService.deleteByQueryDocuments(
          this.appConfigEntity.getEsIndex('contract_modifiers'),
          DELETE_QUERY,
          userContext.requestId,
          userContext.userId
        )

      childDeletionResults.modifiers.deleted = modifiersResult.deleted

      // Map failures to error format
      if (modifiersResult.failures.length > 0) {
        childDeletionResults.modifiers.errors = modifiersResult.failures.map(
          failure => ({
            _id: failure._id || failure.id || 'unknown',
            error: 'deletion_failed',
            message: failure.cause?.reason || failure.error || 'Unknown error'
          })
        )

        for (const failure of modifiersResult.failures) {
          const failedDocId = failure._id || failure.id

          if (failedDocId) {
            childDeletionRetryPlans.modifiers.docIds.add(failedDocId)
            continue
          }

          childDeletionRetryPlans.modifiers.scanForRemaining = true
        }
      }

      this.logger.info({
        message: 'Completed contract modifiers deletion',
        requestId: userContext.requestId,
        userId: userContext.userId,
        metadata: {
          contractId,
          deleted: modifiersResult.deleted,
          failures: modifiersResult.failures.length
        }
      })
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

      childDeletionResults.modifiers.errors.push({
        _id: contractId,
        error: 'deletion_failed',
        message: getExceptionMessage(error)
      })
      childDeletionRetryPlans.modifiers.scanForRemaining = true
    }

    // Step 2b: Delete contract standard charges
    try {
      this.logger.info({
        message: 'Deleting contract standard charges',
        requestId: userContext.requestId,
        userId: userContext.userId,
        metadata: { contractId }
      })

      const chargesResult =
        await this.environment.dataService.deleteByQueryDocuments(
          this.appConfigEntity.getEsIndex('contract_standard_charges'),
          DELETE_QUERY,
          userContext.requestId,
          userContext.userId
        )

      childDeletionResults.charges.deleted = chargesResult.deleted

      // Map failures to error format
      if (chargesResult.failures.length > 0) {
        childDeletionResults.charges.errors = chargesResult.failures.map(
          failure => ({
            _id: failure._id || failure.id || 'unknown',
            error: 'deletion_failed',
            message: failure.cause?.reason || failure.error || 'Unknown error'
          })
        )

        for (const failure of chargesResult.failures) {
          const failedDocId = failure._id || failure.id

          if (failedDocId) {
            childDeletionRetryPlans.charges.docIds.add(failedDocId)
            continue
          }

          childDeletionRetryPlans.charges.scanForRemaining = true
        }
      }

      this.logger.info({
        message: 'Completed contract standard charges deletion',
        requestId: userContext.requestId,
        userId: userContext.userId,
        metadata: {
          contractId,
          deleted: chargesResult.deleted,
          failures: chargesResult.failures.length
        }
      })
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

      childDeletionResults.charges.errors.push({
        _id: contractId,
        error: 'deletion_failed',
        message: getExceptionMessage(error)
      })
      childDeletionRetryPlans.charges.scanForRemaining = true
    }

    // Step 2c: Delete contract provisions
    try {
      this.logger.info({
        message: 'Deleting contract provisions',
        requestId: userContext.requestId,
        userId: userContext.userId,
        metadata: { contractId }
      })

      const provisionsResult =
        await this.environment.dataService.deleteByQueryDocuments(
          this.appConfigEntity.getEsIndex('contract_provisions'),
          DELETE_QUERY,
          userContext.requestId,
          userContext.userId
        )

      childDeletionResults.provisions.deleted = provisionsResult.deleted

      // Map failures to error format
      if (provisionsResult.failures.length > 0) {
        childDeletionResults.provisions.errors = provisionsResult.failures.map(
          failure => ({
            _id: failure._id || failure.id || 'unknown',
            error: 'deletion_failed',
            message: failure.cause?.reason || failure.error || 'Unknown error'
          })
        )

        for (const failure of provisionsResult.failures) {
          const failedDocId = failure._id || failure.id

          if (failedDocId) {
            childDeletionRetryPlans.provisions.docIds.add(failedDocId)
            continue
          }

          childDeletionRetryPlans.provisions.scanForRemaining = true
        }
      }

      this.logger.info({
        message: 'Completed contract provisions deletion',
        requestId: userContext.requestId,
        userId: userContext.userId,
        metadata: {
          contractId,
          deleted: provisionsResult.deleted,
          failures: provisionsResult.failures.length
        }
      })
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

      childDeletionResults.provisions.errors.push({
        _id: contractId,
        error: 'deletion_failed',
        message: getExceptionMessage(error)
      })
      childDeletionRetryPlans.provisions.scanForRemaining = true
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
    const contractErrors: CommonDomain.DeletionError[] = []

    try {
      this.logger.info({
        message: 'Deleting contract',
        requestId: userContext.requestId,
        userId: userContext.userId,
        metadata: { contractId }
      })

      await this.environment.dataService.deleteDocument(
        this.appConfigEntity.getEsIndex('truepay_contracts'),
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

      if (
        Object.values(childDeletionRetryPlans).some(
          plan => plan.docIds.size > 0 || plan.scanForRemaining
        )
      ) {
        this._scheduleOrphanedContractResourceDeleteRetry(
          contractId,
          Object.values(childDeletionRetryPlans),
          userContext
        )
      }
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
   * Maps 'publish' action to 'active' status, 'deactivate' action to 'inactive' status, and 'draft' action to 'draft' status.
   * Throws NotFoundError if contract doesn't exist.
   */
  async updateContractStatus(
    params: ContractDomain.ContractsStatusParams,
    userContext: UserDomain.UserContext
  ): Promise<ContractDomain.Contract> {
    const { contractId, status: action } = params

    // Map action to actual status value
    const statusMap: Record<
      'publish' | 'deactivate' | 'draft',
      ContractDomain.ContractStatusEnum
    > = {
      publish: 'active',
      deactivate: 'inactive',
      draft: 'draft'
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

    // Prevent activating a contract that has no organizations
    if (
      action === 'publish' &&
      (!existingContract.organization_ids ||
        existingContract.organization_ids.length === 0)
    ) {
      this.logger.warn({
        message: 'Cannot activate contract with no organizations',
        requestId: userContext.requestId,
        userId: userContext.userId,
        metadata: {
          contractId,
          action,
          organizationIdsCount: existingContract.organization_ids?.length ?? 0
        }
      })
      throw new ValidationError(
        'Cannot activate a contract with no associated organizations'
      )
    }

    // Update status
    const updatedContract: ContractDomain.Contract = {
      ...existingContract,
      status: newStatus,
      status_updated_at: new Date().toISOString()
    }

    // Validate with schema
    const validatedContract =
      ContractDomain.validators.ContractSchema.parse(updatedContract)

    // Update document in Elasticsearch
    await this.environment.dataService.createOrUpdateDocument(
      this.appConfigEntity.getEsIndex('truepay_contracts'),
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
        this.appConfigEntity.getEsIndex('contract_standard_charges'),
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
    const chargeData =
      await this.environment.contractService.normalizeStandardChargeDisplayNames(
        {
          ...body,
          id: chargeId
        },
        userContext
      )

    // Create document
    await this.environment.dataService.createOrUpdateDocument(
      this.appConfigEntity.getEsIndex('contract_standard_charges'),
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
        this.appConfigEntity.getEsIndex('contract_standard_charges'),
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
    const updatedChargeData =
      await this.environment.contractService.normalizeUpdatedStandardChargeDisplayNames(
        {
          ...existingCharge.properties,
          id: chargeId
        },
        body,
        userContext
      )

    // Update document
    await this.environment.dataService.createOrUpdateDocument(
      this.appConfigEntity.getEsIndex('contract_standard_charges'),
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
        this.appConfigEntity.getEsIndex('contract_standard_charges'),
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
      this.appConfigEntity.getEsIndex('contract_standard_charges'),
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
  async writeProgress(
    data: ContractDomain.ContractUploadProgress
  ): Promise<void> {
    // Ensure files directory exists
    await fs.promises.mkdir(this.FILES_FOLDER, { recursive: true })

    const progressPath = this._getProgressFilePath(data.fileId)

    // Write directly to progress file
    await fs.promises.writeFile(progressPath, JSON.stringify(data), 'utf-8')
  }

  /**
   * Read progress data from file
   */
  async readProgress(
    contractId: string
  ): Promise<ContractDomain.ContractUploadProgress | null> {
    // Convert contractId to deterministic fileId
    const fileId = this._generateFileIdFromContractId(contractId)
    const progressPath = this._getProgressFilePath(fileId)

    try {
      const content = await fs.promises.readFile(progressPath, 'utf-8')
      const parsed = JSON.parse(content)
      return ContractDomain.validators.ContractUploadProgressSchema.parse(
        parsed
      )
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
  ): Promise<ContractDomain.ContractUploadResult> {
    // Generate deterministic fileId from contractId using UUID v5
    const fileId = this._generateFileIdFromContractId(params.contractId)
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
      status: 'uploading',
      status_updated_at: new Date().toISOString()
    }

    const validatedContract =
      ContractDomain.validators.ContractSchema.parse(updatedContract)

    await this.environment.dataService.createOrUpdateDocument(
      this.appConfigEntity.getEsIndex('truepay_contracts'),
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

            // Write chunk to file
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

            // LOCAL DEVELOPMENT ONLY: Artificial delay to test smoothness of progress updates
            if (this.appConfig.nodeEnv === 'local') {
              file.pause()
              await new Promise(resolve => setTimeout(resolve, 50))
              file.resume()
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

      // Validate that the uploaded file looks like a CSV before triggering pipeline
      await this._validateFileIsCsvLike(filePath)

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

      const payer = await this.getOnePayer(
        { id: processingContract.payer_id },
        {
          requestId: requestId,
          userId: userId
        }
      )

      if (!payer) {
        throw new NotFoundError(
          `Payer with ID ${processingContract.payer_id} not found after file upload`
        )
      }

      const processingUpdatedContract: ContractDomain.Contract = {
        ...processingContract,
        status: 'processing',
        status_updated_at: new Date().toISOString()
      }

      const validatedProcessingContract =
        ContractDomain.validators.ContractSchema.parse(
          processingUpdatedContract
        )

      await this.environment.dataService.createOrUpdateDocument(
        this.appConfigEntity.getEsIndex('truepay_contracts'),
        params.contractId,
        validatedProcessingContract,
        requestId || 'unknown',
        userId || 'unknown'
      )

      // Trigger chargemaster processing workflow (if enabled)
      const filename = this.getContractFilename(fileId)

      await this.environment.dataService
        .chargemasterProcessing(
          filename,
          contract.id,
          contract.payer_id,
          payer.payer_name,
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
      } satisfies ContractDomain.ContractUploadResult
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
            status: 'uploading-error',
            status_updated_at: new Date().toISOString()
          }

          const validatedErrorContract =
            ContractDomain.validators.ContractSchema.parse(errorUpdatedContract)

          await this.environment.dataService.createOrUpdateDocument(
            this.appConfigEntity.getEsIndex('truepay_contracts'),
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
   * Validate that the first 10 non-empty lines of an uploaded file look like CSV.
   * Tries comma, tab, and semicolon as possible delimiters and requires all sampled
   * lines to share the same column count (≥ 2) for at least one delimiter.
   * Throws ValidationError when the file does not match any CSV-like structure.
   */
  private async _validateFileIsCsvLike(filePath: string): Promise<void> {
    const LINES_TO_CHECK = 10
    const MAX_BYTES = 64 * 1024 // Read at most 64 KB to find the first 10 lines

    // Read a leading chunk of the file
    let chunk: Buffer
    const fd = await fs.promises.open(filePath, 'r')
    try {
      const buffer = Buffer.alloc(MAX_BYTES)
      const { bytesRead } = await fd.read(buffer, 0, MAX_BYTES, 0)
      chunk = buffer.subarray(0, bytesRead)
    } finally {
      await fd.close()
    }

    const lines = chunk
      .toString('utf8')
      .split(/\r?\n/)
      .map(l => l.trim())
      .filter(l => l.length > 0)
      .slice(0, LINES_TO_CHECK)

    if (lines.length === 0) {
      throw new ValidationError(
        'Uploaded file appears to be empty. Please upload a valid CSV file.'
      )
    }

    /**
     * Count columns in a single CSV row while respecting double-quoted fields.
     * A quoted field may contain the delimiter or escaped quotes ("").
     * Returns the number of fields found.
     */
    const countColumns = (line: string, delimiter: string): number => {
      let count = 1
      let inQuotes = false

      for (let i = 0; i < line.length; i++) {
        const ch = line[i]

        if (inQuotes) {
          if (ch === '"') {
            // Escaped quote ("") — peek ahead
            if (line[i + 1] === '"') {
              i++ // skip second quote
            } else {
              inQuotes = false
            }
          }
        } else {
          if (ch === '"') {
            inQuotes = true
          } else if (line.startsWith(delimiter, i)) {
            count++
            i += delimiter.length - 1 // account for multi-char delimiters (e.g. future-proofing)
          }
        }
      }

      return count
    }

    const delimiters = [',', '\t', ';']
    const isConsistentCsv = delimiters.some(delimiter => {
      const columnCounts = lines.map(l => countColumns(l, delimiter))
      const firstCount = columnCounts[0]
      return firstCount >= 2 && columnCounts.every(c => c === firstCount)
    })

    if (!isConsistentCsv) {
      throw new ValidationError(
        'Uploaded file does not appear to be a valid CSV. ' +
          'Please upload a .csv file or a file with comma-separated values.'
      )
    }
  }

  /**
   * Generate a deterministic fileId from contractId using UUID v5
   * This ensures the same contractId always produces the same fileId,
   * enabling progress tracking for uploads
   */
  private _generateFileIdFromContractId(contractId: string): string {
    return uuidv5(contractId, this.FILE_NAMESPACE)
  }

  /**
   * Schedules a best-effort retry for orphaned contract child resource deletions.
   */

  private _scheduleOrphanedContractResourceDeleteRetry(
    contractId: string,
    retryPlans: ContractChildDeleteRetryPlan[],
    userContext: UserDomain.UserContext
  ): void {
    void this._retryDeleteOrphanedContractResources(
      contractId,
      retryPlans,
      userContext
    ).catch(error => {
      this.logger.error({
        message: 'Orphaned contract resource retry failed',
        requestId: userContext.requestId,
        userId: userContext.userId,
        metadata: {
          contractId,
          error: getExceptionMessage(error)
        }
      })
    })
  }

  /**
   * Retries orphaned child resource deletions using known failed IDs or a follow-up scan.
   */

  private async _retryDeleteOrphanedContractResources(
    contractId: string,
    retryPlans: ContractChildDeleteRetryPlan[],
    userContext: UserDomain.UserContext
  ): Promise<void> {
    const activePlans = retryPlans.filter(
      plan => plan.docIds.size > 0 || plan.scanForRemaining
    )

    if (activePlans.length === 0) {
      return
    }

    this.logger.info({
      message: 'Retrying orphaned contract resource deletion',
      requestId: userContext.requestId,
      userId: userContext.userId,
      metadata: {
        contractId,
        resourceTypes: activePlans.map(plan => plan.label)
      }
    })

    const retryResults = await Promise.allSettled(
      activePlans.map(async plan => {
        const retryDocIds = await this._getContractChildResourceRetryDocIds(
          contractId,
          plan,
          userContext
        )

        if (retryDocIds.length === 0) {
          return
        }

        let deletedCount = 0
        const deleteErrors: CommonDomain.ServiceAiDataDeleteBulkResponse['errors'] =
          []

        for (
          let batchStartIndex = 0;
          batchStartIndex < retryDocIds.length;
          batchStartIndex += CONTRACT_CHILD_RETRY_DELETE_BATCH_SIZE
        ) {
          const batchDocIds = retryDocIds.slice(
            batchStartIndex,
            batchStartIndex + CONTRACT_CHILD_RETRY_DELETE_BATCH_SIZE
          )

          const batchResult =
            await this.environment.dataService.bulkDeleteDocuments(
              plan.index,
              { doc_ids: batchDocIds },
              userContext.requestId,
              userContext.userId
            )

          deletedCount += batchResult.deleted ?? 0
          deleteErrors.push(...batchResult.errors)
        }

        if (deleteErrors.length > 0) {
          this.logger.error({
            message: 'Retry delete left orphaned contract resources behind',
            requestId: userContext.requestId,
            userId: userContext.userId,
            metadata: {
              contractId,
              resourceType: plan.label,
              batchCount: Math.ceil(
                retryDocIds.length / CONTRACT_CHILD_RETRY_DELETE_BATCH_SIZE
              ),
              deleted: deletedCount,
              docIds: retryDocIds,
              errors: deleteErrors
            }
          })
          return
        }

        this.logger.info({
          message: 'Retried orphaned contract resource deletion',
          requestId: userContext.requestId,
          userId: userContext.userId,
          metadata: {
            contractId,
            resourceType: plan.label,
            batchCount: Math.ceil(
              retryDocIds.length / CONTRACT_CHILD_RETRY_DELETE_BATCH_SIZE
            ),
            deleted: deletedCount,
            docIds: retryDocIds
          }
        })
      })
    )

    for (const [index, result] of retryResults.entries()) {
      if (result.status === 'fulfilled') {
        continue
      }

      const failedPlan = activePlans[index]

      this.logger.error({
        message: 'Retry delete orphaned contract resources plan failed',
        requestId: userContext.requestId,
        userId: userContext.userId,
        metadata: {
          contractId,
          resourceType: failedPlan.label,
          index: failedPlan.index,
          error: getExceptionMessage(result.reason)
        }
      })
    }
  }

  /**
   * Resolves child resource IDs that should be retried for deletion for one contract.
   */

  private async _getContractChildResourceRetryDocIds(
    contractId: string,
    retryPlan: ContractChildDeleteRetryPlan,
    userContext: UserDomain.UserContext
  ): Promise<string[]> {
    const docIds = new Set(retryPlan.docIds)

    if (retryPlan.scanForRemaining) {
      let searchAfter: unknown[] | undefined
      let hasMore = true

      while (hasMore) {
        const results = await this.environment.dataService.searchRawDocuments(
          retryPlan.index,
          {
            query: {
              term: {
                contract_id: contractId
              }
            },
            _source: ['id'],
            size: 500,
            sort: [{ _doc: 'asc' }],
            ...(searchAfter ? { search_after: searchAfter } : {})
          },
          userContext.requestId,
          userContext.userId
        )

        const hits = results.hits.hits

        for (const hit of hits) {
          const hitId = hit._id || hit._source?.id

          if (hitId) {
            docIds.add(hitId)
          }
        }

        if (hits.length < 500) {
          hasMore = false
          continue
        }

        const lastHit = hits[hits.length - 1]

        if (!lastHit.sort || lastHit.sort.length === 0) {
          hasMore = false
          continue
        }

        const nextSearchAfter = lastHit.sort

        if (
          searchAfter &&
          JSON.stringify(nextSearchAfter) === JSON.stringify(searchAfter)
        ) {
          this.logger.warn({
            message:
              'Stopping orphaned contract resource retry scan because search_after did not advance',
            requestId: userContext.requestId,
            userId: userContext.userId,
            metadata: {
              contractId,
              resourceType: retryPlan.label,
              index: retryPlan.index,
              searchAfter: nextSearchAfter
            }
          })
          hasMore = false
          continue
        }

        searchAfter = nextSearchAfter
      }
    }

    return [...docIds]
  }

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
   * True when an expired contract no longer meets the expiry conditions
   * (end date in the future AND at least one associated organization).
   * Used to auto-transition 'expired' contracts back to 'inactive' on update.
   */
  private _isNoLongerExpired(contract: ContractDomain.Contract): boolean {
    const hasFutureEndDate =
      !!contract.effective_date_end &&
      new Date(contract.effective_date_end).getTime() >= Date.now()
    const hasOrganizations =
      !!contract.organization_ids && contract.organization_ids.length > 0
    return hasFutureEndDate && hasOrganizations
  }

  /**
   * Initialize files directory if it doesn't exist
   * Only in local env as files folder is a persistent volume in other environments
   */
  private _initializeFilesDirectory(): void {
    if (this.appConfig.nodeEnv === 'local') {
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
   * Validate that a payer exists
   * @throws NotFoundError if payer doesn't exist
   */
  private async _validatePayerExists(
    payerId: string,
    requestId?: string,
    userId?: string
  ): Promise<void> {
    try {
      await this.environment.dataService.getDocument(
        this.appConfigEntity.getEsIndex('truepay_payers'),
        payerId,
        requestId,
        userId
      )
    } catch (error) {
      if (error instanceof NotFoundError) {
        // Re-throw with more specific message
        error.message = `Payer with ID ${payerId} not found`
      }
      throw error
    }
  }
}
