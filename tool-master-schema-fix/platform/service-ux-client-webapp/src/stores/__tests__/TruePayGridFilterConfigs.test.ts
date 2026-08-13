import { beforeEach, describe, expect, it } from 'vitest'
import { allStandardChargesSearchSchema } from '@/src/components/routes/TruePayRoute/AllStandardChargesRoute/schemas'
import { contractStandardChargesSearchSchema } from '@/src/components/routes/TruePayRoute/ContractDetailsRoute/ContractStandardChargesRoute/schemas'
import { contractsSearchSchema } from '@/src/components/routes/TruePayRoute/ContractsRoute/schemas'
import { createTestContext } from '@/src/test/createTestContext'

function createPaginationMetadata() {
  return { pagination: { page: 1, pageSize: 100, total: 0 } }
}

describe('TruePay grid filter configs', () => {
  const testContext = createTestContext()

  beforeEach(() => {
    testContext.restoreAll()
  })

  it('exposes payer-name and organization-name filter configs in ContractsStore', async () => {
    const environment = testContext.createEnvironment()
    const stores = testContext.createStores()
    const store = stores.contractsStore

    environment.spies.contractsRestService
      .spyFor('getContracts')
      .mockResolvedValueOnce({
        data: [],
        distinctData: [{ payer_name: 'Aetna' }, { payer_name: 'Cigna' }],
        metadata: createPaginationMetadata()
      })
      .mockResolvedValueOnce({
        data: [],
        distinctData: [
          { organization_names: ['Org B', 'Org A'] },
          { organization_names: ['Org A'] }
        ],
        metadata: createPaginationMetadata()
      })

    const payerNameFilter = store.filterConfigs.find(
      config => config.filterKey === 'payerName'
    )
    const organizationNamesFilter = store.filterConfigs.find(
      config => config.filterKey === 'organizationNames'
    )

    if (
      !payerNameFilter?.fetchOptions ||
      !organizationNamesFilter?.fetchOptions
    ) {
      throw new Error('Expected name-based contract filters with fetchOptions')
    }

    await expect(payerNameFilter.fetchOptions('aet')).resolves.toEqual([
      { label: 'Aetna', value: 'Aetna' },
      { label: 'Cigna', value: 'Cigna' }
    ])

    await expect(organizationNamesFilter.fetchOptions('org')).resolves.toEqual([
      { label: 'Org A', value: 'Org A' },
      { label: 'Org B', value: 'Org B' }
    ])

    const getContractsSpy =
      environment.spies.contractsRestService.spyFor('getContracts')

    expect(getContractsSpy).toHaveBeenCalledTimes(2)
    expect(getContractsSpy.mock.calls[0]?.[0]?.toString()).toContain(
      'distinctFields=payer_name'
    )
    expect(getContractsSpy.mock.calls[0]?.[0]?.toString()).toContain(
      'filter%5B0%5D=payer_name%3Acontains%3Aaet'
    )
    expect(getContractsSpy.mock.calls[1]?.[0]?.toString()).toContain(
      'distinctFields=organization_names'
    )
    expect(getContractsSpy.mock.calls[1]?.[0]?.toString()).toContain(
      'filter%5B0%5D=organization_names%3Acontains%3Aorg'
    )
  })

  it('exposes contract-name filter config only in AllStandardChargesStore', async () => {
    const environment = testContext.createEnvironment()
    const stores = testContext.createStores()
    const allChargesStore = stores.allStandardChargesStore
    const contractChargesStore =
      stores.contractsStore.getChargesStore('contract-123')

    environment.spies.contractsRestService
      .spyFor('getAllCharges')
      .mockResolvedValue({
        data: [],
        distinctData: [{ contract_name: 'Bravo' }, { contract_name: 'Alpha' }],
        metadata: createPaginationMetadata()
      })

    const allChargesFilter = allChargesStore.filterConfigs.find(
      config => config.filterKey === 'contractName'
    )

    if (!allChargesFilter?.fetchOptions) {
      throw new Error(
        'Expected contractName filter with fetchOptions in AllStandardChargesStore'
      )
    }

    await expect(allChargesFilter.fetchOptions('alp')).resolves.toEqual({
      items: [
        { label: 'Alpha', value: 'Alpha' },
        { label: 'Bravo', value: 'Bravo' }
      ],
      hasMore: false
    })

    expect(
      environment.spies.contractsRestService
        .spyFor('getAllCharges')
        .mock.calls[0]?.[0]?.toString()
    ).toContain('distinctFields=contract_name')

    expect(
      environment.spies.contractsRestService
        .spyFor('getAllCharges')
        .mock.calls[0]?.[0]?.toString()
    ).toContain('filter%5B0%5D=contract_name%3Acontains%3Aalp')

    // Contract filter is not exposed in ContractChargesStore — the user is already
    // scoped to a single contract on the Contract Details page.
    expect(
      contractChargesStore.filterConfigs.find(
        config => config.filterKey === 'contractName'
      )
    ).toBeUndefined()
  })

  it('parses the new URL keys for persisted filters', () => {
    expect(
      contractsSearchSchema.parse({
        payerNames: ['Aetna'],
        organizationNames: ['Org A']
      })
    ).toEqual({
      payerNames: ['Aetna'],
      organizationNames: ['Org A']
    })

    expect(
      allStandardChargesSearchSchema.parse({ contractNames: ['Alpha'] })
    ).toEqual({ contractNames: ['Alpha'] })

    // contractNames is not part of the contract-details schema — the view is already
    // scoped to a single contract, so filtering by contract name is not applicable.
    expect(
      contractStandardChargesSearchSchema.parse({ contractNames: ['Alpha'] })
    ).toEqual({})
  })
})
