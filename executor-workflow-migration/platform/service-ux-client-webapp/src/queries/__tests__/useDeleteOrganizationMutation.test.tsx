// @vitest-environment happy-dom

import { renderHook, waitFor } from '@testing-library/react'
import { beforeEach, describe, expect, test, vi } from 'vitest'
import type { OrganizationDomain } from '@/library-common-resources/validators/domains/Organization'
import type { TestEnvironment } from '@/src/environment/createTestEnvironment'
import { createTestContext } from '@/src/test/createTestContext'
import { wrapper } from '@/src/test/TestWrapper'
import { useDeleteOrganizationMutation } from '../useDeleteOrganizationMutation'

describe('useDeleteOrganizationMutation', () => {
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

  test('should successfully delete organization', async () => {
    const mockRequest: OrganizationDomain.OrganizationDeleteRequest = {
      id: 'org-123'
    }

    const mockResponse: OrganizationDomain.OrganizationDeleteResponse = {
      success: true,
      message: 'Organization deleted successfully'
    }

    const deleteOrganizationSpy =
      environment.spies.restService.spyFor('deleteOrganization')
    deleteOrganizationSpy.mockResolvedValue(mockResponse)

    const { result } = renderHook(() => useDeleteOrganizationMutation(), {
      wrapper
    })

    const mutationResult = await result.current.mutateAsync(mockRequest)

    expect(deleteOrganizationSpy).toHaveBeenCalledWith(mockRequest)
    expect(mutationResult).toEqual(mockResponse)

    await waitFor(() => {
      expect(result.current.isSuccess).toBe(true)
      expect(result.current.data).toEqual(mockResponse)
    })
  })

  test('should handle errors when deleting organization', async () => {
    const mockRequest: OrganizationDomain.OrganizationDeleteRequest = {
      id: 'org-123'
    }

    const mockError = new Error('Failed to delete organization')
    const deleteOrganizationSpy =
      environment.spies.restService.spyFor('deleteOrganization')
    deleteOrganizationSpy.mockRejectedValue(mockError)

    const consoleErrorSpy = vi
      .spyOn(console, 'error')
      .mockImplementation(() => {})

    const { result } = renderHook(() => useDeleteOrganizationMutation(), {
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
      'Failed to delete organization:',
      mockError
    )

    consoleErrorSpy.mockRestore()
  })

  test('should handle isPending state during mutation', async () => {
    const mockRequest: OrganizationDomain.OrganizationDeleteRequest = {
      id: 'org-123'
    }

    const mockResponse: OrganizationDomain.OrganizationDeleteResponse = {
      success: true,
      message: 'Organization deleted successfully'
    }

    const deleteOrganizationSpy =
      environment.spies.restService.spyFor('deleteOrganization')
    deleteOrganizationSpy.mockImplementation(
      () =>
        new Promise<OrganizationDomain.OrganizationDeleteResponse>(resolve =>
          setTimeout(() => resolve(mockResponse), 100)
        )
    )

    const { result } = renderHook(() => useDeleteOrganizationMutation(), {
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
    const mockRequest: OrganizationDomain.OrganizationDeleteRequest = {
      id: 'org-123'
    }

    const stringError = 'String error message'
    const consoleErrorSpy = vi
      .spyOn(console, 'error')
      .mockImplementation(() => {})

    const deleteOrganizationSpy =
      environment.spies.restService.spyFor('deleteOrganization')
    deleteOrganizationSpy.mockRejectedValue(stringError)

    const { result } = renderHook(() => useDeleteOrganizationMutation(), {
      wrapper
    })

    await expect(result.current.mutateAsync(mockRequest)).rejects.toEqual(
      stringError
    )

    expect(consoleErrorSpy).toHaveBeenCalledWith(
      'Failed to delete organization:',
      stringError
    )

    consoleErrorSpy.mockRestore()
  })
})
