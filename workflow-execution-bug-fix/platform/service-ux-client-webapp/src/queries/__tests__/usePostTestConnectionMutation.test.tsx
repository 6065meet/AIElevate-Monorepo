import { renderHook, waitFor } from '@testing-library/react'
import { beforeEach, describe, expect, test, vi } from 'vitest'
import type { ConnectionDomain } from '@/library-common-resources/validators/domains/Connection'
import type { TestEnvironment } from '@/src/environment/createTestEnvironment'
import { createTestContext } from '@/src/test/createTestContext'
import { wrapper } from '@/src/test/TestWrapper'
import { usePostTestConnectionMutation } from '../usePostTestConnectionMutation'

describe('usePostTestConnectionMutation', () => {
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

  test('should successfully test connection', async () => {
    const mockRequest: ConnectionDomain.ConnectionTestRequest = {
      name: 'Test Connection',
      type: 'sql',
      frequency: 'daily',
      time: '03:00:00',
      config: {
        host: 'test-server.example.com',
        port: 8080,
        database: 'main_db',
        user: 'testuser',
        password: 'testpassword',
        type: 'sql'
      },
      error: null,
      last_processed_at: null
    }
    const mockResponse: ConnectionDomain.ConnectionTestResponse = {
      success: true,
      message: 'Connection successful'
    }

    // Mock RestService through testContext environment
    const postTestConnectionSpy =
      environment.spies.restService.spyFor('postTestConnection')
    postTestConnectionSpy.mockResolvedValue(mockResponse)

    const { result } = renderHook(() => usePostTestConnectionMutation(), {
      wrapper
    })

    const mutationResult = await result.current.mutateAsync(mockRequest)

    expect(postTestConnectionSpy).toHaveBeenCalledWith(mockRequest)
    expect(mutationResult).toEqual(mockResponse)

    await waitFor(() => {
      expect(result.current.isSuccess).toBe(true)
      expect(result.current.isError).toBe(false)
    })
  })

  test('should handle error when testing connection fails', async () => {
    const mockRequest: ConnectionDomain.ConnectionTestRequest = {
      name: 'Test Connection',
      type: 'sql',
      frequency: 'daily',
      time: '03:00:00',
      config: {
        host: 'invalid-server.example.com',
        port: 8080,
        database: 'main_db',
        user: 'testuser',
        password: 'testpassword',
        type: 'sql'
      },
      error: null,
      last_processed_at: null
    }
    const mockError = new Error('Failed to test connection')

    // Mock RestService error through testContext environment
    const postTestConnectionSpy =
      environment.spies.restService.spyFor('postTestConnection')
    postTestConnectionSpy.mockRejectedValue(mockError)

    const consoleErrorSpy = vi
      .spyOn(console, 'error')
      .mockImplementation(() => {})

    const { result } = renderHook(() => usePostTestConnectionMutation(), {
      wrapper
    })

    await expect(result.current.mutateAsync(mockRequest)).rejects.toThrow(
      mockError
    )

    await waitFor(() => {
      expect(result.current.isError).toBe(true)
      expect(result.current.error).toBeDefined()
    })

    expect(consoleErrorSpy).toHaveBeenCalledWith(
      'Failed to test connection:',
      mockError
    )

    consoleErrorSpy.mockRestore()
  })

  test('should handle isPending state during mutation', async () => {
    const mockRequest: ConnectionDomain.ConnectionTestRequest = {
      name: 'Test Connection',
      type: 'sql',
      frequency: 'daily',
      time: '03:00:00',
      config: {
        host: 'test-server.example.com',
        port: 8080,
        database: 'main_db',
        user: 'testuser',
        password: 'testpassword',
        type: 'sql'
      },
      error: null,
      last_processed_at: null
    }
    const mockResponse: ConnectionDomain.ConnectionTestResponse = {
      success: true,
      message: 'Connection successful'
    }

    // Mock RestService with delay through testContext environment
    const postTestConnectionSpy =
      environment.spies.restService.spyFor('postTestConnection')
    postTestConnectionSpy.mockImplementation(
      () => new Promise(resolve => setTimeout(() => resolve(mockResponse), 100))
    )

    const { result } = renderHook(() => usePostTestConnectionMutation(), {
      wrapper
    })

    const mutationPromise = result.current.mutateAsync(mockRequest)

    await waitFor(() => {
      expect(result.current.isPending).toBe(true)
    })

    await mutationPromise

    await waitFor(() => {
      expect(result.current.isPending).toBe(false)
    })
  })

  test('should handle non-Error objects in error handling', async () => {
    const mockRequest: ConnectionDomain.ConnectionTestRequest = {
      name: 'Test Connection',
      type: 'sql',
      frequency: 'daily',
      time: '03:00:00',
      config: {
        host: 'test-server.example.com',
        port: 8080,
        database: 'main_db',
        user: 'testuser',
        password: 'testpassword',
        type: 'sql'
      },
      error: null,
      last_processed_at: null
    }
    const mockStringError = 'String error message'

    // Mock RestService string error through testContext environment
    const postTestConnectionSpy =
      environment.spies.restService.spyFor('postTestConnection')
    postTestConnectionSpy.mockRejectedValue(mockStringError)

    const consoleErrorSpy = vi
      .spyOn(console, 'error')
      .mockImplementation(() => {})

    const { result } = renderHook(() => usePostTestConnectionMutation(), {
      wrapper
    })

    await expect(result.current.mutateAsync(mockRequest)).rejects.toBe(
      mockStringError
    )

    await waitFor(() => {
      expect(result.current.isError).toBe(true)
    })

    expect(consoleErrorSpy).toHaveBeenCalledWith(
      'Failed to test connection:',
      mockStringError
    )

    consoleErrorSpy.mockRestore()
  })

  test('should handle connection failure response', async () => {
    const mockRequest: ConnectionDomain.ConnectionTestRequest = {
      name: 'Test Connection',
      type: 'sql',
      frequency: 'daily',
      time: '03:00:00',
      config: {
        host: 'test-server.example.com',
        port: 8080,
        database: 'main_db',
        user: 'testuser',
        password: 'wrong-password',
        type: 'sql'
      },
      error: null,
      last_processed_at: null
    }

    // Connection test ran successfully but authentication failed
    const mockResponse: ConnectionDomain.ConnectionTestResponse = {
      success: false,
      message: 'Authentication failed',
      error: 'UNAUTHORIZED'
    }

    // Mock RestService failure response through testContext environment
    const postTestConnectionSpy =
      environment.spies.restService.spyFor('postTestConnection')
    postTestConnectionSpy.mockResolvedValue(mockResponse)

    const { result } = renderHook(() => usePostTestConnectionMutation(), {
      wrapper
    })

    const mutationResult = await result.current.mutateAsync(mockRequest)

    expect(postTestConnectionSpy).toHaveBeenCalledWith(mockRequest)
    expect(mutationResult).toEqual(mockResponse)

    await waitFor(() => {
      expect(result.current.isSuccess).toBe(true)
      expect(result.current.isError).toBe(false)
      expect(result.current.data).toEqual(mockResponse)
    })
  })
})
