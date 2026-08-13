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

    it('should handle manual organization status check successfully', async () => {
      const environment = testContext.createEnvironment()
      environment.spies.axiosMockAdapter
        .onGet('/api/organizations')
        .reply(200, [])
      environment.spies.axiosMockAdapter
        .onGet('/api/user/profile')
        .reply(200, { id: 1, name: 'Test User' })

      const mockResponse = { hasErrors: false, data: 'test' }
      const restServiceSpy = environment.spies.restService.spyFor(
        'getOrganizationStatusCheck'
      )
      restServiceSpy.mockResolvedValue(mockResponse)

      const { dataPollerStore } = testContext.createStores()

      const result = await dataPollerStore.checkOrganizationStatus({})

      expect(result).toEqual(mockResponse)
      expect(dataPollerStore.organizationStatusData).toEqual(mockResponse)
      expect(dataPollerStore.organizationStatusPollerError).toBeNull()
      expect(dataPollerStore.organizationStatusPollerLastUpdate).not.toBeNull()
    })

    it('should handle manual organization status check error', async () => {
      const environment = testContext.createEnvironment()
      environment.spies.axiosMockAdapter
        .onGet('/api/organizations')
        .reply(200, [])
      environment.spies.axiosMockAdapter
        .onGet('/api/user/profile')
        .reply(200, { id: 1, name: 'Test User' })

      const restServiceSpy = environment.spies.restService.spyFor(
        'getOrganizationStatusCheck'
      )
      restServiceSpy.mockRejectedValue(new Error('Network error'))

      const { dataPollerStore } = testContext.createStores()

      await expect(dataPollerStore.checkOrganizationStatus({})).rejects.toThrow(
        'Network error'
      )
      expect(dataPollerStore.organizationStatusPollerError).toBe(
        'Network error'
      )
    })
  })

  describe('defaultOrganizationStatusRequest computed', () => {
    it('should return empty object as default request', () => {
      const { dataPollerStore } = testContext.createStores()

      expect(dataPollerStore.defaultOrganizationStatusRequest).toEqual({})
    })
  })
})
