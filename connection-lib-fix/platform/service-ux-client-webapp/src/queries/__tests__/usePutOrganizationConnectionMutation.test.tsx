import { renderHook, waitFor } from '@testing-library/react'
import { beforeEach, describe, expect, test, vi } from 'vitest'
import type { ConnectionDomain } from '@/library-common-resources/validators/domains/Connection'
import type { TestEnvironment } from '@/src/environment/createTestEnvironment'
import { createTestContext } from '@/src/test/createTestContext'
import { wrapper } from '@/src/test/TestWrapper'
import { usePutOrganizationConnectionMutation } from '../usePutOrganizationConnectionMutation'

describe('usePutOrganizationConnectionMutation', () => {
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

  test('should successfully update organization connection', async () => {
    const mockConnectionId = 'conn-123'
    const mockRequest: ConnectionDomain.ConnectionUpdateRequest = {
      name: 'Test SQL Connection',
      type: 'sql',
      frequency: 'daily',
      time: '03:00:00',
      config: {
        host: 'test-server.example.com',
        port: 5432,
        database: 'test_db',
        user: 'testuser',
        password: 'testpassword'
      }
    }

    const mockResponse: ConnectionDomain.ConnectionUpdateResponse = {
      id: 'conn-123',
      name: 'Test SQL Connection',
      type: 'sql',
      frequency: 'daily',
      time: '03:00:00',
      config: {
        host: 'test-server.example.com',
        port: 5432,
        database: 'test_db',
        user: 'testuser',
        type: 'sql'
      },
      created_at: '2024-01-01T00:00:00Z',
      updated_at: '2024-01-01T01:00:00Z',
      last_processed_at: null,
      error: null
    }

    const putOrganizationConnectionSpy = environment.spies.restService.spyFor(
      'putOrganizationConnection'
    )
    putOrganizationConnectionSpy.mockResolvedValue(mockResponse)

    const { result } = renderHook(
      () => usePutOrganizationConnectionMutation(),
      { wrapper }
    )

    const mutationResult = await result.current.mutateAsync({
      connectionId: mockConnectionId,
      request: mockRequest
    })

    expect(putOrganizationConnectionSpy).toHaveBeenCalledWith(
      mockConnectionId,
      mockRequest
    )
    expect(mutationResult).toEqual(mockResponse)

    await waitFor(() => {
      expect(result.current.isSuccess).toBe(true)
      expect(result.current.isError).toBe(false)
      expect(result.current.data).toEqual(mockResponse)
    })
  })

  test('should handle error when connection update fails', async () => {
    const mockConnectionId = 'conn-456'
    const mockRequest: ConnectionDomain.ConnectionUpdateRequest = {
      name: 'Invalid Connection',
      type: 'sql',
      frequency: 'daily',
      time: '03:00:00',
      config: {
        host: 'invalid-server.example.com',
        port: 5432,
        database: 'invalid_db',
        user: 'invaliduser',
        password: 'invalidpassword'
      }
    }

    const mockError = new Error('Failed to create system connection')
    const putOrganizationConnectionSpy = environment.spies.restService.spyFor(
      'putOrganizationConnection'
    )
    putOrganizationConnectionSpy.mockRejectedValue(mockError)

    const consoleErrorSpy = vi
      .spyOn(console, 'error')
      .mockImplementation(() => {})

    const { result } = renderHook(
      () => usePutOrganizationConnectionMutation(),
      { wrapper }
    )

    await expect(
      result.current.mutateAsync({
        connectionId: mockConnectionId,
        request: mockRequest
      })
    ).rejects.toThrow(mockError)

    await waitFor(() => {
      expect(result.current.isError).toBe(true)
      expect(result.current.error).toBeDefined()
    })

    expect(consoleErrorSpy).toHaveBeenCalledWith(
      'Failed to update organization connection:',
      mockError
    )

    consoleErrorSpy.mockRestore()
  })

  test('should handle unsuccessful connection update response', async () => {
    const mockConnectionId = 'conn-789'
    const mockRequest: ConnectionDomain.ConnectionUpdateRequest = {
      name: 'Test Connection',
      type: 'sql',
      frequency: 'daily',
      time: '03:00:00',
      config: {
        host: 'test-server.example.com',
        port: 5432,
        database: 'test_db',
        user: 'testuser',
        password: 'testpassword'
      }
    }

    const mockResponse: ConnectionDomain.ConnectionUpdateResponse = {
      id: 'conn-789',
      name: 'Test Connection',
      type: 'sql',
      frequency: 'daily',
      time: '03:00:00',
      config: {
        host: 'test-server.example.com',
        port: 5432,
        database: 'test_db',
        user: 'testuser',
        type: 'sql'
      },
      created_at: '2024-01-01T00:00:00Z',
      updated_at: '2024-01-01T01:00:00Z',
      last_processed_at: null,
      error: 'Database connection failed'
    }

    const putOrganizationConnectionSpy = environment.spies.restService.spyFor(
      'putOrganizationConnection'
    )
    putOrganizationConnectionSpy.mockResolvedValue(mockResponse)

    const { result } = renderHook(
      () => usePutOrganizationConnectionMutation(),
      { wrapper }
    )

    const mutationResult = await result.current.mutateAsync({
      connectionId: mockConnectionId,
      request: mockRequest
    })

    expect(putOrganizationConnectionSpy).toHaveBeenCalledWith(
      mockConnectionId,
      mockRequest
    )
    expect(mutationResult).toEqual(mockResponse)

    await waitFor(() => {
      expect(result.current.isSuccess).toBe(true)
      expect(result.current.isError).toBe(false)
      expect(result.current.data).toEqual(mockResponse)
    })
  })

  test('should handle isPending state during mutation', async () => {
    const mockConnectionId = 'conn-pending'
    const mockRequest: ConnectionDomain.ConnectionUpdateRequest = {
      name: 'Test Connection',
      type: 'sql',
      frequency: 'daily',
      time: '03:00:00',
      config: {
        host: 'test-server.example.com',
        port: 5432,
        database: 'test_db',
        user: 'testuser',
        password: 'testpassword'
      }
    }

    const mockResponse: ConnectionDomain.ConnectionUpdateResponse = {
      id: 'conn-456',
      name: 'Test Connection',
      type: 'sql',
      frequency: 'daily',
      time: '03:00:00',
      config: {
        host: 'test-server.example.com',
        port: 5432,
        database: 'test_db',
        user: 'testuser',
        type: 'sql'
      },
      created_at: '2024-01-01T00:00:00Z',
      updated_at: '2024-01-01T01:00:00Z',
      last_processed_at: null,
      error: null
    }

    const putOrganizationConnectionSpy = environment.spies.restService.spyFor(
      'putOrganizationConnection'
    )
    putOrganizationConnectionSpy.mockImplementation(
      () =>
        new Promise<ConnectionDomain.ConnectionUpdateResponse>(resolve =>
          setTimeout(() => resolve(mockResponse), 100)
        )
    )

    const { result } = renderHook(
      () => usePutOrganizationConnectionMutation(),
      { wrapper }
    )

    const mutationPromise = result.current.mutateAsync({
      connectionId: mockConnectionId,
      request: mockRequest
    })

    await waitFor(() => {
      expect(result.current.isPending).toBe(true)
    })

    await mutationPromise

    await waitFor(() => {
      expect(result.current.isPending).toBe(false)
    })
  })

  test('should handle non-Error objects in error handling', async () => {
    const mockConnectionId = 'conn-error'
    const mockRequest: ConnectionDomain.ConnectionUpdateRequest = {
      name: 'Test Connection',
      type: 'sql',
      frequency: 'daily',
      time: '03:00:00',
      config: {
        host: 'test-server.example.com',
        port: 5432,
        database: 'test_db',
        user: 'testuser',
        password: 'testpassword'
      }
    }

    const stringError = 'String error message'
    const consoleErrorSpy = vi
      .spyOn(console, 'error')
      .mockImplementation(() => {})

    const putOrganizationConnectionSpy = environment.spies.restService.spyFor(
      'putOrganizationConnection'
    )
    putOrganizationConnectionSpy.mockRejectedValue(stringError)

    const { result } = renderHook(
      () => usePutOrganizationConnectionMutation(),
      { wrapper }
    )

    await expect(
      result.current.mutateAsync({
        connectionId: mockConnectionId,
        request: mockRequest
      })
    ).rejects.toEqual(stringError)

    expect(consoleErrorSpy).toHaveBeenCalledWith(
      'Failed to update organization connection:',
      stringError
    )

    consoleErrorSpy.mockRestore()
  })

  test('should handle Epic configuration', async () => {
    const mockConnectionId = 'conn-epic'
    const mockRequest: ConnectionDomain.ConnectionUpdateRequest = {
      name: 'Epic SQL Connection',
      type: 'sql',
      frequency: 'hourly',
      time: '15:30:00',
      config: {
        host: 'epic.hospital.com',
        port: 1433,
        database: 'epic_db',
        user: 'epic_user',
        password: 'epic_password'
      }
    }

    const mockResponse: ConnectionDomain.ConnectionUpdateResponse = {
      id: 'conn-epic-789',
      name: 'Epic SQL Connection',
      type: 'sql',
      frequency: 'hourly',
      time: '02:00:00',
      config: {
        host: 'epic-server.epic.com',
        port: 1433,
        database: 'epic_db',
        user: 'epic_user',
        type: 'sql'
      },
      created_at: '2024-01-01T00:00:00Z',
      updated_at: '2024-01-01T01:00:00Z',
      last_processed_at: null,
      error: null
    }

    const putOrganizationConnectionSpy = environment.spies.restService.spyFor(
      'putOrganizationConnection'
    )
    putOrganizationConnectionSpy.mockResolvedValue(mockResponse)

    const { result } = renderHook(
      () => usePutOrganizationConnectionMutation(),
      { wrapper }
    )

    const mutationResult = await result.current.mutateAsync({
      connectionId: mockConnectionId,
      request: mockRequest
    })

    expect(putOrganizationConnectionSpy).toHaveBeenCalledWith(
      mockConnectionId,
      mockRequest
    )
    expect(mutationResult).toEqual(mockResponse)

    await waitFor(() => {
      expect(result.current.isSuccess).toBe(true)
      expect(result.current.data).toEqual(mockResponse)
    })
  })

  test('should handle network timeout errors', async () => {
    const mockConnectionId = 'conn-timeout'
    const mockRequest: ConnectionDomain.ConnectionUpdateRequest = {
      name: 'Timeout Connection',
      type: 'sql',
      frequency: 'daily',
      time: '03:00:00',
      config: {
        host: 'slow-server.example.com',
        port: 5432,
        database: 'timeout_db',
        user: 'testuser',
        password: 'testpassword'
      }
    }

    const networkError = new Error('Network timeout after 30 seconds')
    const putOrganizationConnectionSpy = environment.spies.restService.spyFor(
      'putOrganizationConnection'
    )
    putOrganizationConnectionSpy.mockRejectedValue(networkError)

    const consoleErrorSpy = vi
      .spyOn(console, 'error')
      .mockImplementation(() => {})

    const { result } = renderHook(
      () => usePutOrganizationConnectionMutation(),
      { wrapper }
    )

    await expect(
      result.current.mutateAsync({
        connectionId: mockConnectionId,
        request: mockRequest
      })
    ).rejects.toThrow(networkError)

    await waitFor(() => {
      expect(result.current.isError).toBe(true)
      expect(result.current.error).toBeDefined()
    })

    expect(consoleErrorSpy).toHaveBeenCalledWith(
      'Failed to update organization connection:',
      networkError
    )

    consoleErrorSpy.mockRestore()
  })
})
