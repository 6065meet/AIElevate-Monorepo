import { renderHook, waitFor } from '@testing-library/react'
import { beforeEach, describe, expect, test, vi } from 'vitest'
import type { OrganizationDomain } from '@/library-common-resources/validators/domains/Organization'
import type { TestEnvironment } from '@/src/environment/createTestEnvironment'
import { createTestContext } from '@/src/test/createTestContext'
import { wrapper } from '@/src/test/TestWrapper'
import { usePostOrganizationCreateMutation } from '../usePostOrganizationCreateMutation'

describe('usePostOrganizationCreateMutation', () => {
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

  test('should successfully create organization', async () => {
    const mockRequest: OrganizationDomain.OrganizationCreateRequest = {
      name: 'New Test Hospital',
      description: 'A new test healthcare organization',
      ehr_vendor_id: 'ehr-123',
      administrators: ['admin@example.com'],
      connection: {
        name: 'Test Connection',
        type: 'sql',
        frequency: 'daily',
        config: {
          type: 'sql',
          host: 'localhost',
          port: 8080,
          user: 'admin',
          password: 'password123',
          database: 'main_db'
        }
      }
    }
    const mockResponse: OrganizationDomain.OrganizationCreateResponse = {
      id: 'org-123',
      name: 'New Test Hospital',
      description: 'A new test healthcare organization',
      connection_id: 'conn-123',
      ehr_vendor_id: 'ehr-123',
      administrators: ['admin@example.com'],
      notes: false,
      status: 'healthy',
      created_at: '2024-01-01T00:00:00Z',
      updated_at: '2024-01-01T00:00:00Z',
      connection: {
        id: 'conn-123',
        name: 'Test Connection',
        type: 'sql',
        frequency: 'daily',
        config: {
          type: 'sql',
          host: 'localhost',
          port: 8080,
          user: 'admin',
          database: 'main_db'
        },
        error: null,
        last_processed_at: null,
        created_at: '2024-01-01T00:00:00Z',
        updated_at: '2024-01-01T00:00:00Z'
      }
    }

    const postOrganizationCreateSpy = environment.spies.restService.spyFor(
      'createOrganizationLegacy'
    )
    postOrganizationCreateSpy.mockResolvedValue(mockResponse)

    const { result } = renderHook(() => usePostOrganizationCreateMutation(), {
      wrapper
    })

    const mutationResult = await result.current.mutateAsync(mockRequest)

    expect(postOrganizationCreateSpy).toHaveBeenCalledWith(mockRequest)
    expect(mutationResult).toEqual(mockResponse)

    await waitFor(() => {
      expect(result.current.isSuccess).toBe(true)
      expect(result.current.isError).toBe(false)
    })
  })

  test('should handle error when organization creation fails', async () => {
    const mockRequest: OrganizationDomain.OrganizationCreateRequest = {
      name: 'Invalid Hospital',
      description: 'An organization that will fail to create',
      ehr_vendor_id: 'invalid-ehr',
      administrators: ['admin@example.com'],
      connection: {
        name: 'Test Connection',
        type: 'sql',
        frequency: 'daily',
        config: {
          type: 'sql',
          host: 'localhost',
          port: 8080,
          user: 'admin',
          password: 'password123',
          database: 'main_db'
        }
      }
    }
    const mockError = new Error('Failed to create organization')

    const postOrganizationCreateSpy = environment.spies.restService.spyFor(
      'createOrganizationLegacy'
    )
    postOrganizationCreateSpy.mockRejectedValue(mockError)

    const consoleErrorSpy = vi
      .spyOn(console, 'error')
      .mockImplementation(() => {})

    const { result } = renderHook(() => usePostOrganizationCreateMutation(), {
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
      'Failed to create organization:',
      mockError
    )

    consoleErrorSpy.mockRestore()
  })

  test('should handle isPending state during mutation', async () => {
    const mockRequest: OrganizationDomain.OrganizationCreateRequest = {
      name: 'Test Hospital',
      description: 'A test healthcare organization',
      ehr_vendor_id: 'ehr-123',
      administrators: ['admin@example.com'],
      connection: {
        name: 'Test Connection',
        type: 'sql',
        frequency: 'daily',
        config: {
          type: 'sql',
          host: 'localhost',
          port: 8080,
          user: 'admin',
          password: 'password123',
          database: 'main_db'
        }
      }
    }
    const mockResponse: OrganizationDomain.OrganizationCreateResponse = {
      id: 'org-456',
      name: 'Test Hospital',
      description: 'A test healthcare organization',
      connection_id: 'conn-456',
      ehr_vendor_id: 'ehr-123',
      administrators: ['admin@example.com'],
      notes: false,
      status: 'healthy',
      created_at: '2024-01-01T00:00:00Z',
      updated_at: '2024-01-01T00:00:00Z',
      connection: {
        id: 'conn-456',
        name: 'Test Connection',
        type: 'sql',
        frequency: 'daily',
        config: {
          type: 'sql',
          host: 'localhost',
          port: 8080,
          user: 'admin',
          database: 'main_db'
        },
        error: null,
        last_processed_at: null,
        created_at: '2024-01-01T00:00:00Z',
        updated_at: '2024-01-01T00:00:00Z'
      }
    }

    const postOrganizationCreateSpy = environment.spies.restService.spyFor(
      'createOrganizationLegacy'
    )
    postOrganizationCreateSpy.mockImplementation(
      () =>
        new Promise<OrganizationDomain.OrganizationCreateResponse>(resolve =>
          setTimeout(() => resolve(mockResponse), 100)
        )
    )

    const { result } = renderHook(() => usePostOrganizationCreateMutation(), {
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
    const mockRequest: OrganizationDomain.OrganizationCreateRequest = {
      name: 'Test Hospital',
      description: 'A test healthcare organization',
      ehr_vendor_id: 'ehr-123',
      administrators: ['admin@example.com'],
      connection: {
        name: 'Test Connection',
        type: 'sql',
        frequency: 'daily',
        config: {
          type: 'sql',
          host: 'localhost',
          port: 8080,
          user: 'admin',
          password: 'password123',
          database: 'main_db'
        }
      }
    }
    const mockStringError = 'String error message'

    const postOrganizationCreateSpy = environment.spies.restService.spyFor(
      'createOrganizationLegacy'
    )
    postOrganizationCreateSpy.mockRejectedValue(mockStringError)

    const consoleErrorSpy = vi
      .spyOn(console, 'error')
      .mockImplementation(() => {})

    const { result } = renderHook(() => usePostOrganizationCreateMutation(), {
      wrapper
    })

    await expect(result.current.mutateAsync(mockRequest)).rejects.toBe(
      mockStringError
    )

    await waitFor(() => {
      expect(result.current.isError).toBe(true)
    })

    expect(consoleErrorSpy).toHaveBeenCalledWith(
      'Failed to create organization:',
      mockStringError
    )

    consoleErrorSpy.mockRestore()
  })

  test('should handle unsuccessful organization creation response', async () => {
    const mockRequest: OrganizationDomain.OrganizationCreateRequest = {
      name: 'Test Hospital',
      description: 'A test healthcare organization',
      ehr_vendor_id: 'invalid-id',
      administrators: ['admin@example.com'],
      connection: {
        name: 'Test Connection',
        type: 'sql',
        frequency: 'daily',
        config: {
          type: 'sql',
          host: 'localhost',
          port: 8080,
          user: 'admin',
          password: 'password123',
          database: 'main_db'
        }
      }
    }

    // Since OrganizationDomain.OrganizationCreateResponse cannot have an error field,
    // this test should throw an actual error instead
    const mockError = new Error('Invalid EHR vendor ID provided')

    const postOrganizationCreateSpy = environment.spies.restService.spyFor(
      'createOrganizationLegacy'
    )
    postOrganizationCreateSpy.mockRejectedValue(mockError)

    const { result } = renderHook(() => usePostOrganizationCreateMutation(), {
      wrapper
    })

    await expect(result.current.mutateAsync(mockRequest)).rejects.toThrow(
      'Invalid EHR vendor ID provided'
    )

    expect(postOrganizationCreateSpy).toHaveBeenCalledWith(mockRequest)

    await waitFor(() => {
      expect(result.current.isError).toBe(true)
    })
  })
})
