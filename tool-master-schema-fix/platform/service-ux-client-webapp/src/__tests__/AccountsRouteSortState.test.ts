import { beforeEach, describe, expect, it } from 'vitest'
import { createColumnDefinitions } from '@/src/components/routes/ConfigRoute/AccountsRoute/AccountsColumnDefinitions'
import { createTestContext } from '@/src/test/createTestContext'

describe('AccountsRoute Sort State Integration', () => {
  const testContext = createTestContext()

  beforeEach(() => {
    testContext.restoreAll()
  })

  describe('Sort State Persistence', () => {
    it('should update sort model when sort changes', () => {
      const { accountsStore } = testContext.createStores()

      expect(accountsStore.sortModel).toBeUndefined()

      accountsStore.updateSortModel({ colId: 'email', sort: 'asc' })

      expect(accountsStore.sortModel).toEqual({
        colId: 'email',
        sort: 'asc'
      })
    })

    it('should render email as a sortable column, default-sorted ascending', () => {
      const { rootStore } = testContext.createStores()
      const emailColumn = createColumnDefinitions(rootStore.i18nHelpers.t).find(
        column => column.field === 'email'
      )

      expect(emailColumn?.sort).toBe('asc')
      expect(emailColumn?.sortable).toBe(true)
    })

    it('should clear sort model when sort is removed', () => {
      const { accountsStore } = testContext.createStores()

      accountsStore.updateSortModel({ colId: 'email', sort: 'desc' })
      expect(accountsStore.sortModel).toEqual({
        colId: 'email',
        sort: 'desc'
      })

      accountsStore.updateSortModel(undefined)

      expect(accountsStore.sortModel).toBeUndefined()
    })

    it('should handle different sort fields and directions', () => {
      const { accountsStore } = testContext.createStores()

      accountsStore.updateSortModel({ colId: 'email', sort: 'asc' })
      expect(accountsStore.sortModel).toEqual({
        colId: 'email',
        sort: 'asc'
      })

      accountsStore.updateSortModel({ colId: 'role', sort: 'desc' })
      expect(accountsStore.sortModel).toEqual({
        colId: 'role',
        sort: 'desc'
      })

      accountsStore.updateSortModel({ colId: 'status', sort: 'asc' })
      expect(accountsStore.sortModel).toEqual({
        colId: 'status',
        sort: 'asc'
      })
    })

    it('should serialize accounts sort and filters into URL params', () => {
      const { accountsStore } = testContext.createStores()

      const urlState = accountsStore.createCleanUrlState({
        sortModel: { colId: 'name', sort: 'desc' },
        selectedFilters: {
          email: ['john.doe@example.com'],
          name: ['John Doe'],
          authType: ['MICROSOFT'],
          status: ['true'],
          role: ['role_admin'],
          lastSignIn: ['last-30-days']
        }
      })

      expect(urlState).toEqual({
        sort: 'name',
        sortOrder: 'desc',
        emails: ['john.doe@example.com'],
        names: ['John Doe'],
        authTypes: ['MICROSOFT'],
        statuses: ['true'],
        roles: ['role_admin'],
        lastSignIns: ['last-30-days']
      })
    })

    it('should hydrate accounts sort and filters from URL params', () => {
      const { accountsStore } = testContext.createStores()

      accountsStore.applyUrlState(
        {
          sort: 'lastSignIn',
          sortOrder: 'asc',
          emails: ['john.doe@example.com'],
          statuses: ['true']
        },
        () => {}
      )

      expect(accountsStore.sortModel).toEqual({
        colId: 'lastSignIn',
        sort: 'asc'
      })
      expect(accountsStore.selectedFilters).toEqual({
        email: ['john.doe@example.com'],
        status: ['true']
      })
    })
  })
})
