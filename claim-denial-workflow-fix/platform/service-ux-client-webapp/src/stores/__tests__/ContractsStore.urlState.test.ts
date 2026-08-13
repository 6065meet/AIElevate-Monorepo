import { beforeEach, describe, expect, it } from 'vitest'
import { createTestContext } from '@/src/test/createTestContext'
import { ENABLED_FILTERS } from '../ContractsStore'

describe('ContractsStore - URL State Management', () => {
  const testContext = createTestContext()
  let contractsStore: ReturnType<
    typeof testContext.createStores
  >['contractsStore']

  beforeEach(() => {
    testContext.restoreAll()
    const stores = testContext.createStores()
    contractsStore = stores.contractsStore
  })

  describe('applyUrlState', () => {
    it('should apply filter values from URL for enabled filters', () => {
      const urlState = {
        payers: ['Payer A', 'Payer B'],
        organizations: ['Org 1'],
        statuses: ['active'] as ('active' | 'draft' | 'expired' | 'inactive')[]
      }

      contractsStore.applyUrlState(urlState)

      if (ENABLED_FILTERS.payer) {
        expect(contractsStore.selectedPayers).toEqual(['Payer A', 'Payer B'])
      }
      if (ENABLED_FILTERS.organizationIds) {
        expect(contractsStore.selectedOrganizationIds).toEqual(['Org 1'])
      }
      if (ENABLED_FILTERS.status) {
        expect(contractsStore.selectedStatuses).toEqual(['active'])
      }
    })

    it('should make filters visible when they have values in URL and are enabled', () => {
      const urlState = {
        payers: ['Payer A'],
        organizations: ['Org 1'],
        statuses: ['active'] as ('active' | 'draft' | 'expired' | 'inactive')[],
        visibleFiltersOverride: {
          payer: true,
          organizationIds: true,
          status: true
        }
      }

      contractsStore.applyUrlState(urlState)

      if (ENABLED_FILTERS.payer) {
        expect(contractsStore.visibleFilters.payer).toBe(true)
      }
      if (ENABLED_FILTERS.organizationIds) {
        expect(contractsStore.visibleFilters.organizationIds).toBe(true)
      }
      if (ENABLED_FILTERS.status) {
        expect(contractsStore.visibleFilters.status).toBe(true)
      }
    })

    it('should show columns for filters that are in the URL and enabled', () => {
      // Skip if payer filter is not enabled
      if (!ENABLED_FILTERS.payer) return

      // Initially, let's say payer column is hidden (simulating localStorage state)
      contractsStore.setColumnVisibility('payer', false)
      expect(contractsStore.columnVisibility.payer).toBe(false)

      // Now apply URL state with payer filter
      const urlState = {
        payers: ['Payer A'],
        visibleFiltersOverride: {
          payer: true
        }
      }

      contractsStore.applyUrlState(urlState)

      // Column should now be visible because filter is in URL
      expect(contractsStore.columnVisibility.payer).toBe(true)
    })

    it('should show multiple columns when multiple filters are in URL and enabled', () => {
      // Hide all filterable columns initially
      contractsStore.setColumnVisibility('payer', false)
      contractsStore.setColumnVisibility('organizationIds', false)
      contractsStore.setColumnVisibility('status', false)

      expect(contractsStore.columnVisibility.payer).toBe(false)
      expect(contractsStore.columnVisibility.organizationIds).toBe(false)
      expect(contractsStore.columnVisibility.status).toBe(false)

      // Apply URL state with multiple filters
      const urlState = {
        payers: ['Payer A'],
        organizations: ['Org 1'],
        statuses: ['active'] as ('active' | 'draft' | 'expired' | 'inactive')[],
        visibleFiltersOverride: {
          payer: true,
          organizationIds: true,
          status: true
        }
      }

      contractsStore.applyUrlState(urlState)

      // Only enabled columns should be visible
      if (ENABLED_FILTERS.payer) {
        expect(contractsStore.columnVisibility.payer).toBe(true)
      }
      if (ENABLED_FILTERS.organizationIds) {
        expect(contractsStore.columnVisibility.organizationIds).toBe(true)
      }
      if (ENABLED_FILTERS.status) {
        expect(contractsStore.columnVisibility.status).toBe(true)
      }
    })

    it('should apply pagination and search from URL', () => {
      const urlState = {
        page: 2,
        pageSize: 25,
        search: 'test search'
      }

      contractsStore.applyUrlState(urlState)

      expect(contractsStore.currentPage).toBe(2)
      expect(contractsStore.pageSize).toBe(25)
      expect(contractsStore.search).toBe('test search')
    })

    it('should apply sort state from URL', () => {
      const urlState = {
        sort: 'contractName' as const,
        sortOrder: 'desc' as const
      }

      contractsStore.applyUrlState(urlState)

      expect(contractsStore.sortModel).toEqual({
        field: 'contractName',
        direction: 'desc'
      })
    })
  })

  describe('urlState computed property', () => {
    it('should include all relevant state for URL for enabled filters', () => {
      contractsStore.setSelectedPayers(['Payer A'])
      contractsStore.setSelectedOrganizationIds(['Org 1'])
      contractsStore.setSelectedStatuses(['active'])
      contractsStore.updateCurrentPage(2)
      contractsStore.setSearch('test')

      const urlState = contractsStore.urlState

      if (ENABLED_FILTERS.payer) {
        expect(urlState.payers).toEqual(['Payer A'])
      } else {
        expect(urlState.payers).toBeUndefined()
      }

      if (ENABLED_FILTERS.organizationIds) {
        expect(urlState.organizations).toEqual(['Org 1'])
      } else {
        expect(urlState.organizations).toBeUndefined()
      }

      if (ENABLED_FILTERS.status) {
        expect(urlState.statuses).toEqual(['active'])
      } else {
        expect(urlState.statuses).toBeUndefined()
      }

      expect(urlState.page).toBe(2)
      expect(urlState.search).toBe('test')
    })

    it('should not include empty filter arrays in URL state', () => {
      contractsStore.setSelectedPayers([])
      contractsStore.setSelectedOrganizationIds([])

      const urlState = contractsStore.urlState

      expect(urlState.payers).toBeUndefined()
      expect(urlState.organizations).toBeUndefined()
    })
  })
})
