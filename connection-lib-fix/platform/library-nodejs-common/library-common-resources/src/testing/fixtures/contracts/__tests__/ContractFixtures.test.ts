import { describe, expect, it } from 'vitest'
import { Fixtures } from '../../index'

describe('ContractFixtures', () => {
  describe('Stateful contract generation', () => {
    it('should generate and cache contracts consistently', () => {
      const fixtures = Fixtures.contracts({ seed: 1, count: 10 })

      // First call generates contracts
      const contracts1 = fixtures.contracts.list()
      expect(contracts1).toHaveLength(10)

      // Second call returns cached contracts
      const contracts2 = fixtures.contracts.list()
      expect(contracts2).toBe(contracts1) // Same reference

      // Can get by ID from cached data
      const contract = fixtures.contracts.byId(contracts1[0].id)
      expect(contract).toBe(contracts1[0])
    })

    it('should filter contracts by organization ID', () => {
      const fixtures = Fixtures.contracts({ seed: 2 })
      const orgIds = ['org-1', 'org-2', 'org-3']

      fixtures.contracts.list({ orgIds, count: 20 })

      const org1Contracts = fixtures.contracts.byOrganizationId('org-1')
      org1Contracts.forEach(contract => {
        expect(contract.organizationIds).toContain('org-1')
      })
    })

    it('should filter contracts by status', () => {
      const fixtures = Fixtures.contracts({ seed: 3 })

      fixtures.contracts.list({ count: 20 })
      const activeContracts = fixtures.contracts.byStatus('active')

      activeContracts.forEach(contract => {
        expect(contract.status).toBe('active')
      })
    })

    it('should get random contracts', () => {
      const fixtures = Fixtures.contracts({ seed: 4 })

      fixtures.contracts.list({ count: 10 })

      const random = fixtures.contracts.random()
      expect(random).toBeDefined()

      const sample = fixtures.contracts.sample(3)
      expect(sample).toHaveLength(3)
    })

    it('should regenerate contracts when requested', () => {
      const fixtures = Fixtures.contracts({ seed: 5 })

      const contracts1 = fixtures.contracts.list({ count: 5 })
      const contracts2 = fixtures.contracts.list({
        count: 10,
        regenerate: true
      })

      expect(contracts1).not.toBe(contracts2)
      expect(contracts2).toHaveLength(10)
    })

    it('should reset cached data', () => {
      const fixtures = Fixtures.contracts({ seed: 6 })

      fixtures.contracts.list({ count: 10 })
      fixtures.payers.list({ count: 5 })

      const data = fixtures.getAllData()
      expect(data.contracts).toHaveLength(10)
      expect(data.payers).toHaveLength(5)

      fixtures.reset()

      const dataAfterReset = fixtures.getAllData()
      expect(dataAfterReset.contracts).toHaveLength(0)
      expect(dataAfterReset.payers).toHaveLength(0)
    })
  })

  describe('Stateful payer generation', () => {
    it('should generate and cache payers consistently', () => {
      const fixtures = Fixtures.contracts({ seed: 7, count: 5 })

      const payers1 = fixtures.payers.list()
      expect(payers1).toHaveLength(5)

      const payers2 = fixtures.payers.list()
      expect(payers2).toBe(payers1)

      const payer = fixtures.payers.byId(payers1[0].id)
      expect(payer).toBe(payers1[0])
    })

    it('should get random payers', () => {
      const fixtures = Fixtures.contracts({ seed: 8 })

      fixtures.payers.list({ count: 10 })

      const random = fixtures.payers.random()
      expect(random).toBeDefined()

      const sample = fixtures.payers.sample(3)
      expect(sample).toHaveLength(3)
    })

    it('should filter payers by criteria', () => {
      const fixtures = Fixtures.contracts({ seed: 9 })

      const payers = fixtures.payers.list({ count: 10 })
      const firstPayer = payers[0]

      const filtered = fixtures.payers.filter(p => p.id === firstPayer.id)
      expect(filtered).toHaveLength(1)
      expect(filtered[0]).toBe(firstPayer)
    })
  })

  describe('Integration scenarios', () => {
    it('should maintain consistency across multiple queries', () => {
      const fixtures = Fixtures.contracts({ seed: 10 })
      const orgIds = ['org-1', 'org-2']

      // Generate initial data
      const allContracts = fixtures.contracts.list({ orgIds, count: 20 })
      const allPayers = fixtures.payers.list({ count: 5 })

      // Query specific data
      const org1Contracts = fixtures.contracts.byOrganizationId('org-1')
      const activeContracts = fixtures.contracts.byStatus('active')
      const randomContract = fixtures.contracts.random()
      const randomPayer = fixtures.payers.random()

      // Verify all queries return data from the same cached set
      expect(allContracts).toHaveLength(20)
      org1Contracts.forEach(c => {
        expect(allContracts).toContain(c)
      })
      activeContracts.forEach(c => {
        expect(allContracts).toContain(c)
      })
      expect(allContracts).toContain(randomContract)
      expect(allPayers).toContain(randomPayer)
    })
  })
})
