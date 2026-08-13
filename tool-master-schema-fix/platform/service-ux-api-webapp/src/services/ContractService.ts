import type { z } from 'zod'
import {
  NotFoundError,
  ValidationError
} from '@/library-common-resources/errors/exceptions'
import type { SearchResults } from '@/library-common-resources/utils/parsers/SearchResults'
import { ContractDomain } from '@/library-common-resources/validators/domains/Contract'
import { OrganizationDomain } from '@/library-common-resources/validators/domains/Organization'
import type { UserDomain } from '@/library-common-resources/validators/domains/User'
import { BaseEnvironment } from '@/src/environment/BaseEnvironment'
import type { DocumentUpdateArray } from '@/src/types/data-service'

/**
 * Manages contract and standard-charge display name normalization and background backfills.
 */
export class ContractService extends BaseEnvironment {
  private readonly DISPLAY_NAME_BACKFILL_PAGE_SIZE = 250
  private readonly PAYER_FETCH_BATCH_SIZE = 250
  private readonly CONTRACT_FETCH_BATCH_SIZE = 250
  private readonly ORGANIZATION_FETCH_BATCH_SIZE = 250

  /**
   * Public API Methods
   */

  async backfillMissingDisplayNames(
    userContext: UserDomain.UserContext
  ): Promise<{
    contracts: {
      scanned: number
      updated: number
    }
    standardCharges: {
      scanned: number
      updated: number
    }
  }> {
    const [contracts, standardCharges] = await Promise.all([
      this.backfillMissingContractDisplayNames(userContext),
      this.backfillMissingStandardChargeDisplayNames(userContext)
    ])

    return {
      contracts,
      standardCharges
    }
  }

  /**
   * Throws a ValidationError when another contract already uses this name
   * within at least one of the given organizations. Comparison is
   * case-insensitive/trimmed since `contract_name` is an unanalyzed ES
   * keyword field and would otherwise only catch byte-for-byte matches.
   */
  async assertContractNameIsUnique(
    contractName: string,
    organizationIds: string[],
    userContext: UserDomain.UserContext,
    excludeContractId?: string
  ): Promise<void> {
    if (organizationIds.length === 0) {
      return
    }

    // Filter expressions are parsed from "field:operator:value" strings, so
    // build the params via an empty parse (for pagination/sort defaults) and
    // append the already-typed filter object directly, mirroring
    // getOneContract's id filter below.
    const baseListParams =
      ContractDomain.validators.ContractsGetListParamsSchema.parse({})

    const listParams: ContractDomain.ContractsGetListParams = {
      ...baseListParams,
      filter: baseListParams.filter.concat({
        field: 'organization_ids',
        operator: 'includes',
        value: organizationIds.join(',')
      })
    }

    const results =
      await this.environment.dataService.searchDocumentsByListParams(
        this.appConfigEntity.getEsIndex('truepay_contracts'),
        listParams,
        userContext
      )

    const { validItems: candidates } = results.parseHits(
      ContractDomain.validators.ContractSchema,
      { strategy: 'filter' }
    )
    const normalizedName = contractName.trim().toLowerCase()

    const isDuplicate = candidates.some(
      candidate =>
        candidate.id !== excludeContractId &&
        candidate.contract_name.trim().toLowerCase() === normalizedName
    )

    if (isDuplicate) {
      throw new ValidationError(
        `A contract named "${contractName}" already exists for this organization`,
        undefined,
        ContractDomain.CONTRACT_NAME_DUPLICATE_META
      )
    }
  }

  /**
   * Resolves and persists display names for a contract document.
   */
  async normalizeContractDisplayNames(
    contractData: ContractDomain.Contract,
    userContext: UserDomain.UserContext
  ): Promise<ContractDomain.Contract> {
    const [payerName, organizationNames] = await Promise.all([
      this.resolvePayerNameStrict(contractData.payer_id, userContext),
      this.resolveOrganizationNamesStrict(
        contractData.organization_ids ?? [],
        userContext
      )
    ])

    return ContractDomain.validators.ContractSchema.parse({
      ...contractData,
      payer_name: payerName,
      organization_names:
        organizationNames.length > 0 ? organizationNames : undefined
    })
  }

