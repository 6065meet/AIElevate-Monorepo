import {
  NotFoundError,
  ValidationError
} from '@/library-common-resources/errors/exceptions'
import { createFixture } from '@/library-common-resources/testing/utils'
import { SearchResults } from '@/library-common-resources/utils/parsers/SearchResults'
import type { CommonDomain } from '@/library-common-resources/validators/domains/Common'
import { ListParamsSearchResults } from '@/library-common-resources/validators/domains/Common/entities/listParams/ListParamsSearchResults'
import { ContractDomain } from '@/library-common-resources/validators/domains/Contract'
import { OrganizationDomain } from '@/library-common-resources/validators/domains/Organization'
import type { UserDomain } from '@/library-common-resources/validators/domains/User'
import { TestUtils } from '@/src/lib/tests/TestUtils'

function createPayer(payerId: string, payerName: string): ContractDomain.Payer {
  const payer = createFixture(ContractDomain.validators.PayerSchema)
  payer.id = payerId
  payer.payer_name = payerName

  return payer
}

function createContract(
  contractId: string,
  contractName: string
): ContractDomain.Contract {
  const contract = createFixture(ContractDomain.validators.ContractSchema)
  contract.id = contractId
  contract.contract_name = contractName

  return contract
}

function buildRawSearchResults(
  index: string,
  docs: Array<
    Record<string, unknown> & {
      _id?: string | null
      id?: string | null
      sort?: Array<string | number | null>
    }
  >
): CommonDomain.EsSearchResults {
  return {
    hits: {
      total: {
        value: docs.length,
        relation: 'eq'
      },
      hits: docs.map(doc => {
        const { _id, sort, ...source } = doc

        return {
          _id:
            typeof _id === 'string'
              ? _id
              : typeof source.id === 'string'
                ? source.id
                : JSON.stringify(source),
          _index: index,
          _score: null,
          _source: source,
          ...(Array.isArray(sort) ? { sort } : {})
        }
      })
    }
  }
}

function buildSearchResults(
  index: string,
  docs: Array<
    Record<string, unknown> & {
      id?: string | null
      sort?: Array<string | number | null>
    }
  >
): SearchResults {
  return new SearchResults(buildRawSearchResults(index, docs))
}

function buildListSearchResults(
  index: string,
  listParams: ContractDomain.ContractsGetListParams,
  docs: Array<Record<string, unknown> & { id?: string | null }>
): ListParamsSearchResults {
  return new ListParamsSearchResults(
    buildRawSearchResults(index, docs),
    listParams
  )
}

function extractIdsQueryValues(query: unknown): string[] | undefined {
  if (typeof query !== 'object' || query === null) {
    return undefined
  }

  const queryProperty = Reflect.get(query, 'query')

  if (typeof queryProperty !== 'object' || queryProperty === null) {
    return undefined
  }

  const idsProperty = Reflect.get(queryProperty, 'ids')

  if (typeof idsProperty !== 'object' || idsProperty === null) {
    return undefined
  }

  const valuesProperty = Reflect.get(idsProperty, 'values')

  return Array.isArray(valuesProperty)
    ? valuesProperty.filter(
        (value): value is string => typeof value === 'string'
      )
    : undefined
}

function extractContractLookupIds(query: unknown): string[] | undefined {
  if (typeof query !== 'object' || query === null) {
    return undefined
  }

  const queryProperty = Reflect.get(query, 'query')

  if (typeof queryProperty !== 'object' || queryProperty === null) {
    return undefined
  }

  const boolProperty = Reflect.get(queryProperty, 'bool')

  if (typeof boolProperty !== 'object' || boolProperty === null) {
    return extractIdsQueryValues(query)
  }

  const shouldProperty = Reflect.get(boolProperty, 'should')

  if (!Array.isArray(shouldProperty)) {
    return extractIdsQueryValues(query)
  }

  for (const clause of shouldProperty) {
    const clauseIds = extractIdsQueryValues({ query: clause })

    if (clauseIds) {
      return clauseIds
    }

    if (typeof clause !== 'object' || clause === null) {
      continue
    }

    const termsProperty = Reflect.get(clause, 'terms')

    if (typeof termsProperty !== 'object' || termsProperty === null) {
      continue
    }

    const idProperty = Reflect.get(termsProperty, 'id')

    if (Array.isArray(idProperty)) {
      return idProperty.filter(
        (value): value is string => typeof value === 'string'
      )
    }
  }

  return undefined
}

