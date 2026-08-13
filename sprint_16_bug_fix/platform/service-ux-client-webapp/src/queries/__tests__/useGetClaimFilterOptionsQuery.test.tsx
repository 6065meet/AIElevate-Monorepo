import { renderHook, waitFor } from '@testing-library/react'
import { beforeEach, describe, expect, it } from 'vitest'
import type { ClaimDomain } from '@/library-common-resources/validators/domains/Claim'
import { ClaimFilterOptionsEntity } from '@/src/entities/ClaimFilterOptionsEntity'
import type { TestEnvironment } from '@/src/environment/createTestEnvironment'
import { createTestContext } from '@/src/test/createTestContext'
import { wrapper } from '@/src/test/TestWrapper'
import { useGetClaimFilterOptionsQuery } from '../useGetClaimFilterOptionsQuery'

describe('useGetClaimFilterOptionsQuery', () => {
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

  it('should fetch filter options and return data', async () => {
    const mockRequest: ClaimDomain.ClaimFilterOptionsRequest = {
      field: 'patientName',
      search: 'john',
      limit: 10
    }

    const mockResponse: ClaimDomain.ClaimFilterOptionsResponse = {
      field: 'patientName',
      options: ['John Doe', 'John Smith', 'Johnny Wilson']
    }

    const getFilterOptionsSpy =
      environment.spies.claimsRestService.spyFor('getFilterOptions')
    getFilterOptionsSpy.mockResolvedValue(mockResponse)

    const { result } = renderHook(
      () => useGetClaimFilterOptionsQuery(mockRequest, true),
      { wrapper }
    )

    await waitFor(() => {
      expect(result.current.isSuccess).toBe(true)
    })

    expect(result.current.data).toBeInstanceOf(ClaimFilterOptionsEntity)
    expect(result.current.data?.field).toBe('patientName')
    expect(result.current.data?.options).toEqual([
      'John Doe',
      'John Smith',
      'Johnny Wilson'
    ])
    expect(getFilterOptionsSpy).toHaveBeenCalledWith(mockRequest)
  })

  it('should not fetch when enabled is false', async () => {
    const mockRequest: ClaimDomain.ClaimFilterOptionsRequest = {
      field: 'payer',
      search: 'blue',
      limit: 5
    }

    const getFilterOptionsSpy =
      environment.spies.claimsRestService.spyFor('getFilterOptions')

    renderHook(() => useGetClaimFilterOptionsQuery(mockRequest, false), {
      wrapper
    })

    expect(getFilterOptionsSpy).not.toHaveBeenCalled()
  })

  it('should fetch when search is empty', async () => {
    const mockRequest: ClaimDomain.ClaimFilterOptionsRequest = {
      field: 'payer',
      search: '',
      limit: 5
    }

    const getFilterOptionsSpy =
      environment.spies.claimsRestService.spyFor('getFilterOptions')

    renderHook(() => useGetClaimFilterOptionsQuery(mockRequest, true), {
      wrapper
    })

    expect(getFilterOptionsSpy).toHaveBeenCalled()
  })

  it('should handle errors gracefully', async () => {
    const mockRequest: ClaimDomain.ClaimFilterOptionsRequest = {
      field: 'invalidField' as any,
      search: 'test',
      limit: 10
    }

    const mockError = new Error('Failed to fetch filter options')

    const getFilterOptionsSpy =
      environment.spies.claimsRestService.spyFor('getFilterOptions')
    getFilterOptionsSpy.mockRejectedValue(mockError)

    const { result } = renderHook(
      () => useGetClaimFilterOptionsQuery(mockRequest, true),
      { wrapper }
    )

    await waitFor(() => {
      expect(result.current.isError).toBe(true)
    })

    expect(result.current.error).toEqual(mockError)
    expect(result.current.data).toBeUndefined()
  })

  it('should handle empty response', async () => {
    const mockRequest: ClaimDomain.ClaimFilterOptionsRequest = {
      field: 'patientName',
      search: 'nonexistent',
      limit: 10
    }

    const emptyResponse: ClaimDomain.ClaimFilterOptionsResponse = {
      field: 'patientName',
      options: []
    }

    const getFilterOptionsSpy =
      environment.spies.claimsRestService.spyFor('getFilterOptions')
    getFilterOptionsSpy.mockResolvedValue(emptyResponse)

    const { result } = renderHook(
      () => useGetClaimFilterOptionsQuery(mockRequest, true),
      { wrapper }
    )

    await waitFor(() => {
      expect(result.current.isSuccess).toBe(true)
    })

    expect(result.current.data).toBeInstanceOf(ClaimFilterOptionsEntity)
    expect(result.current.data?.hasOptions).toBe(false)
    expect(result.current.data?.optionsCount).toBe(0)
  })

  it('should handle loading state correctly', async () => {
    const mockRequest: ClaimDomain.ClaimFilterOptionsRequest = {
      field: 'claimStatus',
      search: 'in',
      limit: 10
    }

    const mockResponse: ClaimDomain.ClaimFilterOptionsResponse = {
      field: 'claimStatus',
      options: ['in_progress']
    }

    const getFilterOptionsSpy =
      environment.spies.claimsRestService.spyFor('getFilterOptions')
    getFilterOptionsSpy.mockImplementation(
      () => new Promise(resolve => setTimeout(() => resolve(mockResponse), 100))
    )

    const { result } = renderHook(
      () => useGetClaimFilterOptionsQuery(mockRequest, true),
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
    expect(result.current.data).toBeInstanceOf(ClaimFilterOptionsEntity)
    expect(result.current.data?.field).toBe('claimStatus')
    expect(result.current.isError).toBe(false)
  })

  it('should work with organizationIds filter', async () => {
    const mockRequest: ClaimDomain.ClaimFilterOptionsRequest = {
      field: 'payer',
      search: 'aetna',
      organizationIds: ['org1', 'org2'],
      limit: 20
    }

    const mockResponse: ClaimDomain.ClaimFilterOptionsResponse = {
      field: 'payer',
      options: ['Aetna', 'Aetna Better Health']
    }

    const getFilterOptionsSpy =
      environment.spies.claimsRestService.spyFor('getFilterOptions')
    getFilterOptionsSpy.mockResolvedValue(mockResponse)

    const { result } = renderHook(
      () => useGetClaimFilterOptionsQuery(mockRequest, true),
      { wrapper }
    )

    await waitFor(() => {
      expect(result.current.isSuccess).toBe(true)
    })

    expect(result.current.data?.options).toEqual([
      'Aetna',
      'Aetna Better Health'
    ])
    expect(getFilterOptionsSpy).toHaveBeenCalledWith(mockRequest)
  })
})