  /**
   * Merges contract updates and refreshes denormalized display names when needed.
   */
  async normalizeUpdatedContractDisplayNames(
    existingContract: ContractDomain.Contract,
    updates: ContractDomain.ContractsPutRequest,
    userContext: UserDomain.UserContext
  ): Promise<ContractDomain.Contract> {
    const mergedContract: ContractDomain.Contract = {
      ...existingContract,
      ...updates,
      id: existingContract.id
    }

    const shouldRefreshPayerName =
      existingContract.payer_id !== mergedContract.payer_id ||
      !mergedContract.payer_name

    const shouldRefreshOrganizationNames =
      !this.areStringArraysEqual(
        existingContract.organization_ids ?? [],
        mergedContract.organization_ids ?? []
      ) ||
      ((mergedContract.organization_ids?.length ?? 0) > 0 &&
        (!Array.isArray(mergedContract.organization_names) ||
          mergedContract.organization_names.length !==
            (mergedContract.organization_ids?.length ?? 0)))

    const [payerName, organizationNames] = await Promise.all([
      shouldRefreshPayerName
        ? this.resolvePayerNameStrict(mergedContract.payer_id, userContext)
        : Promise.resolve(mergedContract.payer_name),
      shouldRefreshOrganizationNames
        ? this.resolveOrganizationNamesStrict(
            mergedContract.organization_ids ?? [],
            userContext
          )
        : Promise.resolve(mergedContract.organization_names ?? [])
    ])

    return ContractDomain.validators.ContractSchema.parse({
      ...mergedContract,
      payer_name: payerName,
      organization_names:
        organizationNames.length > 0 ? organizationNames : undefined
    })
  }

  /**
   * Resolves and persists display names for a newly created standard charge.
   */
  async normalizeStandardChargeDisplayNames(
    chargeData: ContractDomain.ContractStandardCharge,
    userContext: UserDomain.UserContext
  ): Promise<ContractDomain.ContractStandardCharge> {
    const [payerName, contractName] = await Promise.all([
      this.resolvePayerNameStrict(chargeData.payer_id, userContext),
      this.resolveContractNameStrict(chargeData.contract_id, userContext)
    ])

    return ContractDomain.validators.ContractStandardChargeSchema.parse({
      ...chargeData,
      payer_name: payerName,
      contract_name: contractName
    })
  }

  /**
   * Merges charge updates and refreshes denormalized display names when needed.
   */
  async normalizeUpdatedStandardChargeDisplayNames(
    existingCharge: ContractDomain.ContractStandardCharge,
    updates: ContractDomain.ContractStandardChargePutRequest,
    userContext: UserDomain.UserContext
  ): Promise<ContractDomain.ContractStandardCharge> {
    const mergedCharge: ContractDomain.ContractStandardCharge = {
      ...existingCharge,
      ...updates,
      id: existingCharge.id
    }

    if (
      !this.shouldRefreshStandardChargeDisplayNames(
        existingCharge,
        mergedCharge
      )
    ) {
      return ContractDomain.validators.ContractStandardChargeSchema.parse(
        mergedCharge
      )
    }

    return this.normalizeStandardChargeDisplayNames(mergedCharge, userContext)
  }

  /**
   * Backfills display names for a single standard charge without failing when references cannot be found.
   */
  async hydrateStandardChargeDisplayNames(
    chargeData: ContractDomain.ContractStandardCharge,
    userContext: UserDomain.UserContext
  ): Promise<ContractDomain.ContractStandardCharge> {
    if (chargeData.payer_name && chargeData.contract_name) {
      return chargeData
    }

    const [payerName, contractName] = await Promise.all([
      chargeData.payer_name
        ? Promise.resolve(chargeData.payer_name)
        : this.resolvePayerNameIfExists(chargeData.payer_id, userContext),
      chargeData.contract_name
        ? Promise.resolve(chargeData.contract_name)
        : this.resolveContractNameIfExists(chargeData.contract_id, userContext)
    ])

    if (!payerName && !contractName) {
      return chargeData
    }

    return {
      ...chargeData,
      payer_name: payerName ?? chargeData.payer_name,
      contract_name: contractName ?? chargeData.contract_name
    }
  }