describe('ContractService', () => {
  const testEnvironment = TestUtils.createTestEnvironment()
  const contractService = testEnvironment.contractService
  const userContext = {
    requestId: 'req-123',
    userId: 'user-123'
  } satisfies UserDomain.UserContext

  beforeEach(() => {
    testEnvironment.logger.level = 'silent'
    testEnvironment.mockClear()
    vi.clearAllMocks()
  })

  describe('assertContractNameIsUnique', () => {
    const truepayContractsIndex =
      testEnvironment.appConfigEntity.getEsIndex('truepay_contracts')

    it('throws a duplicate-name ValidationError when another contract in a shared organization has the same name (case/whitespace-insensitive)', async () => {
      const existingContract = createContract('contract-existing', '  Test  ')
      existingContract.organization_ids = ['org-123']

      testEnvironment.spies.dataService
        .spyFor('searchDocumentsByListParams')
        .mockResolvedValue(
          buildListSearchResults(
            truepayContractsIndex,
            ContractDomain.validators.ContractsGetListParamsSchema.parse({}),
            [existingContract]
          )
        )

      const assertion = contractService.assertContractNameIsUnique(
        'test',
        ['org-123'],
        userContext
      )

      await expect(assertion).rejects.toThrow(ValidationError)
      await expect(assertion).rejects.toMatchObject({
        meta: ContractDomain.CONTRACT_NAME_DUPLICATE_META
      })
    })

    it('resolves without throwing when no other contract shares the name', async () => {
      testEnvironment.spies.dataService
        .spyFor('searchDocumentsByListParams')
        .mockResolvedValue(
          buildListSearchResults(
            truepayContractsIndex,
            ContractDomain.validators.ContractsGetListParamsSchema.parse({}),
            [createContract('contract-existing', 'Unrelated Contract')]
          )
        )

      await expect(
        contractService.assertContractNameIsUnique(
          'Test',
          ['org-123'],
          userContext
        )
      ).resolves.toBeUndefined()
    })

    it('excludes the contract being updated from the duplicate check', async () => {
      const existingContract = createContract('contract-123', 'Test')
      existingContract.organization_ids = ['org-123']

      testEnvironment.spies.dataService
        .spyFor('searchDocumentsByListParams')
        .mockResolvedValue(
          buildListSearchResults(
            truepayContractsIndex,
            ContractDomain.validators.ContractsGetListParamsSchema.parse({}),
            [existingContract]
          )
        )

      await expect(
        contractService.assertContractNameIsUnique(
          'Test',
          ['org-123'],
          userContext,
          'contract-123'
        )
      ).resolves.toBeUndefined()
    })

    it('skips the ES query entirely when no organizations are given', async () => {
      const searchSpy = testEnvironment.spies.dataService.spyFor(
        'searchDocumentsByListParams'
      )

      await expect(
        contractService.assertContractNameIsUnique('Test', [], userContext)
      ).resolves.toBeUndefined()

      expect(searchSpy).not.toHaveBeenCalled()
    })
  })

  describe('normalizeContractDisplayNames', () => {
    it('hydrates payer and organization names for a contract', async () => {
      const contract = createFixture(ContractDomain.validators.ContractSchema)
      contract.payer_id = 'payer-123'
      contract.organization_ids = ['org-123', 'org-456']
      contract.payer_name = undefined
      contract.organization_names = undefined

      const firstOrganization = createFixture(
        OrganizationDomain.validators.OrganizationSchema
      )
      firstOrganization.id = 'org-123'
      firstOrganization.name = 'North Clinic'

      const secondOrganization = createFixture(
        OrganizationDomain.validators.OrganizationSchema
      )
      secondOrganization.id = 'org-456'
      secondOrganization.name = 'South Clinic'

      testEnvironment.spies.dataService
        .spyFor('searchDocuments')
        .mockResolvedValue(
          buildSearchResults('truepay_payers', [
            createPayer('payer-123', 'Resolved Payer')
          ])
        )

      testEnvironment.spies.dataService
        .spyFor('getDocument')
        .mockImplementation(async (_index, id) => {
          if (id === 'org-123') {
            return { properties: firstOrganization }
          }

          if (id === 'org-456') {
            return { properties: secondOrganization }
          }

          throw new Error(`Unexpected organization lookup: ${id}`)
        })

      const result = await contractService.normalizeContractDisplayNames(
        contract,
        userContext
      )

      expect(result.payer_name).toBe('Resolved Payer')
      expect(result.organization_names).toEqual([
        'North Clinic',
        'South Clinic'
      ])
    })

    it('omits organization_names when the contract has no organizations', async () => {
      const contract = createFixture(ContractDomain.validators.ContractSchema)
      contract.payer_id = 'payer-123'
      contract.organization_ids = []
      contract.organization_names = ['stale name']

      testEnvironment.spies.dataService
        .spyFor('searchDocuments')
        .mockResolvedValue(
          buildSearchResults('truepay_payers', [
            createPayer('payer-123', 'Resolved Payer')
          ])
        )

      const result = await contractService.normalizeContractDisplayNames(
        contract,
        userContext
      )

      expect(result.payer_name).toBe('Resolved Payer')
      expect(result.organization_names).toBeUndefined()
      expect(
        testEnvironment.spies.dataService.spyFor('getDocument')
      ).not.toHaveBeenCalled()
    })

    it('treats missing organization_ids as an empty list', async () => {
      const contract = createFixture(ContractDomain.validators.ContractSchema)
      contract.payer_id = 'payer-123'
      contract.organization_ids = undefined
      contract.organization_names = ['stale name']

      testEnvironment.spies.dataService
        .spyFor('searchDocuments')
        .mockResolvedValue(
          buildSearchResults('truepay_payers', [
            createPayer('payer-123', 'Resolved Payer')
          ])
        )

      const result = await contractService.normalizeContractDisplayNames(
        contract,
        userContext
      )

      expect(result.payer_name).toBe('Resolved Payer')
      expect(result.organization_names).toBeUndefined()
      expect(
        testEnvironment.spies.dataService.spyFor('getDocument')
      ).not.toHaveBeenCalled()
    })

    it('throws when the payer does not exist', async () => {
      const contract = createFixture(ContractDomain.validators.ContractSchema)
      contract.payer_id = 'payer-missing'
      contract.organization_ids = []

      testEnvironment.spies.dataService
        .spyFor('searchDocuments')
        .mockResolvedValue(buildSearchResults('truepay_payers', []))

      await expect(
        contractService.normalizeContractDisplayNames(contract, userContext)
      ).rejects.toThrow('Payer with ID payer-missing not found')
    })

    it('rewrites missing organization lookup errors to include the organization id', async () => {
      const contract = createFixture(ContractDomain.validators.ContractSchema)
      contract.payer_id = 'payer-123'
      contract.organization_ids = ['org-missing']

      testEnvironment.spies.dataService
        .spyFor('searchDocuments')
        .mockResolvedValue(
          buildSearchResults('truepay_payers', [
            createPayer('payer-123', 'Resolved Payer')
          ])
        )

      testEnvironment.spies.dataService
        .spyFor('getDocument')
        .mockRejectedValue(new NotFoundError('missing org'))

      await expect(
        contractService.normalizeContractDisplayNames(contract, userContext)
      ).rejects.toThrow('Organization with ID org-missing not found')
    })

    it('throws when an organization exists but has no usable name', async () => {
      const contract = createFixture(ContractDomain.validators.ContractSchema)
      contract.payer_id = 'payer-123'
      contract.organization_ids = ['org-123']

      const organization = createFixture(
        OrganizationDomain.validators.OrganizationSchema
      )
      organization.id = 'org-123'
      organization.name = ''

      testEnvironment.spies.dataService
        .spyFor('searchDocuments')
        .mockResolvedValue(
          buildSearchResults('truepay_payers', [
            createPayer('payer-123', 'Resolved Payer')
          ])
        )

      testEnvironment.spies.dataService
        .spyFor('getDocument')
        .mockResolvedValue({ properties: organization })

      await expect(
        contractService.normalizeContractDisplayNames(contract, userContext)
      ).rejects.toThrow('Organization with ID org-123 not found')
    })
  })

  describe('normalizeUpdatedContractDisplayNames', () => {
    it('preserves existing denormalized names when references are unchanged', async () => {
      const existingContract = createFixture(
        ContractDomain.validators.ContractSchema
      )
      existingContract.id = 'contract-123'
      existingContract.payer_id = 'payer-123'
      existingContract.payer_name = 'Existing Payer'
      existingContract.organization_ids = ['org-123']
      existingContract.organization_names = ['Existing Org']

      const updates = ContractDomain.validators.ContractsPutRequestSchema.parse(
        {
          contract_name: 'Updated Contract Name'
        }
      )

      const result = await contractService.normalizeUpdatedContractDisplayNames(
        existingContract,
        updates,
        userContext
      )

      expect(result.contract_name).toBe('Updated Contract Name')
      expect(result.payer_name).toBe('Existing Payer')
      expect(result.organization_names).toEqual(['Existing Org'])
      expect(
        testEnvironment.spies.dataService.spyFor('searchDocuments')
      ).not.toHaveBeenCalled()
      expect(
        testEnvironment.spies.dataService.spyFor('getDocument')
      ).not.toHaveBeenCalled()
    })

    it('refreshes denormalized names when payer and organizations change', async () => {
      const existingContract = createFixture(
        ContractDomain.validators.ContractSchema
      )
      existingContract.id = 'contract-123'
      existingContract.payer_id = 'payer-old'
      existingContract.payer_name = 'Old Payer'
      existingContract.organization_ids = ['org-old']
      existingContract.organization_names = ['Old Org']

      const updatedOrganization = createFixture(
        OrganizationDomain.validators.OrganizationSchema
      )
      updatedOrganization.id = 'org-new'
      updatedOrganization.name = 'Updated Org'

      const updates = ContractDomain.validators.ContractsPutRequestSchema.parse(
        {
          payer_id: 'payer-new',
          organization_ids: ['org-new']
        }
      )

      testEnvironment.spies.dataService
        .spyFor('searchDocuments')
        .mockResolvedValue(
          buildSearchResults('truepay_payers', [
            createPayer('payer-new', 'Resolved Payer')
          ])
        )

      testEnvironment.spies.dataService
        .spyFor('getDocument')
        .mockResolvedValue({ properties: updatedOrganization })

      const result = await contractService.normalizeUpdatedContractDisplayNames(
        existingContract,
        updates,
        userContext
      )

      expect(result.payer_name).toBe('Resolved Payer')
      expect(result.organization_names).toEqual(['Updated Org'])
    })

    it('refreshes organization names when ids are unchanged but names are missing', async () => {
      const existingContract = createFixture(
        ContractDomain.validators.ContractSchema
      )
      existingContract.id = 'contract-123'
      existingContract.payer_id = 'payer-123'
      existingContract.payer_name = 'Existing Payer'
      existingContract.organization_ids = ['org-123']
      existingContract.organization_names = undefined

      const refreshedOrganization = createFixture(
        OrganizationDomain.validators.OrganizationSchema
      )
      refreshedOrganization.id = 'org-123'
      refreshedOrganization.name = 'Refreshed Org'

      const updates = ContractDomain.validators.ContractsPutRequestSchema.parse(
        {
          organization_ids: ['org-123']
        }
      )

      testEnvironment.spies.dataService
        .spyFor('getDocument')
        .mockResolvedValue({ properties: refreshedOrganization })

      const result = await contractService.normalizeUpdatedContractDisplayNames(
        existingContract,
        updates,
        userContext
      )

      expect(result.organization_names).toEqual(['Refreshed Org'])
      expect(
        testEnvironment.spies.dataService.spyFor('searchDocuments')
      ).not.toHaveBeenCalled()
    })

    it('preserves undefined organization names when both sides omit organization_ids', async () => {
      const existingContract = createFixture(
        ContractDomain.validators.ContractSchema
      )
      existingContract.id = 'contract-123'
      existingContract.payer_id = 'payer-123'
      existingContract.payer_name = 'Existing Payer'
      existingContract.organization_ids = undefined
      existingContract.organization_names = undefined

      const updates = ContractDomain.validators.ContractsPutRequestSchema.parse(
        {
          contract_name: 'Updated Contract Name'
        }
      )

      const result = await contractService.normalizeUpdatedContractDisplayNames(
        existingContract,
        updates,
        userContext
      )

      expect(result.contract_name).toBe('Updated Contract Name')
      expect(result.payer_name).toBe('Existing Payer')
      expect(result.organization_names).toBeUndefined()
      expect(
        testEnvironment.spies.dataService.spyFor('searchDocuments')
      ).not.toHaveBeenCalled()
      expect(
        testEnvironment.spies.dataService.spyFor('getDocument')
      ).not.toHaveBeenCalled()
    })

    it('clears denormalized organization names when updates explicitly remove organization ids', async () => {
      const existingContract = createFixture(
        ContractDomain.validators.ContractSchema
      )
      existingContract.id = 'contract-123'
      existingContract.payer_id = 'payer-123'
      existingContract.payer_name = 'Existing Payer'
      existingContract.organization_ids = ['org-123']
      existingContract.organization_names = ['Existing Org']

      const updates: ContractDomain.ContractsPutRequest = {
        organization_ids: undefined
      }

      const result = await contractService.normalizeUpdatedContractDisplayNames(
        existingContract,
        updates,
        userContext
      )

      expect(result.organization_ids).toBeUndefined()
      expect(result.organization_names).toBeUndefined()
      expect(result.payer_name).toBe('Existing Payer')
      expect(
        testEnvironment.spies.dataService.spyFor('searchDocuments')
      ).not.toHaveBeenCalled()
      expect(
        testEnvironment.spies.dataService.spyFor('getDocument')
      ).not.toHaveBeenCalled()
    })
  })

  describe('normalizeStandardChargeDisplayNames', () => {
    it('hydrates payer and contract names for a standard charge', async () => {
      const charge = createFixture(
        ContractDomain.validators.ContractStandardChargeSchema
      )
      charge.payer_id = 'payer-123'
      charge.contract_id = 'contract-123'
      charge.payer_name = undefined
      charge.contract_name = undefined

      testEnvironment.spies.dataService
        .spyFor('searchDocuments')
        .mockImplementation(async index => {
          if (
            index ===
            testEnvironment.appConfigEntity.getEsIndex('truepay_payers')
          ) {
            return buildSearchResults('truepay_payers', [
              createPayer('payer-123', 'Resolved Payer')
            ])
          }

          if (
            index ===
            testEnvironment.appConfigEntity.getEsIndex('truepay_contracts')
          ) {
            return buildSearchResults('truepay_contracts', [
              createContract('contract-123', 'Resolved Contract')
            ])
          }

          throw new Error(`Unexpected search index: ${index}`)
        })

      const result = await contractService.normalizeStandardChargeDisplayNames(
        charge,
        userContext
      )

      expect(result.payer_name).toBe('Resolved Payer')
      expect(result.contract_name).toBe('Resolved Contract')
    })

    it('throws when the referenced contract does not exist', async () => {
      const charge = createFixture(
        ContractDomain.validators.ContractStandardChargeSchema
      )
      charge.payer_id = 'payer-123'
      charge.contract_id = 'contract-missing'
      charge.payer_name = undefined
      charge.contract_name = undefined

      testEnvironment.spies.dataService
        .spyFor('searchDocuments')
        .mockImplementation(async index => {
          if (
            index ===
            testEnvironment.appConfigEntity.getEsIndex('truepay_payers')
          ) {
            return buildSearchResults('truepay_payers', [
              createPayer('payer-123', 'Resolved Payer')
            ])
          }

          if (
            index ===
            testEnvironment.appConfigEntity.getEsIndex('truepay_contracts')
          ) {
            return buildSearchResults('truepay_contracts', [])
          }

          throw new Error(`Unexpected search index: ${index}`)
        })

      await expect(
        contractService.normalizeStandardChargeDisplayNames(charge, userContext)
      ).rejects.toThrow('Contract with ID contract-missing not found')
    })
  })

  describe('normalizeUpdatedStandardChargeDisplayNames', () => {
    it('preserves existing names when the payer and contract context are unchanged', async () => {
      const existingCharge = createFixture(
        ContractDomain.validators.ContractStandardChargeSchema
      )
      existingCharge.id = 'charge-123'
      existingCharge.payer_id = 'payer-123'
      existingCharge.payer_name = 'Existing Payer'
      existingCharge.contract_id = 'contract-123'
      existingCharge.contract_name = 'Existing Contract'
      existingCharge.description = 'original description'

      const updates =
        ContractDomain.validators.ContractStandardChargePutRequestSchema.parse({
          description: 'updated description'
        })

      const result =
        await contractService.normalizeUpdatedStandardChargeDisplayNames(
          existingCharge,
          updates,
          userContext
        )

      expect(result.description).toBe('updated description')
      expect(result.payer_name).toBe('Existing Payer')
      expect(result.contract_name).toBe('Existing Contract')
      expect(
        testEnvironment.spies.dataService.spyFor('searchDocuments')
      ).not.toHaveBeenCalled()
    })

    it('refreshes names when an existing charge is missing denormalized values', async () => {
      const existingCharge = createFixture(
        ContractDomain.validators.ContractStandardChargeSchema
      )
      existingCharge.id = 'charge-123'
      existingCharge.payer_id = 'payer-123'
      existingCharge.payer_name = undefined
      existingCharge.contract_id = 'contract-123'
      existingCharge.contract_name = undefined

      const updates =
        ContractDomain.validators.ContractStandardChargePutRequestSchema.parse({
          description: 'updated description'
        })

      testEnvironment.spies.dataService
        .spyFor('searchDocuments')
        .mockImplementation(async index => {
          if (
            index ===
            testEnvironment.appConfigEntity.getEsIndex('truepay_payers')
          ) {
            return buildSearchResults('truepay_payers', [
              createPayer('payer-123', 'Resolved Payer')
            ])
          }

          if (
            index ===
            testEnvironment.appConfigEntity.getEsIndex('truepay_contracts')
          ) {
            return buildSearchResults('truepay_contracts', [
              createContract('contract-123', 'Resolved Contract')
            ])
          }

          throw new Error(`Unexpected search index: ${index}`)
        })

      const result =
        await contractService.normalizeUpdatedStandardChargeDisplayNames(
          existingCharge,
          updates,
          userContext
        )

      expect(result.description).toBe('updated description')
      expect(result.payer_name).toBe('Resolved Payer')
      expect(result.contract_name).toBe('Resolved Contract')
    })
  })

  describe('hydrateStandardChargeDisplayNames', () => {
    it('returns the original charge when both names are already present', async () => {
      const charge = createFixture(
        ContractDomain.validators.ContractStandardChargeSchema
      )
      charge.payer_name = 'Existing Payer'
      charge.contract_name = 'Existing Contract'

      const result = await contractService.hydrateStandardChargeDisplayNames(
        charge,
        userContext
      )

      expect(result).toBe(charge)
      expect(
        testEnvironment.spies.dataService.spyFor('searchDocuments')
      ).not.toHaveBeenCalled()
    })

    it('hydrates only the missing name when one lookup is still needed', async () => {
      const charge = createFixture(
        ContractDomain.validators.ContractStandardChargeSchema
      )
      charge.payer_id = 'payer-123'
      charge.payer_name = undefined
      charge.contract_id = 'contract-123'
      charge.contract_name = 'Existing Contract'

      testEnvironment.spies.dataService
        .spyFor('searchDocuments')
        .mockResolvedValue(
          buildSearchResults('truepay_payers', [
            createPayer('payer-123', 'Resolved Payer')
          ])
        )

      const result = await contractService.hydrateStandardChargeDisplayNames(
        charge,
        userContext
      )

      expect(result.payer_name).toBe('Resolved Payer')
      expect(result.contract_name).toBe('Existing Contract')
      expect(
        testEnvironment.spies.dataService.spyFor('searchDocuments')
      ).toHaveBeenCalledTimes(1)
    })

    it('keeps the existing payer name when only the contract fallback lookup misses', async () => {
      const charge = createFixture(
        ContractDomain.validators.ContractStandardChargeSchema
      )
      charge.payer_id = 'payer-123'
      charge.payer_name = 'Existing Payer'
      charge.contract_id = 'contract-missing'
      charge.contract_name = undefined

      testEnvironment.spies.dataService
        .spyFor('searchDocuments')
        .mockResolvedValue(buildSearchResults('truepay_contracts', []))

      const result = await contractService.hydrateStandardChargeDisplayNames(
        charge,
        userContext
      )

      expect(result).toEqual({
        ...charge,
        payer_name: 'Existing Payer',
        contract_name: undefined
      })
      expect(result).not.toBe(charge)
    })

    it('keeps the existing contract name when only the payer fallback lookup misses', async () => {
      const charge = createFixture(
        ContractDomain.validators.ContractStandardChargeSchema
      )
      charge.payer_id = 'payer-missing'
      charge.payer_name = undefined
      charge.contract_id = 'contract-123'
      charge.contract_name = 'Existing Contract'

      testEnvironment.spies.dataService
        .spyFor('searchDocuments')
        .mockResolvedValue(buildSearchResults('truepay_payers', []))

      const result = await contractService.hydrateStandardChargeDisplayNames(
        charge,
        userContext
      )

      expect(result).toEqual({
        ...charge,
        payer_name: undefined,
        contract_name: 'Existing Contract'
      })
      expect(result).not.toBe(charge)
    })

    it('returns the original charge when both fallback lookups fail', async () => {
      const charge = createFixture(
        ContractDomain.validators.ContractStandardChargeSchema
      )
      charge.payer_id = 'payer-missing'
      charge.payer_name = undefined
      charge.contract_id = 'contract-missing'
      charge.contract_name = undefined

      testEnvironment.spies.dataService
        .spyFor('searchDocuments')
        .mockResolvedValue(buildSearchResults('missing', []))

      const result = await contractService.hydrateStandardChargeDisplayNames(
        charge,
        userContext
      )

      expect(result).toBe(charge)
      expect(
        testEnvironment.spies.dataService.spyFor('searchDocuments')
      ).toHaveBeenCalledTimes(2)
    })
  })

  describe('hydrateStandardChargeDisplayNamesBatch', () => {
    it('returns the original list when all charges already have names', async () => {
      const firstCharge = createFixture(
        ContractDomain.validators.ContractStandardChargeSchema
      )
      firstCharge.payer_name = 'Existing Payer'
      firstCharge.contract_name = 'Existing Contract'

      const secondCharge = createFixture(
        ContractDomain.validators.ContractStandardChargeSchema
      )
      secondCharge.payer_name = 'Another Payer'
      secondCharge.contract_name = 'Another Contract'

      const charges = [firstCharge, secondCharge]

      const result =
        await contractService.hydrateStandardChargeDisplayNamesBatch(
          charges,
          userContext
        )

      expect(result).toBe(charges)
      expect(
        testEnvironment.spies.dataService.spyFor('searchDocuments')
      ).not.toHaveBeenCalled()
    })

    it('hydrates missing names with deduped batched lookups', async () => {
      const firstCharge = createFixture(
        ContractDomain.validators.ContractStandardChargeSchema
      )
      firstCharge.id = 'charge-1'
      firstCharge.payer_id = 'payer-123'
      firstCharge.payer_name = undefined
      firstCharge.contract_id = 'contract-123'
      firstCharge.contract_name = undefined

      const secondCharge = createFixture(
        ContractDomain.validators.ContractStandardChargeSchema
      )
      secondCharge.id = 'charge-2'
      secondCharge.payer_id = 'payer-123'
      secondCharge.payer_name = undefined
      secondCharge.contract_id = 'contract-123'
      secondCharge.contract_name = undefined

      testEnvironment.spies.dataService
        .spyFor('searchDocuments')
        .mockImplementation(async index => {
          if (
            index ===
            testEnvironment.appConfigEntity.getEsIndex('truepay_payers')
          ) {
            return buildSearchResults('truepay_payers', [
              createPayer('payer-123', 'Resolved Payer')
            ])
          }

          if (
            index ===
            testEnvironment.appConfigEntity.getEsIndex('truepay_contracts')
          ) {
            return buildSearchResults('truepay_contracts', [
              createContract('contract-123', 'Resolved Contract')
            ])
          }

          throw new Error(`Unexpected search index: ${index}`)
        })

      const result =
        await contractService.hydrateStandardChargeDisplayNamesBatch(
          [firstCharge, secondCharge],
          userContext
        )

      expect(result).toEqual([
        expect.objectContaining({
          id: 'charge-1',
          payer_name: 'Resolved Payer',
          contract_name: 'Resolved Contract'
        }),
        expect.objectContaining({
          id: 'charge-2',
          payer_name: 'Resolved Payer',
          contract_name: 'Resolved Contract'
        })
      ])
      expect(
        testEnvironment.spies.dataService.spyFor('searchDocuments')
      ).toHaveBeenCalledTimes(2)
      expect(
        testEnvironment.spies.dataService.spyFor('searchDocuments')
      ).toHaveBeenCalledWith(
        testEnvironment.appConfigEntity.getEsIndex('truepay_payers'),
        {
          query: {
            ids: {
              values: ['payer-123']
            }
          },
          size: 1
        },
        'req-123',
        'user-123'
      )
      expect(
        testEnvironment.spies.dataService.spyFor('searchDocuments')
      ).toHaveBeenCalledWith(
        testEnvironment.appConfigEntity.getEsIndex('truepay_contracts'),
        expect.objectContaining({
          query: expect.objectContaining({
            bool: expect.objectContaining({
              minimum_should_match: 1,
              should: expect.arrayContaining([
                {
                  ids: {
                    values: ['contract-123']
                  }
                },
                {
                  terms: {
                    id: ['contract-123']
                  }
                }
              ])
            })
          }),
          size: 1
        }),
        'req-123',
        'user-123'
      )
    })

    it('hydrates contract names when the contract source id differs from the ES document id', async () => {
      const charge = createFixture(
        ContractDomain.validators.ContractStandardChargeSchema
      )
      charge.id = 'charge-1'
      charge.payer_id = 'payer-123'
      charge.payer_name = undefined
      charge.contract_id = 'contract-123'
      charge.contract_name = undefined

      testEnvironment.spies.dataService
        .spyFor('searchDocuments')
        .mockImplementation(async (index, query) => {
          if (
            index ===
            testEnvironment.appConfigEntity.getEsIndex('truepay_payers')
          ) {
            return buildSearchResults('truepay_payers', [
              createPayer('payer-123', 'Resolved Payer')
            ])
          }

          if (
            index ===
              testEnvironment.appConfigEntity.getEsIndex('truepay_contracts') &&
            extractContractLookupIds(query)?.includes('contract-123')
          ) {
            return buildSearchResults('truepay_contracts', [
              {
                ...createContract('contract-123', 'Resolved Contract'),
                _id: 'legacy-es-doc-id'
              }
            ])
          }

          throw new Error(`Unexpected search index: ${index}`)
        })

      const result =
        await contractService.hydrateStandardChargeDisplayNamesBatch(
          [charge],
          userContext
        )

      expect(result).toEqual([
        expect.objectContaining({
          id: 'charge-1',
          payer_name: 'Resolved Payer',
          contract_name: 'Resolved Contract'
        })
      ])
    })

    it('preserves existing values in mixed batches when lookups only fill some names', async () => {
      const hydratedCharge = createFixture(
        ContractDomain.validators.ContractStandardChargeSchema
      )
      hydratedCharge.id = 'charge-hydrated'
      hydratedCharge.payer_id = 'payer-123'
      hydratedCharge.payer_name = 'Existing Payer'
      hydratedCharge.contract_id = 'contract-123'
      hydratedCharge.contract_name = 'Existing Contract'

      const partiallyHydratedCharge = createFixture(
        ContractDomain.validators.ContractStandardChargeSchema
      )
      partiallyHydratedCharge.id = 'charge-partial'
      partiallyHydratedCharge.payer_id = 'payer-123'
      partiallyHydratedCharge.payer_name = 'Existing Payer'
      partiallyHydratedCharge.contract_id = 'contract-missing'
      partiallyHydratedCharge.contract_name = undefined

      testEnvironment.spies.dataService
        .spyFor('searchDocuments')
        .mockImplementation(async index => {
          if (
            index ===
            testEnvironment.appConfigEntity.getEsIndex('truepay_payers')
          ) {
            return buildSearchResults('truepay_payers', [])
          }

          if (
            index ===
            testEnvironment.appConfigEntity.getEsIndex('truepay_contracts')
          ) {
            return buildSearchResults('truepay_contracts', [])
          }

          throw new Error(`Unexpected search index: ${index}`)
        })

      const result =
        await contractService.hydrateStandardChargeDisplayNamesBatch(
          [hydratedCharge, partiallyHydratedCharge],
          userContext
        )

      expect(result).toEqual([
        hydratedCharge,
        {
          ...partiallyHydratedCharge,
          payer_name: 'Existing Payer',
          contract_name: undefined
        }
      ])
      expect(
        testEnvironment.spies.dataService.spyFor('searchDocuments')
      ).toHaveBeenCalledTimes(1)
      expect(
        testEnvironment.spies.dataService.spyFor('searchDocuments')
      ).toHaveBeenCalledWith(
        testEnvironment.appConfigEntity.getEsIndex('truepay_contracts'),
        expect.objectContaining({
          query: expect.objectContaining({
            bool: expect.objectContaining({
              minimum_should_match: 1,
              should: expect.arrayContaining([
                {
                  ids: {
                    values: ['contract-missing']
                  }
                },
                {
                  terms: {
                    id: ['contract-missing']
                  }
                }
              ])
            })
          }),
          size: 1
        }),
        'req-123',
        'user-123'
      )
    })
  })

  describe('hydrateContractDisplayNamesBatch', () => {
    it('returns the original list when contracts already have all display names', async () => {
      const contract = createFixture(ContractDomain.validators.ContractSchema)
      contract.payer_name = 'Existing Payer'
      contract.organization_ids = ['org-123']
      contract.organization_names = ['Existing Org']

      const result = await contractService.hydrateContractDisplayNamesBatch(
        [contract],
        userContext
      )

      expect(result).toEqual([contract])
      expect(
        testEnvironment.spies.dataService.spyFor('searchDocuments')
      ).not.toHaveBeenCalled()
    })

    it('hydrates missing payer and organization names with deduped batched lookups', async () => {
      const firstContract = createFixture(
        ContractDomain.validators.ContractSchema
      )
      firstContract.id = 'contract-1'
      firstContract.payer_id = 'payer-123'
      firstContract.payer_name = undefined
      firstContract.organization_ids = ['org-123', 'org-456']
      firstContract.organization_names = undefined

      const secondContract = createFixture(
        ContractDomain.validators.ContractSchema
      )
      secondContract.id = 'contract-2'
      secondContract.payer_id = 'payer-123'
      secondContract.payer_name = undefined
      secondContract.organization_ids = ['org-123', 'org-456']
      secondContract.organization_names = undefined

      const firstOrganization = createFixture(
        OrganizationDomain.validators.OrganizationSchema
      )
      firstOrganization.id = 'org-123'
      firstOrganization.name = 'North Clinic'

      const secondOrganization = createFixture(
        OrganizationDomain.validators.OrganizationSchema
      )
      secondOrganization.id = 'org-456'
      secondOrganization.name = 'South Clinic'

      testEnvironment.spies.dataService
        .spyFor('searchDocuments')
        .mockImplementation(async index => {
          if (
            index ===
            testEnvironment.appConfigEntity.getEsIndex('truepay_payers')
          ) {
            return buildSearchResults('truepay_payers', [
              createPayer('payer-123', 'Resolved Payer')
            ])
          }

          if (
            index ===
            testEnvironment.appConfigEntity.getEsIndex('organizations')
          ) {
            return buildSearchResults('organizations', [
              firstOrganization,
              secondOrganization
            ])
          }

          throw new Error(`Unexpected search index: ${index}`)
        })

      const result = await contractService.hydrateContractDisplayNamesBatch(
        [firstContract, secondContract],
        userContext
      )

      expect(result).toEqual([
        expect.objectContaining({
          id: 'contract-1',
          payer_name: 'Resolved Payer',
          organization_names: ['North Clinic', 'South Clinic']
        }),
        expect.objectContaining({
          id: 'contract-2',
          payer_name: 'Resolved Payer',
          organization_names: ['North Clinic', 'South Clinic']
        })
      ])
      expect(
        testEnvironment.spies.dataService.spyFor('searchDocuments')
      ).toHaveBeenCalledTimes(2)
    })

    it('preserves existing organization_names when lookups return an incomplete set', async () => {
      const contract = createFixture(ContractDomain.validators.ContractSchema)
      contract.id = 'contract-1'
      contract.payer_id = 'payer-123'
      contract.payer_name = 'Existing Payer'
      contract.organization_ids = ['org-123', 'org-456']
      contract.organization_names = ['Stored Org 1', 'Stored Org 2']

      const firstOrganization = createFixture(
        OrganizationDomain.validators.OrganizationSchema
      )
      firstOrganization.id = 'org-123'
      firstOrganization.name = 'North Clinic'

      testEnvironment.spies.dataService
        .spyFor('searchDocuments')
        .mockResolvedValue(
          buildSearchResults('organizations', [firstOrganization])
        )

      const result = await contractService.hydrateContractDisplayNamesBatch(
        [
          {
            ...contract,
            organization_names: ['Stale Org']
          }
        ],
        userContext
      )

      expect(result).toEqual([
        {
          ...contract,
          organization_names: ['Stale Org']
        }
      ])
      expect(
        testEnvironment.spies.dataService.spyFor('searchDocuments')
      ).toHaveBeenCalledTimes(1)
    })

    it('updates organization_names when payer_name is already present and organizations resolve fully', async () => {
      const contract = createFixture(ContractDomain.validators.ContractSchema)
      contract.id = 'contract-1'
      contract.payer_id = 'payer-123'
      contract.payer_name = 'Existing Payer'
      contract.organization_ids = ['org-123']
      contract.organization_names = undefined

      const organization = createFixture(
        OrganizationDomain.validators.OrganizationSchema
      )
      organization.id = 'org-123'
      organization.name = 'North Clinic'

      testEnvironment.spies.dataService
        .spyFor('searchDocuments')
        .mockResolvedValue(buildSearchResults('organizations', [organization]))

      const result = await contractService.hydrateContractDisplayNamesBatch(
        [contract],
        userContext
      )

      expect(result).toEqual([
        {
          ...contract,
          organization_names: ['North Clinic']
        }
      ])
    })
  })

  describe('backfillMissingDisplayNames', () => {
    it('returns zero counts when no documents need backfill', async () => {
      testEnvironment.spies.dataService
        .spyFor('searchDocuments')
        .mockImplementation(async index => buildSearchResults(index, []))

      const result =
        await contractService.backfillMissingDisplayNames(userContext)

      expect(result).toEqual({
        contracts: { scanned: 0, updated: 0 },
        standardCharges: { scanned: 0, updated: 0 }
      })
      expect(
        testEnvironment.spies.dataService.spyFor('bulkPutDocuments')
      ).not.toHaveBeenCalled()
    })

    it('updates contracts and standard charges with hydrated names', async () => {
      const contract = createFixture(ContractDomain.validators.ContractSchema)
      contract.id = 'contract-123'
      contract.contract_name = 'Resolved Contract'
      contract.payer_id = 'payer-123'
      contract.payer_name = undefined
      contract.organization_ids = ['org-123']
      contract.organization_names = undefined

      const charge = createFixture(
        ContractDomain.validators.ContractStandardChargeSchema
      )
      charge.id = 'charge-123'
      charge.contract_id = 'contract-123'
      charge.contract_name = undefined
      charge.payer_id = 'payer-123'
      charge.payer_name = undefined

      const organization = createFixture(
        OrganizationDomain.validators.OrganizationSchema
      )
      organization.id = 'org-123'
      organization.name = 'North Clinic'

      testEnvironment.spies.dataService
        .spyFor('searchDocuments')
        .mockImplementation(async (index, query) => {
          const idsQueryValues = extractContractLookupIds(query)

          if (
            index ===
              testEnvironment.appConfigEntity.getEsIndex('truepay_contracts') &&
            idsQueryValues
          ) {
            return buildSearchResults('truepay_contracts', [
              createContract('contract-123', 'Resolved Contract')
            ])
          }

          if (
            index ===
              testEnvironment.appConfigEntity.getEsIndex('truepay_contracts') &&
            !idsQueryValues
          ) {
            return buildSearchResults('truepay_contracts', [contract])
          }

          if (
            index ===
            testEnvironment.appConfigEntity.getEsIndex(
              'contract_standard_charges'
            )
          ) {
            return buildSearchResults('contract_standard_charges', [charge])
          }

          if (
            index ===
            testEnvironment.appConfigEntity.getEsIndex('truepay_payers')
          ) {
            return buildSearchResults('truepay_payers', [
              createPayer('payer-123', 'Resolved Payer')
            ])
          }

          if (
            index ===
            testEnvironment.appConfigEntity.getEsIndex('organizations')
          ) {
            return buildSearchResults('organizations', [organization])
          }

          throw new Error(`Unexpected search index: ${index}`)
        })

      testEnvironment.spies.dataService
        .spyFor('bulkPutDocuments')
        .mockResolvedValue({ updated: 1, errors: [] })

      const result =
        await contractService.backfillMissingDisplayNames(userContext)

      expect(result).toEqual({
        contracts: { scanned: 1, updated: 1 },
        standardCharges: { scanned: 1, updated: 1 }
      })
      expect(
        testEnvironment.spies.dataService.spyFor('bulkPutDocuments')
      ).toHaveBeenCalledTimes(2)
      expect(
        testEnvironment.spies.dataService.spyFor('bulkPutDocuments')
      ).toHaveBeenCalledWith(
        testEnvironment.appConfigEntity.getEsIndex('truepay_contracts'),
        [
          {
            _id: 'contract-123',
            body: expect.objectContaining({
              id: 'contract-123',
              payer_name: 'Resolved Payer',
              organization_names: ['North Clinic']
            })
          }
        ],
        'req-123',
        'user-123'
      )
      expect(
        testEnvironment.spies.dataService.spyFor('bulkPutDocuments')
      ).toHaveBeenCalledWith(
        testEnvironment.appConfigEntity.getEsIndex('contract_standard_charges'),
        [
          {
            _id: 'charge-123',
            body: expect.objectContaining({
              id: 'charge-123',
              payer_name: 'Resolved Payer',
              contract_name: 'Resolved Contract'
            })
          }
        ],
        'req-123',
        'user-123'
      )
    })

    it('updates the scanned ES document id when the source id differs', async () => {
      const charge = createFixture(
        ContractDomain.validators.ContractStandardChargeSchema
      )
      charge.id = 'source-charge-id'
      charge.contract_id = 'contract-123'
      charge.contract_name = undefined
      charge.payer_id = 'payer-123'
      charge.payer_name = undefined

      testEnvironment.spies.dataService
        .spyFor('searchDocuments')
        .mockImplementation(async (index, query) => {
          const idsQueryValues = extractContractLookupIds(query)

          if (
            index ===
              testEnvironment.appConfigEntity.getEsIndex('truepay_contracts') &&
            idsQueryValues
          ) {
            return buildSearchResults('truepay_contracts', [
              createContract('contract-123', 'Resolved Contract')
            ])
          }

          if (
            index ===
            testEnvironment.appConfigEntity.getEsIndex(
              'contract_standard_charges'
            )
          ) {
            return buildSearchResults('contract_standard_charges', [
              {
                ...charge,
                _id: 'es-charge-doc-id'
              }
            ])
          }

          if (
            index ===
            testEnvironment.appConfigEntity.getEsIndex('truepay_payers')
          ) {
            return buildSearchResults('truepay_payers', [
              createPayer('payer-123', 'Resolved Payer')
            ])
          }

          if (
            index ===
            testEnvironment.appConfigEntity.getEsIndex('truepay_contracts')
          ) {
            return buildSearchResults('truepay_contracts', [])
          }

          throw new Error(`Unexpected search index: ${index}`)
        })

      testEnvironment.spies.dataService
        .spyFor('bulkPutDocuments')
        .mockResolvedValue({ updated: 1, errors: [] })

      const result =
        await contractService.backfillMissingDisplayNames(userContext)

      expect(result).toEqual({
        contracts: { scanned: 0, updated: 0 },
        standardCharges: { scanned: 1, updated: 1 }
      })
      expect(
        testEnvironment.spies.dataService.spyFor('bulkPutDocuments')
      ).toHaveBeenCalledWith(
        testEnvironment.appConfigEntity.getEsIndex('contract_standard_charges'),
        [
          {
            _id: 'es-charge-doc-id',
            body: expect.objectContaining({
              id: 'source-charge-id',
              payer_name: 'Resolved Payer',
              contract_name: 'Resolved Contract'
            })
          }
        ],
        'req-123',
        'user-123'
      )
    })

    it('skips bulk updates when hydrated documents do not change', async () => {
      const charge = createFixture(
        ContractDomain.validators.ContractStandardChargeSchema
      )
      charge.id = 'charge-123'
      charge.contract_id = 'contract-123'
      charge.contract_name = 'Resolved Contract'
      charge.payer_id = 'payer-123'
      charge.payer_name = 'Resolved Payer'

      testEnvironment.spies.dataService
        .spyFor('searchDocuments')
        .mockImplementation(async index => {
          if (
            index ===
            testEnvironment.appConfigEntity.getEsIndex('truepay_contracts')
          ) {
            return buildSearchResults('truepay_contracts', [])
          }

          if (
            index ===
            testEnvironment.appConfigEntity.getEsIndex(
              'contract_standard_charges'
            )
          ) {
            return buildSearchResults('contract_standard_charges', [charge])
          }

          if (
            index ===
            testEnvironment.appConfigEntity.getEsIndex('truepay_payers')
          ) {
            return buildSearchResults('truepay_payers', [])
          }

          throw new Error(`Unexpected search index: ${index}`)
        })

      const result =
        await contractService.backfillMissingDisplayNames(userContext)

      expect(result).toEqual({
        contracts: { scanned: 0, updated: 0 },
        standardCharges: { scanned: 1, updated: 0 }
      })
      expect(
        testEnvironment.spies.dataService.spyFor('bulkPutDocuments')
      ).not.toHaveBeenCalled()
    })

    it('skips invalid legacy contracts during contract backfill instead of failing the job', async () => {
      const invalidLegacyContract = {
        id: 'contract-legacy',
        status: 'draft',
        status_updated_at: new Date().toISOString()
      }

      testEnvironment.spies.dataService
        .spyFor('searchDocuments')
        .mockImplementation(async index => {
          if (
            index ===
            testEnvironment.appConfigEntity.getEsIndex('truepay_contracts')
          ) {
            return buildSearchResults('truepay_contracts', [
              invalidLegacyContract
            ])
          }

          if (
            index ===
            testEnvironment.appConfigEntity.getEsIndex(
              'contract_standard_charges'
            )
          ) {
            return buildSearchResults('contract_standard_charges', [])
          }

          throw new Error(`Unexpected search index: ${index}`)
        })

      const result =
        await contractService.backfillMissingDisplayNames(userContext)

      expect(result).toEqual({
        contracts: { scanned: 1, updated: 0 },
        standardCharges: { scanned: 0, updated: 0 }
      })
      expect(
        testEnvironment.spies.dataService.spyFor('bulkPutDocuments')
      ).not.toHaveBeenCalled()
      expect(testEnvironment.spies.logger.spyFor('warn')).toHaveBeenCalledWith(
        expect.objectContaining({
          message: 'Skipping invalid legacy document during contract backfill',
          metadata: expect.objectContaining({
            operation: 'contract display-name backfill',
            documentId: 'contract-legacy'
          })
        })
      )
    })

    it('skips invalid legacy contracts when resolving contract names for standard-charge backfill', async () => {
      const charge = createFixture(
        ContractDomain.validators.ContractStandardChargeSchema
      )
      charge.id = 'charge-123'
      charge.contract_id = 'contract-legacy'
      charge.contract_name = undefined
      charge.payer_id = 'payer-123'
      charge.payer_name = undefined

      const invalidReferencedContract = {
        id: 'contract-legacy',
        status: 'draft',
        status_updated_at: new Date().toISOString()
      }

      testEnvironment.spies.dataService
        .spyFor('searchDocuments')
        .mockImplementation(async (index, query) => {
          const idsQueryValues = extractContractLookupIds(query)

          if (
            index ===
              testEnvironment.appConfigEntity.getEsIndex('truepay_contracts') &&
            idsQueryValues
          ) {
            return buildSearchResults('truepay_contracts', [
              invalidReferencedContract
            ])
          }

          if (
            index ===
            testEnvironment.appConfigEntity.getEsIndex('truepay_contracts')
          ) {
            return buildSearchResults('truepay_contracts', [])
          }

          if (
            index ===
            testEnvironment.appConfigEntity.getEsIndex(
              'contract_standard_charges'
            )
          ) {
            return buildSearchResults('contract_standard_charges', [charge])
          }

          if (
            index ===
            testEnvironment.appConfigEntity.getEsIndex('truepay_payers')
          ) {
            return buildSearchResults('truepay_payers', [
              createPayer('payer-123', 'Resolved Payer')
            ])
          }

          throw new Error(`Unexpected search index: ${index}`)
        })

      const result =
        await contractService.backfillMissingDisplayNames(userContext)

      expect(result).toEqual({
        contracts: { scanned: 0, updated: 0 },
        standardCharges: { scanned: 1, updated: 1 }
      })
      expect(
        testEnvironment.spies.dataService.spyFor('bulkPutDocuments')
      ).toHaveBeenCalledWith(
        testEnvironment.appConfigEntity.getEsIndex('contract_standard_charges'),
        [
          {
            _id: 'charge-123',
            body: expect.objectContaining({
              id: 'charge-123',
              payer_name: 'Resolved Payer',
              contract_name: undefined
            })
          }
        ],
        'req-123',
        'user-123'
      )
      expect(testEnvironment.spies.logger.spyFor('warn')).toHaveBeenCalledWith(
        expect.objectContaining({
          message: 'Skipping invalid legacy document during contract backfill',
          metadata: expect.objectContaining({
            operation: 'contract lookup',
            documentId: 'contract-legacy'
          })
        })
      )
    })

    it('logs a warning and stops when search_after does not advance', async () => {
      const contracts = Array.from({ length: 250 }, (_, index) => {
        const contract = createFixture(ContractDomain.validators.ContractSchema)
        contract.id = `contract-${index}`
        contract.payer_name = 'Existing Payer'
        contract.organization_ids = ['org-123']
        contract.organization_names = ['Existing Org']

        return {
          ...contract,
          sort: ['same-sort-token']
        }
      })

      testEnvironment.spies.dataService
        .spyFor('searchDocuments')
        .mockImplementation(async (index, query) => {
          if (
            index ===
            testEnvironment.appConfigEntity.getEsIndex(
              'contract_standard_charges'
            )
          ) {
            return buildSearchResults('contract_standard_charges', [])
          }

          if (
            index ===
            testEnvironment.appConfigEntity.getEsIndex('truepay_contracts')
          ) {
            const searchAfter =
              typeof query === 'object' && query !== null
                ? Reflect.get(query, 'search_after')
                : undefined

            if (!searchAfter) {
              return buildSearchResults('truepay_contracts', contracts)
            }

            return buildSearchResults('truepay_contracts', contracts)
          }

          throw new Error(`Unexpected search index: ${index}`)
        })

      const result =
        await contractService.backfillMissingDisplayNames(userContext)

      expect(result).toEqual({
        contracts: { scanned: 500, updated: 0 },
        standardCharges: { scanned: 0, updated: 0 }
      })
      expect(testEnvironment.spies.logger.spyFor('warn')).toHaveBeenCalledWith(
        expect.objectContaining({
          message:
            'Stopping contract display-name backfill because search_after did not advance',
          metadata: expect.objectContaining({
            index:
              testEnvironment.appConfigEntity.getEsIndex('truepay_contracts')
          })
        })
      )
    })
  })
})
