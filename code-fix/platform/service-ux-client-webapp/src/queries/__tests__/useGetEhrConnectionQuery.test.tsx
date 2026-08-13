// @vitest-environment happy-dom

import { renderHook, waitFor } from '@testing-library/react'
import { beforeEach, describe, expect, test } from 'vitest'
import type { ConnectionDomain } from '@/library-common-resources/validators/domains/Connection'
import type { TestEnvironment } from '@/src/environment/createTestEnvironment'
import { createTestContext } from '@/src/test/createTestContext'
import { wrapper } from '@/src/test/TestWrapper'
import { useGetEhrConnectionQuery } from '../useGetEhrConnectionQuery'

describe('useGetEhrConnectionQuery', () => {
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

  test('should fetch EHR connection data successfully', async () => {
    const mockRequest: ConnectionDomain.ConnectionGetOneRequest = {
      connectionId: 'conn-123'
    }

    const mockResponse: ConnectionDomain.ConnectionGetResponse = {
      id: 'conn-123',
      name: 'Epic Connection',
      type: 'sql',
      frequency: 'daily',
      time: '03:00:00',
      config: {
        host: 'epic.hospital.com',
        port: 5432,
        user: 'epic_user',
        database: 'epic_db',
        type: 'sql'
      },
      created_at: '2024-01-01T00:00:00Z',
      updated_at: '2024-01-01T01:00:00Z',
      last_processed_at: null,
      error: null
    }

    const getEhrConnectionSpy =
      environment.spies.restService.spyFor('getEhrConnection')
    getEhrConnectionSpy.mockResolvedValue(mockResponse)

    const { result } = renderHook(() => useGetEhrConnectionQuery(mockRequest), {
      wrapper
    })

    await waitFor(() => expect(result.current.isSuccess).toBe(true))

    expect(getEhrConnectionSpy).toHaveBeenCalledWith(mockRequest)
    expect(result.current.data).toEqual(mockResponse)
  })

  test('should handle errors gracefully', async () => {
    const mockRequest: ConnectionDomain.ConnectionGetOneRequest = {
      connectionId: 'conn-456'
    }

    const mockError = new Error('Failed to fetch EHR connection data')
    const getEhrConnectionSpy =
      environment.spies.restService.spyFor('getEhrConnection')
    getEhrConnectionSpy.mockRejectedValue(mockError)

    const { result } = renderHook(() => useGetEhrConnectionQuery(mockRequest), {
      wrapper
    })

    await waitFor(() => expect(result.current.isError).toBe(true))

    expect(result.current.error).toBeDefined()
    expect(getEhrConnectionSpy).toHaveBeenCalledWith(mockRequest)
  })

  test('should handle empty response', async () => {
    const mockRequest: ConnectionDomain.ConnectionGetOneRequest = {
      connectionId: 'conn-empty'
    }

    const emptyResponse: ConnectionDomain.ConnectionGetResponse = {
      id: 'conn-empty',
      name: '',
      type: 'sql',
      frequency: 'daily',
      time: '00:00:00',
      config: {
        host: 'empty.example.com',
        port: 5432,
        user: 'empty_user',
        database: 'empty_db',
        type: 'sql'
      },
      created_at: '2024-01-01T00:00:00Z',
      updated_at: '2024-01-01T00:00:00Z',
      last_processed_at: null,
      error: null
    }

    const getEhrConnectionSpy =
      environment.spies.restService.spyFor('getEhrConnection')
    getEhrConnectionSpy.mockResolvedValue(emptyResponse)

    const { result } = renderHook(() => useGetEhrConnectionQuery(mockRequest), {
      wrapper
    })

    await waitFor(() => expect(result.current.isSuccess).toBe(true))

    expect(result.current.data).toEqual(emptyResponse)
    expect(getEhrConnectionSpy).toHaveBeenCalledWith(mockRequest)
  })

  test('should handle loading state correctly', async () => {
    const mockRequest: ConnectionDomain.ConnectionGetOneRequest = {
      connectionId: 'conn-loading'
    }

    const mockResponse: ConnectionDomain.ConnectionGetResponse = {
      id: 'conn-loading',
      name: 'Loaded Connection',
      type: 'sql',
      frequency: 'daily',
      time: '03:00:00',
      config: {
        host: 'loading.example.com',
        port: 5432,
        user: 'loading_user',
        database: 'loading_db',
        type: 'sql'
      },
      created_at: '2024-01-01T00:00:00Z',
      updated_at: '2024-01-01T01:00:00Z',
      last_processed_at: null,
      error: null
    }

    const getEhrConnectionSpy =
      environment.spies.restService.spyFor('getEhrConnection')
    getEhrConnectionSpy.mockImplementation(
      () =>
        new Promise<ConnectionDomain.ConnectionGetResponse>(resolve =>
          setTimeout(() => resolve(mockResponse), 100)
        )
    )

    const { result } = renderHook(() => useGetEhrConnectionQuery(mockRequest), {
      wrapper
    })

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

  test('should handle network timeouts', async () => {
    const mockRequest: ConnectionDomain.ConnectionGetOneRequest = {
      connectionId: 'conn-timeout'
    }

    const timeoutError = new Error('Request timeout')
    timeoutError.name = 'TimeoutError'

    const getEhrConnectionSpy =
      environment.spies.restService.spyFor('getEhrConnection')
    getEhrConnectionSpy.mockRejectedValue(timeoutError)

    const { result } = renderHook(() => useGetEhrConnectionQuery(mockRequest), {
      wrapper
    })

    await waitFor(() => expect(result.current.isError).toBe(true))

    expect(result.current.error).toBeDefined()
    expect(result.current.error?.message).toBe('Request timeout')
    expect(result.current.data).toBeUndefined()
  })

  test('should handle refetch correctly', async () => {
    const mockRequest: ConnectionDomain.ConnectionGetOneRequest = {
      connectionId: 'conn-123'
    }

    const initialResponse: ConnectionDomain.ConnectionGetResponse = {
      id: 'conn-123',
      name: 'Initial Connection',
      type: 'sql',
      frequency: 'daily',
      time: '03:00:00',
      config: {
        host: 'initial.com',
        port: 5432,
        user: 'initial_user',
        database: 'initial_db',
        type: 'sql'
      },
      created_at: '2024-01-01T00:00:00Z',
      updated_at: '2024-01-01T01:00:00Z',
      last_processed_at: null,
      error: null
    }

    const refetchResponse: ConnectionDomain.ConnectionGetResponse = {
      ...initialResponse,
      name: 'Updated Connection',
      updated_at: '2024-01-02T01:00:00Z'
    }

    const getEhrConnectionSpy =
      environment.spies.restService.spyFor('getEhrConnection')
    getEhrConnectionSpy
      .mockResolvedValueOnce(initialResponse)
      .mockResolvedValueOnce(refetchResponse)

    const { result } = renderHook(() => useGetEhrConnectionQuery(mockRequest), {
      wrapper
    })

    // Wait for initial fetch
    await waitFor(() => expect(result.current.isSuccess).toBe(true))
    expect(result.current.data).toEqual(initialResponse)

    // Trigger refetch
    result.current.refetch()

    // Wait for refetch to complete
    await waitFor(() => expect(result.current.data).toEqual(refetchResponse))

    // Verify both calls were made
    expect(getEhrConnectionSpy).toHaveBeenCalledTimes(2)
  })
})