  /**
   * Backfills missing display names across a standard charge list using batched lookups.
   */
  async hydrateStandardChargeDisplayNamesBatch(
    charges: ContractDomain.ContractStandardCharge[],
    userContext: UserDomain.UserContext
  ): Promise<ContractDomain.ContractStandardCharge[]> {
    const payerIds = [
      ...new Set(
        charges
          .filter(charge => !charge.payer_name)
          .map(charge => charge.payer_id)
      )
    ]

    const contractIds = [
      ...new Set(
        charges
          .filter(charge => !charge.contract_name)
          .map(charge => charge.contract_id)
      )
    ]

    if (payerIds.length === 0 && contractIds.length === 0) {
      return charges
    }

    const [payerNamesById, contractNamesById] = await Promise.all([
      this.getPayerNamesById(payerIds, userContext),
      this.getContractNamesById(contractIds, userContext)
    ])

    return charges.map(charge => {
      if (charge.payer_name && charge.contract_name) {
        return charge
      }

      return {
        ...charge,
        payer_name: payerNamesById.get(charge.payer_id) ?? charge.payer_name,
        contract_name:
          contractNamesById.get(charge.contract_id) ?? charge.contract_name
      }
    })
  }

  /**
   * Backfills missing payer and organization display names across a contract list using batched lookups.
   */
  async hydrateContractDisplayNamesBatch(
    contracts: ContractDomain.Contract[],
    userContext: UserDomain.UserContext
  ): Promise<ContractDomain.Contract[]> {
    const payerIds = [
      ...new Set(
        contracts
          .filter(contract => !contract.payer_name)
          .map(contract => contract.payer_id)
      )
    ]

    const organizationIds = [
      ...new Set(
        contracts.flatMap(contract =>
          this.shouldBackfillContractOrganizationNames(contract)
            ? (contract.organization_ids ?? [])
            : []
        )
      )
    ]

    if (payerIds.length === 0 && organizationIds.length === 0) {
      return contracts
    }

    const [payerNamesById, organizationNamesById] = await Promise.all([
      this.getPayerNamesById(payerIds, userContext),
      this.getOrganizationNamesById(organizationIds, userContext)
    ])

    return contracts.map(contract => {
      const payerName =
        payerNamesById.get(contract.payer_id) ?? contract.payer_name
      const organizationNames = this.resolveHydratedOrganizationNames(
        contract,
        organizationNamesById
      )

      if (
        payerName === contract.payer_name &&
        this.areOptionalStringArraysEqual(
          organizationNames,
          contract.organization_names
        )
      ) {
        return contract
      }

      return {
        ...contract,
        payer_name: payerName,
        organization_names: organizationNames
      }
    })
  }

  /**
   * Private Implementation
   */

  /**
   * Fetches contract names for the provided contract IDs and returns them keyed by contract ID.
   */
  private async getContractNamesById(
    contractIds: string[],
    userContext: UserDomain.UserContext
  ): Promise<Map<string, string>> {
    const uniqueContractIds = [...new Set(contractIds)]

    const contractIdBatches: string[][] = []
    for (
      let index = 0;
      index < uniqueContractIds.length;
      index += this.CONTRACT_FETCH_BATCH_SIZE
    ) {
      contractIdBatches.push(
        uniqueContractIds.slice(index, index + this.CONTRACT_FETCH_BATCH_SIZE)
      )
    }

    const batchResults = await Promise.all(
      contractIdBatches.map(batchIds =>
        this.environment.dataService.searchDocuments(
          this.appConfigEntity.getEsIndex('truepay_contracts'),
          {
            query: {
              bool: {
                should: [
                  {
                    ids: {
                      values: batchIds
                    }
                  },
                  {
                    terms: {
                      id: batchIds
                    }
                  }
                ],
                minimum_should_match: 1
              }
            },
            size: batchIds.length
          },
          userContext.requestId,
          userContext.userId
        )
      )
    )

    const contractEntries = batchResults.flatMap(searchResults =>
      this.parseBackfillHits(
        searchResults,
        ContractDomain.validators.ContractSchema,
        'contract lookup'
      ).map(contract => [contract.id, contract.contract_name] as const)
    )

    return new Map(contractEntries)
  }

