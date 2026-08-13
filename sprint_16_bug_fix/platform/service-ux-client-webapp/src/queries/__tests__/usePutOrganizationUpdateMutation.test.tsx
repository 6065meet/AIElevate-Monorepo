import { renderHook, waitFor } from '@testing-library/react'
import { beforeEach, describe, expect, test } from 'vitest'
import type { OrganizationDomain } from '@/library-common-resources/validators/domains/Organization'
import type { TestEnvironment } from '@/src/environment/createTestEnvironment'
import { createTestContext } from '@/src/test/createTestContext'
import { wrapper } from '@/src/test/TestWrapper'
import { usePutOrganizationUpdateMutation } from '../usePutOrganizationUpdateMutation'

describe('usePutOrganizationUpdateMutation', () => {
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

  test('should successfully update organization', async () => {
    const organizationId = 'org-123'
    const mockRequest: OrganizationDomain.OrganizationUpdateRequest = {
      name: 'Updated Hospital',
      description: 'An updated healthcare facility',
      connection_id: 'conn-456',
      ehr_vendor_id: 'ehr-123',
      administrators: ['admin@example.com']
    }

    const mockResponse: OrganizationDomain.OrganizationUpdateResponse = {
      id: 'org-123',
      name: 'Updated Hospital',
      description: 'An updated healthcare facility',
      ehr_vendor_id: 'ehr-123',
      connection_id: 'conn-456',
      administrators: ['admin@example.com'],
      frequency: 'daily',
      frequency_start_time: '08:00:00',
      status: 'healthy',
      created_at: '2023-01-01T00:00:00Z',
      updated_at: '2023-01-01T00:00:00Z'
    }

    const updateOrganizationSpy =
      environment.spies.restService.spyFor('updateOrganization')
    updateOrganizationSpy.mockResolvedValue(mockResponse)

    const { result } = renderHook(() => usePutOrganizationUpdateMutation(), {
      wrapper
    })

    const mutationResult = await result.current.mutateAsync({
      id: organizationId,
      data: mockRequest
    })

    expect(updateOrganizationSpy).toHaveBeenCalledWith(
      organizationId,
      mockRequest
    )
    expect(mutationResult).toEqual(mockResponse)

    await waitFor(() => {
      expect(result.current.isSuccess).toBe(true)
      expect(result.current.isError).toBe(false)
      expect(result.current.data).toEqual(mockResponse)
    })
  })

  test('should handle error when organization update fails', async () => {
    const organizationId = 'org-123'
    const mockRequest: OrganizationDomain.OrganizationUpdateRequest = {
      name: 'Invalid Hospital',
      description: 'An organization that will fail to update',
      connection_id: 'conn-456',
      ehr_vendor_id: 'invalid-ehr',
      administrators: ['admin@example.com']
    }
    const mockError = new Error('Failed to update organization')

    const updateOrganizationSpy =
      environment.spies.restService.spyFor('updateOrganization')
    updateOrganizationSpy.mockRejectedValue(mockError)

    const { result } = renderHook(() => usePutOrganizationUpdateMutation(), {
      wrapper
    })

    await expect(
      result.current.mutateAsync({
        id: organizationId,
        data: mockRequest
      })
    ).rejects.toThrow(mockError)

    await waitFor(() => {
      expect(result.current.isError).toBe(true)
      expect(result.current.error).toBeDefined()
    })
  })

  test('should handle non-Error objects in error handling', async () => {
    const organizationId = 'org-123'
    const mockRequest: OrganizationDomain.OrganizationUpdateRequest = {
      name: 'Test Hospital',
      description: 'A test healthcare organization',
      connection_id: 'conn-456',
      ehr_vendor_id: 'ehr-123',
      administrators: ['admin@example.com']
    }
    const mockStringError = 'String error message'

    const updateOrganizationSpy =
      environment.spies.restService.spyFor('updateOrganization')
    updateOrganizationSpy.mockRejectedValue(mockStringError)

    const { result } = renderHook(() => usePutOrganizationUpdateMutation(), {
      wrapper
    })

    await expect(
      result.current.mutateAsync({
        id: organizationId,
        data: mockRequest
      })
    ).rejects.toBe(mockStringError)

    await waitFor(() => {
      expect(result.current.isError).toBe(true)
    })
  })

  test('should handle unsuccessful organization update response', async () => {
    const organizationId = 'org-123'
    const mockRequest: OrganizationDomain.OrganizationUpdateRequest = {
      name: 'Updated Hospital',
      description: 'An updated healthcare facility',
      connection_id: 'conn-456',
      ehr_vendor_id: 'ehr-123',
      administrators: ['admin@example.com']
    }

    const mockResponse: OrganizationDomain.OrganizationUpdateResponse = {
      id: 'org-123',
      name: 'Updated Hospital',
      description: 'An updated healthcare facility',
      ehr_vendor_id: 'ehr-123',
      connection_id: 'conn-456',
      administrators: ['admin@example.com'],
      frequency: 'daily',
      frequency_start_time: '08:00:00',
      status: 'error',
      created_at: '2023-01-01T00:00:00Z',
      updated_at: '2023-01-01T00:00:00Z'
    }

    const updateOrganizationSpy =
      environment.spies.restService.spyFor('updateOrganization')
    updateOrganizationSpy.mockResolvedValue(mockResponse)

    const { result } = renderHook(() => usePutOrganizationUpdateMutation(), {
      wrapper
    })

    const mutationResult = await result.current.mutateAsync({
      id: organizationId,
      data: mockRequest
    })

    expect(updateOrganizationSpy).toHaveBeenCalledWith(
      organizationId,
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
    const organizationId = 'org-123'
    const mockRequest: OrganizationDomain.OrganizationUpdateRequest = {
      name: 'Updated Hospital',
      description: 'An updated healthcare facility',
      connection_id: 'conn-456',
      ehr_vendor_id: 'ehr-123',
      administrators: ['admin@example.com']
    }

    const mockResponse: OrganizationDomain.OrganizationUpdateResponse = {
      id: 'org-123',
      name: 'Updated Hospital',
      description: 'An updated healthcare facility',
      ehr_vendor_id: 'ehr-123',
      connection_id: 'conn-456',
      administrators: ['admin@example.com'],
      frequency: 'daily',
      frequency_start_time: '08:00:00',
      status: 'healthy',
      created_at: '2023-01-01T00:00:00Z',
      updated_at: '2023-01-01T00:00:00Z'
    }

    const updateOrganizationSpy =
      environment.spies.restService.spyFor('updateOrganization')
    updateOrganizationSpy.mockImplementation(
      () =>
        new Promise<OrganizationDomain.OrganizationUpdateResponse>(resolve =>
          setTimeout(() => resolve(mockResponse), 100)
        )
    )

    const { result } = renderHook(() => usePutOrganizationUpdateMutation(), {
      wrapper
    })

    const mutationPromise = result.current.mutateAsync({
      id: organizationId,
      data: mockRequest
    })

    await waitFor(() => {
      expect(result.current.isPending).toBe(true)
    })

    await mutationPromise

    await waitFor(() => {
      expect(result.current.isPending).toBe(false)
    })
  })
})
