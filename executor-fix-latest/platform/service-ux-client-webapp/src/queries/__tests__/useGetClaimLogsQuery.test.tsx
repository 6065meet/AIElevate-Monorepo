import { renderHook, waitFor } from '@testing-library/react'
import { beforeEach, describe, expect, it } from 'vitest'
import type { TestEnvironment } from '@/src/environment/createTestEnvironment'
import { createTestContext } from '@/src/test/createTestContext'
import { wrapper } from '@/src/test/TestWrapper'
import { useGetClaimLogsQuery } from '../useGetClaimLogsQuery'

describe('useGetClaimLogsQuery', () => {
  const testContext = createTestContext()
  let environment: TestEnvironment

  beforeEach(() => {
    testContext.restoreAll()

    environment = testContext.createEnvironment()

    // Set up default axios mocks for common endpoints
    environment.spies.axiosMockAdapter
      .onGet('/api/organizations')
      .reply(200, [])
    environment.spies.axiosMockAdapter
      .onGet('/api/user/profile')
      .reply(200, { id: 1, name: 'Test User' })
    environment.spies.axiosMockAdapter
      .onAny()
      .reply(404, { error: 'Not mocked' })
  })

  it('should fetch claim logs and return data', async () => {
    const mockRequest = { id: 'claim123' }
    const mockClaimLogsResponse = {
      id: 'log1',
      workflowId: 'wf1',
      claimId: 'claim123',
      title: 'Test Log',
      status: 'success',
      startedAt: '2023-01-01T00:00:00Z',
      endedAt: '2023-01-01T01:00:00Z',
      inputs: '{}',
      outputs: '{}',
      processData: '{}',
      error: '',
      elapsedTime: 3600
    }

    const getClaimLogsSpy =
      environment.spies.claimsRestService.spyFor('getClaimLogs')
    getClaimLogsSpy.mockResolvedValue(mockClaimLogsResponse)

    const { result } = renderHook(
      () => useGetClaimLogsQuery(mockRequest, true),
      { wrapper }
    )

    await waitFor(() => {
      expect(result.current.isSuccess).toBe(true)
    })

    expect(result.current.data).toEqual(mockClaimLogsResponse)
    expect(getClaimLogsSpy).toHaveBeenCalledWith(mockRequest)
  })

  it('should not fetch when enabled is false', async () => {
    const mockRequest = { id: 'claim123' }

    const getClaimLogsSpy =
      environment.spies.claimsRestService.spyFor('getClaimLogs')

    renderHook(() => useGetClaimLogsQuery(mockRequest, false), {
      wrapper
    })

    expect(getClaimLogsSpy).not.toHaveBeenCalled()
  })

  it('should handle errors gracefully', async () => {
    const mockRequest = { id: 'invalid-claim' }
    const mockError = new Error('Failed to fetch claim logs')

    const getClaimLogsSpy =
      environment.spies.claimsRestService.spyFor('getClaimLogs')
    getClaimLogsSpy.mockRejectedValue(mockError)

    const { result } = renderHook(
      () => useGetClaimLogsQuery(mockRequest, true),
      { wrapper }
    )

    await waitFor(() => {
      expect(result.current.isError).toBe(true)
    })

    expect(result.current.error).toEqual(mockError)
    expect(result.current.data).toBeUndefined()
  })

  it('should handle empty response', async () => {
    const mockRequest = { id: 'empty-claim' }
    const emptyResponse = null

    const getClaimLogsSpy =
      environment.spies.claimsRestService.spyFor('getClaimLogs')
    getClaimLogsSpy.mockResolvedValue(emptyResponse)

    const { result } = renderHook(
      () => useGetClaimLogsQuery(mockRequest, true),
      { wrapper }
    )

    await waitFor(() => {
      expect(result.current.isSuccess).toBe(true)
    })

    expect(result.current.data).toBeNull()
  })

  it('should handle loading state correctly', async () => {
    const mockRequest = { id: 'loading-claim' }
    const mockResponse = {
      id: 'log-loading',
      workflowId: 'wf-loading',
      claimId: 'loading-claim',
      title: 'Loading Test Log',
      status: 'pending',
      startedAt: '2023-01-01T00:00:00Z',
      endedAt: null,
      inputs: '{}',
      outputs: '{}',
      processData: '{}',
      error: '',
      elapsedTime: 0
    }

    const getClaimLogsSpy =
      environment.spies.claimsRestService.spyFor('getClaimLogs')
    getClaimLogsSpy.mockImplementation(
      () => new Promise(resolve => setTimeout(() => resolve(mockResponse), 100))
    )

    const { result } = renderHook(
      () => useGetClaimLogsQuery(mockRequest, true),
      { wrapper }
    )

    // Initially should be loading
    expect(result.current.isLoading).toBe(true)
    expect(result.current.data).toBeUndefined()
    expect(result.current.isError).toBe(false)

    // Wait for the query to resolve
    await waitFor(() => expect(result.current.isLoading).toBe(false))

    // Verify final state
    expect(result.current.isSuccess).toBe(true)
    expect(result.current.data).toEqual(mockResponse)
    expect(result.current.isError).toBe(false)
  })
})