  /**
   * Fetches organization names for the provided organization IDs and returns them keyed by organization ID.
   */
  private async getOrganizationNamesById(
    organizationIds: string[],
    userContext: UserDomain.UserContext
  ): Promise<Map<string, string>> {
    const uniqueOrganizationIds = [...new Set(organizationIds)]

    const organizationIdBatches: string[][] = []
    for (
      let index = 0;
      index < uniqueOrganizationIds.length;
      index += this.ORGANIZATION_FETCH_BATCH_SIZE
    ) {
      organizationIdBatches.push(
        uniqueOrganizationIds.slice(
          index,
          index + this.ORGANIZATION_FETCH_BATCH_SIZE
        )
      )
    }

    const batchResults = await Promise.all(
      organizationIdBatches.map(batchIds =>
        this.environment.dataService.searchDocuments(
          this.appConfigEntity.getEsIndex('organizations'),
          {
            query: {
              ids: {
                values: batchIds
              }
            },
            size: batchIds.length
          },
          userContext.requestId,
          userContext.userId
        )
      )
    )

    const organizationEntries = batchResults.flatMap(searchResults =>
      searchResults
        .parseHits(OrganizationDomain.validators.OrganizationSchema)
        .flatMap(organization =>
          typeof organization.name === 'string' && organization.name.length > 0
            ? ([[organization.id, organization.name]] as const)
            : []
        )
    )

    return new Map(organizationEntries)
  }

  /**
   * Fetches payer names for the provided payer IDs and returns them keyed by payer ID.
   */
  private async getPayerNamesById(
    payerIds: string[],
    userContext: UserDomain.UserContext
  ): Promise<Map<string, string>> {
    const uniquePayerIds = [...new Set(payerIds)]

    const payerIdBatches: string[][] = []
    for (
      let index = 0;
      index < uniquePayerIds.length;
      index += this.PAYER_FETCH_BATCH_SIZE
    ) {
      payerIdBatches.push(
        uniquePayerIds.slice(index, index + this.PAYER_FETCH_BATCH_SIZE)
      )
    }

    const batchResults = await Promise.all(
      payerIdBatches.map(batchIds =>
        this.environment.dataService.searchDocuments(
          this.appConfigEntity.getEsIndex('truepay_payers'),
          {
            query: {
              ids: {
                values: batchIds
              }
            },
            size: batchIds.length
          },
          userContext.requestId,
          userContext.userId
        )
      )
    )

    const payerEntries = batchResults.flatMap(searchResults =>
      searchResults
        .parseHits(ContractDomain.validators.PayerSchema)
        .map(payer => [payer.id, payer.payer_name] as const)
    )

    return new Map(payerEntries)
  }

  /**
   * Determines whether a standard charge update requires denormalized display names to be refreshed.
   */
  private shouldRefreshStandardChargeDisplayNames(
    existingCharge: ContractDomain.ContractStandardCharge,
    mergedCharge: ContractDomain.ContractStandardCharge
  ): boolean {
    return (
      existingCharge.payer_id !== mergedCharge.payer_id ||
      existingCharge.contract_id !== mergedCharge.contract_id ||
      !mergedCharge.payer_name ||
      !mergedCharge.contract_name
    )
  }

  /**
   * Resolves a payer name and throws when the referenced payer does not exist.
   */
  private async resolvePayerNameStrict(
    payerId: string,
    userContext: UserDomain.UserContext
  ): Promise<string> {
    const payerName = await this.resolvePayerNameIfExists(payerId, userContext)

    if (!payerName) {
      throw new NotFoundError(`Payer with ID ${payerId} not found`)
    }

    return payerName
  }

  /**
   * Resolves a payer name when available and otherwise returns null.
   */
  private async resolvePayerNameIfExists(
    payerId: string,
    userContext: UserDomain.UserContext
  ): Promise<string | null> {
    const payerNamesById = await this.getPayerNamesById([payerId], userContext)

    return payerNamesById.get(payerId) ?? null
  }

  /**
   * Resolves organization names and throws when any referenced organization does not exist.
   */
  private async resolveOrganizationNamesStrict(
    organizationIds: string[],
    userContext: UserDomain.UserContext
  ): Promise<string[]> {
    return Promise.all(
      organizationIds.map(async organizationId => {
        const organization = await this.environment.dataService
          .getDocument(
            this.appConfigEntity.getEsIndex('organizations'),
            organizationId,
            userContext.requestId,
            userContext.userId
          )
          .catch(error => {
            if (error instanceof NotFoundError) {
              error.message = `Organization with ID ${organizationId} not found`
            }

            throw error
          })

        const organizationName = organization?.properties?.name

        if (
          typeof organizationName !== 'string' ||
          organizationName.length === 0
        ) {
          throw new NotFoundError(
            `Organization with ID ${organizationId} not found`
          )
        }

        return organizationName
      })
    )
  }

