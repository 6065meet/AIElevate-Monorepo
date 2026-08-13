import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createTestContext } from '@/src/test/createTestContext'

describe('DataPollerStore', () => {
  const testContext = createTestContext()

  beforeEach(() => {
    testContext.restoreAll()
    vi.useRealTimers()
    vi.useFakeTimers()
  })

  afterEach(() => {
    vi.runOnlyPendingTimers()
    vi.clearAllTimers()
    vi.useRealTimers()
  })

  describe('Organization Status Poller', () => {
    it('should initialize with default state', () => {
      const { dataPollerStore } = testContext.createStores()

      expect(dataPollerStore.isOrganizationStatusPollerEnabled).toBe(false)
      expect(dataPollerStore.isOrganizationStatusPollerActive).toBe(false)
      expect(dataPollerStore.isOrganizationStatusPollerLoading).toBe(false)
      expect(dataPollerStore.organizationStatusPollerInterval).toBe(3600000)
      expect(dataPollerStore.organizationStatusPollerLastUpdate).toBeNull()
      expect(dataPollerStore.organizationStatusPollerError).toBeNull()
      expect(dataPollerStore.organizationStatusData).toBeNull()
    })

    it('should start organization status poller with default config', () => {
      const { dataPollerStore } = testContext.createStores()

      dataPollerStore.startOrganizationStatusPoller()

      expect(dataPollerStore.isOrganizationStatusPollerEnabled).toBe(true)
      expect(dataPollerStore.isOrganizationStatusPollerActive).toBe(true)
      expect(dataPollerStore.organizationStatusPollerInterval).toBe(3600000)
    })

    it('should start organization status poller with custom config', () => {
      const { dataPollerStore } = testContext.createStores()
      const customInterval = 5000

      dataPollerStore.startOrganizationStatusPoller({
        intervalMs: customInterval,
        enabled: true
      })

      expect(dataPollerStore.isOrganizationStatusPollerEnabled).toBe(true)
      expect(dataPollerStore.isOrganizationStatusPollerActive).toBe(true)
      expect(dataPollerStore.organizationStatusPollerInterval).toBe(
        customInterval
      )
    })

    it('should not restart poller if already active', () => {
      const { dataPollerStore } = testContext.createStores()

      dataPollerStore.startOrganizationStatusPoller({ intervalMs: 5000 })
      expect(dataPollerStore.organizationStatusPollerInterval).toBe(5000)

      dataPollerStore.startOrganizationStatusPoller({ intervalMs: 10000 })
      expect(dataPollerStore.organizationStatusPollerInterval).toBe(5000)
    })

    it('should stop organization status poller', () => {
      const { dataPollerStore } = testContext.createStores()

      dataPollerStore.startOrganizationStatusPoller()
      expect(dataPollerStore.isOrganizationStatusPollerActive).toBe(true)

      dataPollerStore.stopOrganizationStatusPoller()
      expect(dataPollerStore.isOrganizationStatusPollerActive).toBe(false)
      expect(dataPollerStore.organizationStatusPollerError).toBeNull()
    })

    it('should record successful organization status update', () => {
      const { dataPollerStore } = testContext.createStores()
      const beforeTime = new Date()

      dataPollerStore.recordOrganizationStatusUpdate()

      const afterTime = new Date()
      const recordedTime = dataPollerStore.organizationStatusPollerLastUpdate

      expect(recordedTime).not.toBeNull()
      if (recordedTime) {
        expect(recordedTime.getTime()).toBeGreaterThanOrEqual(
          beforeTime.getTime()
        )
        expect(recordedTime.getTime()).toBeLessThanOrEqual(afterTime.getTime())
      }
      expect(dataPollerStore.organizationStatusPollerError).toBeNull()
    })

    it('should record organization status error', () => {
      const { dataPollerStore } = testContext.createStores()
      const errorMessage = 'Network error occurred'

      dataPollerStore.recordOrganizationStatusError(errorMessage)

      expect(dataPollerStore.organizationStatusPollerError).toBe(errorMessage)
    })

    it('should clear error when recording successful update', () => {
      const { dataPollerStore } = testContext.createStores()

      dataPollerStore.recordOrganizationStatusError('Previous error')
      expect(dataPollerStore.organizationStatusPollerError).toBe(
        'Previous error'
      )

      dataPollerStore.recordOrganizationStatusUpdate()
      expect(dataPollerStore.organizationStatusPollerError).toBeNull()
    })

    it('should derive status from organizations on poller start', async () => {
      const environment = testContext.createEnvironment()
      environment.spies.restService
        .spyFor('getOrganizationList')
        .mockResolvedValue([
          {
            id: '1',
            name: 'Org A',
            status: 'error',
            error_code: 'orphaned_connection',
            ehr_vendor_id: 'v1',
            created_at: '',
            updated_at: ''
          },
          {
            id: '2',
            name: 'Org B',
            status: 'healthy',
            ehr_vendor_id: 'v1',
            created_at: '',
            updated_at: ''
          }
        ])
      const { dataPollerStore, organizationsStore } = testContext.createStores()
      await organizationsStore.init()

      dataPollerStore.startOrganizationStatusPoller()

      expect(dataPollerStore.organizationStatusData).toEqual({
        hasErrors: true,
        errorCount: 1,
        totalOrganizations: 2
      })
      expect(dataPollerStore.organizationStatusPollerLastUpdate).not.toBeNull()
    })

    it('should report no errors when all organizations are healthy', async () => {
      const environment = testContext.createEnvironment()
      environment.spies.restService
        .spyFor('getOrganizationList')
        .mockResolvedValue([
          {
            id: '1',
            name: 'Org A',
            status: 'healthy',
            ehr_vendor_id: 'v1',
            created_at: '',
            updated_at: ''
          },
          {
            id: '2',
            name: 'Org B',
            status: 'healthy',
            ehr_vendor_id: 'v1',
            created_at: '',
            updated_at: ''
          }
        ])
      const { dataPollerStore, organizationsStore } = testContext.createStores()
      await organizationsStore.init()

      dataPollerStore.startOrganizationStatusPoller()

      expect(dataPollerStore.organizationStatusData).toEqual({
        hasErrors: false,
        errorCount: 0,
        totalOrganizations: 2
      })
    })

    it('should refetch organizations on interval tick', async () => {
      const environment = testContext.createEnvironment()
      environment.spies.restService
        .spyFor('getOrganizationList')
        .mockResolvedValue([])
      const { dataPollerStore, organizationsStore } = testContext.createStores()
      await organizationsStore.init()

      const refetchSpy = vi
        .spyOn(organizationsStore, 'refetchOrganizations')
        .mockResolvedValue()

      dataPollerStore.startOrganizationStatusPoller({ intervalMs: 5000 })
      expect(refetchSpy).not.toHaveBeenCalled()

      await vi.advanceTimersByTimeAsync(5000)
      expect(refetchSpy).toHaveBeenCalledTimes(1)

      await vi.advanceTimersByTimeAsync(5000)
      expect(refetchSpy).toHaveBeenCalledTimes(2)
    })

    it('should handle manual organization status check successfully', async () => {
      const environment = testContext.createEnvironment()
      environment.spies.restService
        .spyFor('getOrganizationList')
        .mockResolvedValue([
          {
            id: '1',
            name: 'Org A',
            status: 'error',
            error_code: 'orphaned_connection',
            ehr_vendor_id: 'v1',
            created_at: '',
            updated_at: ''
          }
        ])
      const { dataPollerStore, organizationsStore } = testContext.createStores()
      await organizationsStore.init()

      const result = await dataPollerStore.checkOrganizationStatus()

      expect(result).toEqual({
        hasErrors: true,
        errorCount: 1,
        totalOrganizations: 1
      })
      expect(dataPollerStore.organizationStatusData).toEqual({
        hasErrors: true,
        errorCount: 1,
        totalOrganizations: 1
      })
      expect(dataPollerStore.organizationStatusPollerError).toBeNull()
      expect(dataPollerStore.organizationStatusPollerLastUpdate).not.toBeNull()
    })

    it('should handle manual organization status check error', async () => {
      const { dataPollerStore, organizationsStore } = testContext.createStores()

      vi.spyOn(organizationsStore, 'refetchOrganizations').mockRejectedValue(
        new Error('Network error')
      )

      await expect(dataPollerStore.checkOrganizationStatus()).rejects.toThrow(
        'Network error'
      )
      expect(dataPollerStore.organizationStatusPollerError).toBe(
        'Network error'
      )
    })

    it('should reactively update when organizations are refetched outside the poller', async () => {
      const getOrganizationListSpy = testContext
        .createEnvironment()
        .spies.restService.spyFor('getOrganizationList')

      getOrganizationListSpy.mockResolvedValue([
        {
          id: '1',
          name: 'Org A',
          status: 'healthy',
          ehr_vendor_id: 'v1',
          created_at: '',
          updated_at: ''
        }
      ])

      const { dataPollerStore, organizationsStore } = testContext.createStores()
      await organizationsStore.init()

      expect(dataPollerStore.organizationStatusData).toEqual({
        hasErrors: false,
        errorCount: 0,
        totalOrganizations: 1
      })

      // Simulate org status changing on the server; refetch triggered externally (e.g. window focus)
      getOrganizationListSpy.mockResolvedValue([
        {
          id: '1',
          name: 'Org A',
          status: 'error',
          error_code: 'orphaned_connection',
          ehr_vendor_id: 'v1',
          created_at: '',
          updated_at: ''
        }
      ])
      await organizationsStore.refetchOrganizations()

      // Banner data must update automatically — no poller tick required
      expect(dataPollerStore.organizationStatusData).toEqual({
        hasErrors: true,
        errorCount: 1,
        totalOrganizations: 1
      })
    })
  })
})
