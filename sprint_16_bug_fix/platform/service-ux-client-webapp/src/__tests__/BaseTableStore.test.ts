import { beforeEach, describe, expect, it } from 'vitest'
import { createTestContext } from '@/src/test/createTestContext'
import { STORAGE_KEY as ACCOUNTS_STORAGE_KEY } from '../stores/AccountsStore'
import {
  DEFAULT_PAGE_SIZE as CLAIM_FLOW_DEFAULT_PAGE_SIZE,
  STORAGE_KEY as CLAIM_FLOW_STORAGE_KEY
} from '../stores/ClaimFlowStore'
import {
  ACCOUNTS_COLUMNS,
  CLAIM_SUMMARY_COLUMNS,
  SORT_ORDERS
} from './utils/testColumnConstants'

describe('BaseTableStore localStorage persistence', () => {
  const testContext = createTestContext()

  beforeEach(() => {
    testContext.restoreAll()
  })

  describe('ClaimFlowStore', () => {
    it('should load persisted state from localStorage on initialization', async () => {
      const mockPersistedState = {
        columnVisibility: {
          [CLAIM_SUMMARY_COLUMNS.POTENTIAL_AMOUNT]: false,
          id: true
        },
        allColumnOrder: [
          CLAIM_SUMMARY_COLUMNS.ID,
          CLAIM_SUMMARY_COLUMNS.POTENTIAL_AMOUNT
        ],
        sortModel: {
          field: CLAIM_SUMMARY_COLUMNS.ID,
          direction: SORT_ORDERS.ASC
        },
        pageSize: CLAIM_FLOW_DEFAULT_PAGE_SIZE
      }

      const environment = testContext.createEnvironment()

      const getItemSpy = environment.spies.localStorage.spyFor('getItem')
      getItemSpy.mockImplementation(() => JSON.stringify(mockPersistedState))

      const { claimFlowStore } = testContext.createStores()

      expect(claimFlowStore.columnVisibility.potentialAmount).toBe(false)
      expect(claimFlowStore.columnVisibility.id).toBe(true)
      expect(claimFlowStore.sortModel).toEqual({
        field: CLAIM_SUMMARY_COLUMNS.ID,
        direction: SORT_ORDERS.ASC
      })
      expect(claimFlowStore.pageSize).toBe(CLAIM_FLOW_DEFAULT_PAGE_SIZE)
    })

    it('should use default state when no persisted state exists', () => {
      const claimFlowStore = testContext.createStores().claimFlowStore

      expect(claimFlowStore.columnVisibility.potentialAmount).toBe(true) // default
      expect(claimFlowStore.columnVisibility.id).toBe(true) // default
      expect(claimFlowStore.sortModel).toBeUndefined() // default
      expect(claimFlowStore.pageSize).toBe(CLAIM_FLOW_DEFAULT_PAGE_SIZE) // default page size
    })

    it('should save state to localStorage when sort model is updated', () => {
      const { rootStore, claimFlowStore } = testContext.createStores()

      claimFlowStore.updateSortModel(
        CLAIM_SUMMARY_COLUMNS.POTENTIAL_AMOUNT,
        SORT_ORDERS.DESC
      )

      const setItemSpy =
        rootStore.environment.spies.localStorage.spyFor('setItem')

      expect(setItemSpy).toHaveBeenCalledWith(
        CLAIM_FLOW_STORAGE_KEY,
        expect.any(String)
      )

      // Parse the actual JSON string that was passed
      const [, actualJsonString] = setItemSpy.mock.calls[0]
      const actualState = JSON.parse(actualJsonString as string)

      expect(actualState).toEqual({
        sortModel: {
          field: CLAIM_SUMMARY_COLUMNS.POTENTIAL_AMOUNT,
          direction: SORT_ORDERS.DESC
        },
        pageSize: CLAIM_FLOW_DEFAULT_PAGE_SIZE,
        allColumnOrder: claimFlowStore.allColumnOrder,
        columnVisibility: claimFlowStore.columnVisibility
      })
    })

    it('should save state to localStorage when sort model is cleared', () => {
      const { rootStore, claimFlowStore } = testContext.createStores()

      claimFlowStore.updateSortModel(
        CLAIM_SUMMARY_COLUMNS.POTENTIAL_AMOUNT,
        SORT_ORDERS.DESC
      )
      claimFlowStore.clearSortModel()

      const setItemSpy =
        rootStore.environment.spies.localStorage.spyFor('setItem')

      expect(setItemSpy).toHaveBeenLastCalledWith(
        CLAIM_FLOW_STORAGE_KEY,
        expect.any(String)
      )

      // Parse the actual JSON string that was passed
      const [, actualJsonString] =
        setItemSpy.mock.calls[setItemSpy.mock.calls.length - 1]
      const actualState = JSON.parse(actualJsonString as string)

      expect(actualState).toEqual({
        sortModel: undefined,
        pageSize: CLAIM_FLOW_DEFAULT_PAGE_SIZE,
        allColumnOrder: claimFlowStore.allColumnOrder,
        columnVisibility: claimFlowStore.columnVisibility
      })
    })

    it('should save state to localStorage when column visibility is toggled', () => {
      const { rootStore, claimFlowStore } = testContext.createStores()

      claimFlowStore.toggleColumnVisibility(
        CLAIM_SUMMARY_COLUMNS.POTENTIAL_AMOUNT,
        false
      )

      const setItemSpy =
        rootStore.environment.spies.localStorage.spyFor('setItem')

      expect(setItemSpy).toHaveBeenCalledWith(
        CLAIM_FLOW_STORAGE_KEY,
        expect.any(String)
      )

      // Parse the actual JSON string that was passed
      const [, actualJsonString] = setItemSpy.mock.calls[0]
      const actualState = JSON.parse(actualJsonString as string)

      expect(actualState).toEqual({
        columnVisibility: expect.objectContaining({
          [CLAIM_SUMMARY_COLUMNS.POTENTIAL_AMOUNT]: false
        }),
        allColumnOrder: claimFlowStore.allColumnOrder,
        pageSize: CLAIM_FLOW_DEFAULT_PAGE_SIZE,
        sortModel: undefined
      })
    })

    it('should save state to localStorage when column order is updated', () => {
      const { rootStore, claimFlowStore } = testContext.createStores()

      const newOrder = [
        CLAIM_SUMMARY_COLUMNS.ID,
        CLAIM_SUMMARY_COLUMNS.POTENTIAL_AMOUNT,
        CLAIM_SUMMARY_COLUMNS.PATIENT_NAME
      ]
      claimFlowStore.updateColumnOrder(newOrder)

      const setItemSpy =
        rootStore.environment.spies.localStorage.spyFor('setItem')

      expect(setItemSpy).toHaveBeenCalledWith(
        CLAIM_FLOW_STORAGE_KEY,
        expect.any(String)
      )

      // Parse the actual JSON string that was passed
      const [, actualJsonString] = setItemSpy.mock.calls[0]
      const actualState = JSON.parse(actualJsonString as string)

      expect(actualState).toEqual({
        allColumnOrder: newOrder,
        pageSize: CLAIM_FLOW_DEFAULT_PAGE_SIZE,
        columnVisibility: claimFlowStore.columnVisibility,
        sortModel: undefined
      })
    })

    it('should save state to localStorage when page size is updated', () => {
      const { rootStore, claimFlowStore } = testContext.createStores()

      const newPageSize = 100
      claimFlowStore.updatePageSize(newPageSize)

      const setItemSpy =
        rootStore.environment.spies.localStorage.spyFor('setItem')

      expect(setItemSpy).toHaveBeenCalledWith(
        CLAIM_FLOW_STORAGE_KEY,
        expect.any(String)
      )

      // Parse the actual JSON string that was passed
      const [, actualJsonString] = setItemSpy.mock.calls[0]
      const actualState = JSON.parse(actualJsonString as string)

      expect(actualState).toEqual({
        pageSize: newPageSize,
        allColumnOrder: claimFlowStore.allColumnOrder,
        columnVisibility: claimFlowStore.columnVisibility,
        sortModel: undefined
      })
      expect(claimFlowStore.pageSize).toBe(newPageSize)
    })

    it('should initialize with currentPage as 1', () => {
      const { claimFlowStore } = testContext.createStores()

      expect(claimFlowStore.currentPage).toBe(1)
    })

    it('should update current page without persisting to localStorage', () => {
      const { rootStore, claimFlowStore } = testContext.createStores()

      const newPage = 5

      claimFlowStore.updateCurrentPage(newPage)

      expect(claimFlowStore.currentPage).toBe(newPage)
      // Verify localStorage was not called for currentPage update
      const setItemSpy =
        rootStore.environment.spies.localStorage.spyFor('setItem')
      expect(setItemSpy).not.toHaveBeenCalled()
    })

    it('should reset current page to 1', () => {
      const { rootStore, claimFlowStore } = testContext.createStores()

      claimFlowStore.updateCurrentPage(5)

      expect(claimFlowStore.currentPage).toBe(5)

      claimFlowStore.resetCurrentPage()

      expect(claimFlowStore.currentPage).toBe(1)
      // Verify localStorage was not called for currentPage reset
      const setItemSpy =
        rootStore.environment.spies.localStorage.spyFor('setItem')
      expect(setItemSpy).not.toHaveBeenCalled()
    })

    it('should reset current page on data change', () => {
      const { rootStore, claimFlowStore } = testContext.createStores()

      claimFlowStore.updateCurrentPage(3)

      expect(claimFlowStore.currentPage).toBe(3)

      claimFlowStore.resetCurrentPageOnDataChange()

      expect(claimFlowStore.currentPage).toBe(1)
      // Verify localStorage was not called for currentPage reset
      const setItemSpy =
        rootStore.environment.spies.localStorage.spyFor('setItem')
      expect(setItemSpy).not.toHaveBeenCalled()
    })

    it('should reset current page when page size is updated', () => {
      const { claimFlowStore } = testContext.createStores()

      claimFlowStore.updateCurrentPage(3)

      expect(claimFlowStore.currentPage).toBe(3)

      const newPageSize = 50
      claimFlowStore.updatePageSize(newPageSize)

      // Current page should be reset to 1 when page size changes
      expect(claimFlowStore.currentPage).toBe(1)
      expect(claimFlowStore.pageSize).toBe(newPageSize)
    })
  })

  describe('AccountsStore', () => {
    it('should use unique storage key for accounts', () => {
      const { rootStore } = testContext.createStores()

      const getItemSpy =
        rootStore.environment.spies.localStorage.spyFor('getItem')

      // Check that the accounts storage key was called among all the getItem calls
      expect(getItemSpy.mock.calls).toContainEqual([ACCOUNTS_STORAGE_KEY])
    })

    it('should prevent hiding non-hideable columns', () => {
      const { accountsStore } = testContext.createStores()

      // Email column cannot be hidden
      expect(accountsStore.canHideColumn(ACCOUNTS_COLUMNS.EMAIL)).toBe(false)

      // Actions column cannot be hidden
      expect(accountsStore.canHideColumn(ACCOUNTS_COLUMNS.ACTIONS)).toBe(false)

      // Role column can be hidden
      expect(accountsStore.canHideColumn(ACCOUNTS_COLUMNS.ROLE)).toBe(true)
    })

    it('should initialize with currentPage as 1', () => {
      const { accountsStore } = testContext.createStores()

      expect(accountsStore.currentPage).toBe(1)
    })

    it('should update current page without persisting to localStorage', () => {
      const { rootStore, accountsStore } = testContext.createStores()

      const newPage = 3

      accountsStore.updateCurrentPage(newPage)

      expect(accountsStore.currentPage).toBe(newPage)
      // Verify localStorage was not called for currentPage update
      const setItemSpy =
        rootStore.environment.spies.localStorage.spyFor('setItem')
      expect(setItemSpy).not.toHaveBeenCalled()
    })

    it('should reset current page to 1', () => {
      const { rootStore, accountsStore } = testContext.createStores()

      accountsStore.updateCurrentPage(7)

      expect(accountsStore.currentPage).toBe(7)

      accountsStore.resetCurrentPage()

      expect(accountsStore.currentPage).toBe(1)
      // Verify localStorage was not called for currentPage reset
      const setItemSpy =
        rootStore.environment.spies.localStorage.spyFor('setItem')
      expect(setItemSpy).not.toHaveBeenCalled()
    })

    it('should reset current page on data change', () => {
      const { rootStore, accountsStore } = testContext.createStores()

      accountsStore.updateCurrentPage(4)

      expect(accountsStore.currentPage).toBe(4)

      accountsStore.resetCurrentPageOnDataChange()

      expect(accountsStore.currentPage).toBe(1)
      // Verify localStorage was not called for currentPage reset
      const setItemSpy =
        rootStore.environment.spies.localStorage.spyFor('setItem')
      expect(setItemSpy).not.toHaveBeenCalled()
    })

    it('should reset current page when page size is updated', () => {
      const { accountsStore } = testContext.createStores()

      accountsStore.updateCurrentPage(2)

      expect(accountsStore.currentPage).toBe(2)

      const newPageSize = 75
      accountsStore.updatePageSize(newPageSize)

      // Current page should be reset to 1 when page size changes
      expect(accountsStore.currentPage).toBe(1)
      expect(accountsStore.pageSize).toBe(newPageSize)
    })
  })
})