  /**
   * Resolves a contract name and throws when the referenced contract does not exist.
   */
  private async resolveContractNameStrict(
    contractId: string,
    userContext: UserDomain.UserContext
  ): Promise<string> {
    const contractName = await this.resolveContractNameIfExists(
      contractId,
      userContext
    )

    if (!contractName) {
      throw new NotFoundError(`Contract with ID ${contractId} not found`)
    }

    return contractName
  }

  /**
   * Resolves a contract name when available and otherwise returns null.
   */
  private async resolveContractNameIfExists(
    contractId: string,
    userContext: UserDomain.UserContext
  ): Promise<string | null> {
    const contractNamesById = await this.getContractNamesById(
      [contractId],
      userContext
    )

    return contractNamesById.get(contractId) ?? null
  }

  private async backfillMissingContractDisplayNames(
    userContext: UserDomain.UserContext
  ): Promise<{ scanned: number; updated: number }> {
    return this.backfillMissingDocuments<ContractDomain.Contract>({
      index: this.appConfigEntity.getEsIndex('truepay_contracts'),
      query: {
        query: {
          bool: {
            should: [
              {
                bool: {
                  must_not: [{ exists: { field: 'payer_name' } }]
                }
              },
              {
                bool: {
                  must_not: [{ exists: { field: 'organization_names' } }]
                }
              }
            ],
            minimum_should_match: 1
          }
        },
        size: this.DISPLAY_NAME_BACKFILL_PAGE_SIZE,
        sort: [{ id: 'asc' }]
      },
      parse: hits =>
        this.parseBackfillHits(
          hits,
          ContractDomain.validators.ContractSchema,
          'contract display-name backfill'
        ),
      hydrate: contracts =>
        this.hydrateContractDisplayNamesBatch(contracts, userContext),
      hasChanges: (original, hydrated) =>
        original.payer_name !== hydrated.payer_name ||
        !this.areOptionalStringArraysEqual(
          original.organization_names,
          hydrated.organization_names
        ),
      requestId: userContext.requestId ?? 'unknown',
      userId: userContext.userId ?? 'unknown'
    })
  }

  private async backfillMissingStandardChargeDisplayNames(
    userContext: UserDomain.UserContext
  ): Promise<{ scanned: number; updated: number }> {
    return this.backfillMissingDocuments<ContractDomain.ContractStandardCharge>(
      {
        index: this.appConfigEntity.getEsIndex('contract_standard_charges'),
        query: {
          query: {
            bool: {
              should: [
                {
                  bool: {
                    must_not: [{ exists: { field: 'payer_name' } }]
                  }
                },
                {
                  bool: {
                    must_not: [{ exists: { field: 'contract_name' } }]
                  }
                }
              ],
              minimum_should_match: 1
            }
          },
          size: this.DISPLAY_NAME_BACKFILL_PAGE_SIZE,
          sort: [{ id: 'asc' }]
        },
        parse: hits =>
          this.parseBackfillHits(
            hits,
            ContractDomain.validators.ContractStandardChargeSchema,
            'standard charge display-name backfill'
          ),
        hydrate: charges =>
          this.hydrateStandardChargeDisplayNamesBatch(charges, userContext),
        hasChanges: (original, hydrated) =>
          original.payer_name !== hydrated.payer_name ||
          original.contract_name !== hydrated.contract_name,
        requestId: userContext.requestId ?? 'unknown',
        userId: userContext.userId ?? 'unknown'
      }
    )
  }

  private async backfillMissingDocuments<
    TDocument extends { id?: string | null }
  >(params: {
    index: string
    query: {
      query: Record<string, unknown>
      size: number
      sort: Array<Record<string, 'asc' | 'desc'>>
    }
    parse: (results: SearchResults) => TDocument[]
    hydrate: (documents: TDocument[]) => Promise<TDocument[]>
    hasChanges: (original: TDocument, hydrated: TDocument) => boolean
    requestId: string
    userId: string
  }): Promise<{ scanned: number; updated: number }> {
    let searchAfter: unknown[] | undefined
    let scanned = 0
    let updated = 0

    while (true) {
      const searchResults = await this.environment.dataService.searchDocuments(
        params.index,
        {
          ...params.query,
          ...(searchAfter ? { search_after: searchAfter } : {})
        },
        params.requestId,
        params.userId
      )

      const hits = searchResults.results.hits.hits

      if (hits.length === 0) {
        return { scanned, updated }
      }

      scanned += hits.length

      const originalDocuments = params.parse(searchResults)
      const hydratedDocuments = await params.hydrate(originalDocuments)
      const updates = this.buildBulkUpdates(
        originalDocuments,
        hydratedDocuments,
        params.hasChanges
      )

      if (updates.length > 0) {
        await this.environment.dataService.bulkPutDocuments(
          params.index,
          updates,
          params.requestId,
          params.userId
        )
        updated += updates.length
      }

      if (hits.length < params.query.size) {
        return { scanned, updated }
      }

      const nextSearchAfter = hits[hits.length - 1]?.sort
      if (
        !Array.isArray(nextSearchAfter) ||
        this.areUnknownArraysEqual(searchAfter, nextSearchAfter)
      ) {
        this.logger.warn({
          message:
            'Stopping contract display-name backfill because search_after did not advance',
          metadata: {
            index: params.index,
            searchAfter: nextSearchAfter
          }
        })
        return { scanned, updated }
      }

      searchAfter = nextSearchAfter
    }
  }

