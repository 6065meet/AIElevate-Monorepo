import { beforeEach, describe, expect, it } from 'vitest'
import { createTestContext } from '@/src/test/createTestContext'

describe('AccountsRoute Sort State Integration', () => {
  const testContext = createTestContext()

  beforeEach(() => {
    testContext.restoreAll()
  })

  describe('Sort State Persistence', () => {
    it('should update sort model when sort changes', () => {
      const { accountsStore } = testContext.getStores()

      // Initially no sort model
      expect(accountsStore.sortModel).toBeUndefined()

      // Update sort model like the AccountsRoute handleSortChanged would
      accountsStore.updateSortModel('email', 'asc')

      // Verify sort model is updated
      expect(accountsStore.sortModel).toEqual({
        field: 'email',
        direction: 'asc'
      })
    })

    it('should clear sort model when sort is removed', () => {
      const { accountsStore } = testContext.getStores()

      // Set initial sort
      accountsStore.updateSortModel('email', 'desc')
      expect(accountsStore.sortModel).toEqual({
        field: 'email',
        direction: 'desc'
      })

      // Clear sort model like the AccountsRoute handleSortChanged would
      accountsStore.clearSortModel()

      // Verify sort model is cleared
      expect(accountsStore.sortModel).toBeUndefined()
    })

    it('should handle different sort fields and directions', () => {
      const { accountsStore } = testContext.getStores()

      // Test email ascending
      accountsStore.updateSortModel('email', 'asc')
      expect(accountsStore.sortModel).toEqual({
        field: 'email',
        direction: 'asc'
      })

      // Test role descending
      accountsStore.updateSortModel('role', 'desc')
      expect(accountsStore.sortModel).toEqual({
        field: 'role',
        direction: 'desc'
      })

      // Test status ascending
      accountsStore.updateSortModel('status', 'asc')
      expect(accountsStore.sortModel).toEqual({
        field: 'status',
        direction: 'asc'
      })
    })

    it('should have applyPersistedSortToGrid method available', () => {
      const { accountsStore } = testContext.getStores()

      // Verify the method exists for use in handleGridReady
      expect(typeof accountsStore.applyPersistedSortToGrid).toBe('function')
    })
  })
})
