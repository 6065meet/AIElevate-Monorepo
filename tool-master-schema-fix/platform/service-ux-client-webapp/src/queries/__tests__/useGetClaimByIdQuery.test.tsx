// @vitest-environment happy-dom
import { renderHook, waitFor } from '@testing-library/react'
import { beforeEach, describe, expect, it } from 'vitest'
import type { ClaimDomain } from '@/library-common-resources/validators/domains/Claim'
import { ClaimEntity } from '@/src/entities/ClaimEntity'
import type { TestEnvironment } from '@/src/environment/createTestEnvironment'
import { createTestContext } from '@/src/test/createTestContext'
import { wrapper } from '@/src/test/TestWrapper'
import { useGetClaimByIdQuery } from '../useGetClaimByIdQuery'

describe('useGetClaimByIdQuery', () => {
  const testContext = createTestContext()
  let environment: TestEnvironment

  beforeEach(() => {
    testContext.restoreAll()

    environment = testContext.createEnvironment()

    // Set up default fetch client mocks for common endpoints
    environment.spies.fetchClientMock.onGet('/api/organizations').reply(200, [])
    environment.spies.fetchClientMock
      .onGet('/api/user/profile')
      .reply(200, { id: 1, name: 'Test User' })
    environment.spies.fetchClientMock
      .onAny()
      .reply(404, { error: 'Not mocked' })
  })

  it('should successfully fetch claim data', async () => {
    const mockRequest: ClaimDomain.ClaimGetRequest = {
      id: 'claim-123'
    }

    const mockResponse: ClaimDomain.ClaimDetail = {
      created_at: '2025-01-01T00:00:00Z',
      updated_at: '2025-01-01T00:00:00Z',
      id: mockRequest.id,
      organization_id: 'org-123',
      encounter: { id: 'encounter-123' },
      provider: { firstname: 'Dr', lastname: 'Smith', npi: '1234567890' },
      summary: 'My fake claim summary',
      status: 'not_started',
      patient: { id: 'test-patient-1', firstname: 'Test', lastname: 'Patient' },
      payer: { id: 'payer-1', name: 'Test Insurance' },
      services: [],
      has837: false
    }

    const getClaimSpy = environment.spies.claimsV1RestService.spyFor('getClaim')
    getClaimSpy.mockResolvedValue(mockResponse)

    const { result } = renderHook(() => useGetClaimByIdQuery(mockRequest), {
      wrapper
    })

    await waitFor(() => {
      expect(result.current.isLoading).toBe(false)
    })

    expect(result.current.data).toBeInstanceOf(ClaimEntity)
    expect(result.current.data?.id).toBe(mockResponse.id)
    expect(result.current.error).toBeNull()
    expect(getClaimSpy).toHaveBeenCalledWith(mockRequest)
  })

  it('should handle error when fetching claim data fails', async () => {
    const mockRequest: ClaimDomain.ClaimGetRequest = {
      id: 'invalid-claim-id'
    }

    const mockError = new Error('Claim not found')
    const getClaimSpy = environment.spies.claimsV1RestService.spyFor('getClaim')
    getClaimSpy.mockRejectedValue(mockError)

    const { result } = renderHook(() => useGetClaimByIdQuery(mockRequest), {
      wrapper
    })

    await waitFor(() => {
      expect(result.current.isLoading).toBe(false)
    })

    expect(result.current.data).toBeUndefined()
    expect(result.current.error).toEqual(mockError)
    expect(getClaimSpy).toHaveBeenCalledWith(mockRequest)
  })

  it('should not fetch when enabled is false', () => {
    const mockRequest: ClaimDomain.ClaimGetRequest = {
      id: 'claim-789'
    }

    const getClaimSpy = environment.spies.claimsV1RestService.spyFor('getClaim')

    renderHook(() => useGetClaimByIdQuery(mockRequest, false), {
      wrapper
    })

    expect(getClaimSpy).not.toHaveBeenCalled()
  })

  it('should fetch when enabled is true (default)', () => {
    const mockRequest: ClaimDomain.ClaimGetRequest = {
      id: 'claim-101'
    }

    const mockResponse: ClaimDomain.ClaimDetail = {
      id: mockRequest.id,
      organization_id: 'org-123',
      encounter: { id: 'encounter-101' },
      provider: { firstname: 'Dr', lastname: 'Jones', npi: '9876543210' },
      summary: 'Test claim',
      status: 'not_started',
      patient: { id: 'test-patient-1', firstname: 'Test', lastname: 'Patient' },
      payer: { id: 'payer-1', name: 'Test Insurance' },
      services: [],
      has837: false,
      created_at: '2025-01-01T00:00:00Z',
      updated_at: '2025-01-01T00:00:00Z'
    }

    const getClaimSpy = environment.spies.claimsV1RestService.spyFor('getClaim')
    getClaimSpy.mockResolvedValue(mockResponse)

    renderHook(() => useGetClaimByIdQuery(mockRequest), {
      wrapper
    })

    expect(getClaimSpy).toHaveBeenCalledWith(mockRequest)
  })

  it('should return data through select function', async () => {
    const mockRequest: ClaimDomain.ClaimGetRequest = {
      id: 'claim-select-test'
    }

    const mockResponse: ClaimDomain.ClaimDetail = {
      id: mockRequest.id,
      organization_id: 'org-123',
      encounter: { id: 'encounter-select-test' },
      provider: { firstname: 'Jane', lastname: 'Doe', npi: '1122334455' },
      summary: 'Original summary',
      status: 'complete',
      patient: { id: 'patient-789', firstname: 'Jane', lastname: 'Doe' },
      payer: { id: 'payer-1', name: 'Aetna' },
      services: [],
      has837: true,
      created_at: '2025-01-01T00:00:00Z',
      updated_at: '2025-01-01T00:00:00Z'
    }

    const getClaimSpy = environment.spies.claimsV1RestService.spyFor('getClaim')
    getClaimSpy.mockResolvedValue(mockResponse)

    const { result } = renderHook(() => useGetClaimByIdQuery(mockRequest), {
      wrapper
    })

    await waitFor(() => {
      expect(result.current.isLoading).toBe(false)
    })

    expect(result.current.data).toBeInstanceOf(ClaimEntity)
    expect(result.current.data?.id).toBe(mockResponse.id)
  })

  it('should have correct query behavior properties', () => {
    const mockRequest: ClaimDomain.ClaimGetRequest = {
      id: 'claim-config-test'
    }

    const { result } = renderHook(() => useGetClaimByIdQuery(mockRequest), {
      wrapper
    })

    // Query should be in the correct initial state
    expect(typeof result.current.isLoading).toBe('boolean')
    expect(typeof result.current.isFetching).toBe('boolean')
    expect(result.current.failureCount).toBe(0)
    expect(result.current.failureReason).toBe(null)
  })

  it('should handle empty response gracefully', async () => {
    const mockRequest: ClaimDomain.ClaimGetRequest = {
      id: 'empty-claim'
    }

    const emptyResponse: ClaimDomain.ClaimDetail = {
      id: mockRequest.id,
      organization_id: 'org-123',
      encounter: { id: 'empty-encounter' },
      provider: { firstname: '', lastname: '', npi: '' },
      summary: '',
      status: 'not_started',
      patient: { id: 'patient-empty', firstname: '', lastname: '' },
      payer: { id: 'payer-empty', name: '' },
      services: [],
      has837: false,
      created_at: '2025-01-01T00:00:00Z',
      updated_at: '2025-01-01T00:00:00Z'
    }

    const getClaimSpy = environment.spies.claimsV1RestService.spyFor('getClaim')
    getClaimSpy.mockResolvedValue(emptyResponse)

    const { result } = renderHook(() => useGetClaimByIdQuery(mockRequest), {
      wrapper
    })

    await waitFor(() => {
      expect(result.current.isLoading).toBe(false)
    })

    expect(result.current.data).toBeInstanceOf(ClaimEntity)
    expect(result.current.data?.id).toBe(emptyResponse.id)
    expect(result.current.error).toBeNull()
  })

  it('should handle loading state correctly', async () => {
    const mockRequest: ClaimDomain.ClaimGetRequest = {
      id: 'loading-claim'
    }

    const mockResponse: ClaimDomain.ClaimDetail = {
      id: mockRequest.id,
      organization_id: 'org-123',
      encounter: { id: 'loading-encounter' },
      provider: { firstname: 'Loading', lastname: 'Test', npi: '0000000000' },
      summary: 'Loading test claim',
      status: 'in_progress',
      patient: {
        id: 'loading-patient-1',
        firstname: 'Loading',
        lastname: 'Patient'
      },
      payer: { id: 'loading-payer', name: 'Loading Insurance' },
      services: [],
      has837: false,
      created_at: '2025-01-01T00:00:00Z',
      updated_at: '2025-01-01T00:00:00Z'
    }

    const getClaimSpy = environment.spies.claimsV1RestService.spyFor('getClaim')
    getClaimSpy.mockImplementation(
      () =>
        new Promise<ClaimDomain.ClaimDetail>(resolve =>
          setTimeout(() => resolve(mockResponse), 100)
        )
    )

    const { result } = renderHook(() => useGetClaimByIdQuery(mockRequest), {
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
    expect(result.current.data).toBeInstanceOf(ClaimEntity)
    expect(result.current.data?.id).toBe(mockResponse.id)
    expect(result.current.isError).toBe(false)
  })
})