  private buildBulkUpdates<
    TDocument extends { id?: string | null; _documentId?: string }
  >(
    originalDocuments: TDocument[],
    hydratedDocuments: TDocument[],
    hasChanges: (original: TDocument, hydrated: TDocument) => boolean
  ): DocumentUpdateArray {
    return hydratedDocuments.flatMap((hydratedDocument, index) => {
      const originalDocument = originalDocuments[index]
      const documentId = hydratedDocument._documentId ?? hydratedDocument.id

      if (
        typeof documentId !== 'string' ||
        !hasChanges(originalDocument, hydratedDocument)
      ) {
        return []
      }

      const { _documentId: _ignoredDocumentId, ...documentBody } =
        hydratedDocument

      return [
        {
          _id: documentId,
          body: documentBody
        }
      ]
    })
  }

  /**
   * Safely parses raw search hits for backfill flows, skipping legacy-invalid documents instead of aborting the full job.
   */
  private parseBackfillHits<TSchema extends z.ZodObject<z.ZodRawShape>>(
    searchResults: SearchResults,
    schema: TSchema,
    operation: string
  ): Array<z.infer<TSchema> & { _documentId: string }> {
    return searchResults.getHits().flatMap(hit => {
      const parsedHit = schema.safeParse({
        ...hit._source,
        id: hit._source.id ?? hit._id,
        _id: hit._id
      })

      if (parsedHit.success) {
        return [
          {
            ...parsedHit.data,
            _documentId: hit._id
          }
        ]
      }

      this.logger.warn({
        message: 'Skipping invalid legacy document during contract backfill',
        metadata: {
          operation,
          documentId: hit._id,
          issues: parsedHit.error.issues
        }
      })

      return []
    })
  }

  private resolveHydratedOrganizationNames(
    contract: ContractDomain.Contract,
    organizationNamesById: Map<string, string>
  ): string[] | undefined {
    if (!this.shouldBackfillContractOrganizationNames(contract)) {
      return contract.organization_names
    }

    const organizationIds = contract.organization_ids ?? []
    const organizationNames = organizationIds
      .map(organizationId => organizationNamesById.get(organizationId))
      .filter(
        (organizationName): organizationName is string =>
          typeof organizationName === 'string'
      )

    return organizationNames.length === organizationIds.length
      ? organizationNames
      : contract.organization_names
  }

  private shouldBackfillContractOrganizationNames(
    contract: ContractDomain.Contract
  ): boolean {
    const organizationIds = contract.organization_ids ?? []

    return (
      organizationIds.length > 0 &&
      (!Array.isArray(contract.organization_names) ||
        contract.organization_names.length !== organizationIds.length)
    )
  }

  private areOptionalStringArraysEqual(
    left?: string[],
    right?: string[]
  ): boolean {
    if (!left && !right) {
      return true
    }

    if (!left || !right) {
      return false
    }

    return this.areStringArraysEqual(left, right)
  }

  private areUnknownArraysEqual(
    left: unknown[] | undefined,
    right: unknown[] | undefined
  ): boolean {
    if (!left && !right) {
      return true
    }

    if (!left || !right || left.length !== right.length) {
      return false
    }

    return left.every((value, index) => value === right[index])
  }

  private areStringArraysEqual(left: string[], right: string[]): boolean {
    if (left.length !== right.length) {
      return false
    }

    return left.every((value, index) => value === right[index])
  }
}
