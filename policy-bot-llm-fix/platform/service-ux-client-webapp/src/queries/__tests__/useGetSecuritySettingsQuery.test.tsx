import { renderHook, waitFor } from '@testing-library/react'
import { beforeEach, describe, expect, test } from 'vitest'
import type { SecuritySettingsDomain } from '@/library-common-resources/validators/domains/SecuritySettings'
import type { TestEnvironment } from '@/src/environment/createTestEnvironment'
import { createTestContext } from '@/src/test/createTestContext'
import { wrapper } from '@/src/test/TestWrapper'
import { useGetSecuritySettingsQuery } from '../useGetSecuritySettingsQuery'

describe('useGetSecuritySettingsQuery', () => {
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

  test('should return security settings data', async () => {
    const mockRequest: SecuritySettingsDomain.SecuritySettingsGetRequest = {}

    const mockData: SecuritySettingsDomain.SecuritySettingsGetResponse = {
      properties: {
        domainSettings: {
          active: false,
          domains: []
        },
        ipSettings: {
          active: false,
          ips: []
        }
      }
    }

    const getSecuritySettingsSpy =
      environment.spies.securitySettingsRestService.spyFor(
        'getSecuritySettings'
      )
    getSecuritySettingsSpy.mockResolvedValue(mockData)

    const { result } = renderHook(
      () => useGetSecuritySettingsQuery(mockRequest),
      { wrapper }
    )

    await waitFor(() => expect(result.current.isSuccess).toBe(true))

    expect(result.current.data).toEqual(mockData)
    expect(getSecuritySettingsSpy).toHaveBeenCalledWith(mockRequest)
  })

  test('should handle errors gracefully', async () => {
    const mockRequest: SecuritySettingsDomain.SecuritySettingsGetRequest = {}

    const mockError = new Error('Failed to fetch security settings')
    const getSecuritySettingsSpy =
      environment.spies.securitySettingsRestService.spyFor(
        'getSecuritySettings'
      )
    getSecuritySettingsSpy.mockRejectedValue(mockError)

    const { result } = renderHook(
      () => useGetSecuritySettingsQuery(mockRequest),
      { wrapper }
    )

    await waitFor(() => expect(result.current.isError).toBe(true))

    expect(result.current.error).toBeDefined()
    expect(getSecuritySettingsSpy).toHaveBeenCalledWith(mockRequest)
  })

  test('should handle security settings with active domain restrictions', async () => {
    const mockRequest: SecuritySettingsDomain.SecuritySettingsGetRequest = {}

    const mockData: SecuritySettingsDomain.SecuritySettingsGetResponse = {
      properties: {
        domainSettings: {
          active: true,
          domains: [
            {
              domain: 'example.com',
              description: 'Example domain',
              createdAt: '2024-01-01T00:00:00Z'
            },
            {
              domain: 'test.org',
              description: 'Test domain',
              createdAt: '2024-01-02T00:00:00Z'
            }
          ]
        },
        ipSettings: {
          active: false,
          ips: []
        }
      }
    }

    const getSecuritySettingsSpy =
      environment.spies.securitySettingsRestService.spyFor(
        'getSecuritySettings'
      )
    getSecuritySettingsSpy.mockResolvedValue(mockData)

    const { result } = renderHook(
      () => useGetSecuritySettingsQuery(mockRequest),
      { wrapper }
    )

    await waitFor(() => expect(result.current.isSuccess).toBe(true))

    expect(result.current.data).toEqual(mockData)
    expect(result.current.data?.properties.domainSettings.active).toBe(true)
    expect(result.current.data?.properties.domainSettings.domains).toEqual([
      {
        domain: 'example.com',
        description: 'Example domain',
        createdAt: '2024-01-01T00:00:00Z'
      },
      {
        domain: 'test.org',
        description: 'Test domain',
        createdAt: '2024-01-02T00:00:00Z'
      }
    ])
  })

  test('should handle loading state correctly', async () => {
    const mockRequest: SecuritySettingsDomain.SecuritySettingsGetRequest = {}

    const mockData: SecuritySettingsDomain.SecuritySettingsGetResponse = {
      properties: {
        domainSettings: {
          active: true,
          domains: [
            {
              domain: 'loading.com',
              description: 'Loading domain',
              createdAt: '2024-01-03T00:00:00Z'
            }
          ]
        },
        ipSettings: {
          active: true,
          ips: [
            {
              ip: '192.168.1.1',
              description: 'Local IP',
              createdAt: '2024-01-04T00:00:00Z'
            }
          ]
        }
      }
    }

    const getSecuritySettingsSpy =
      environment.spies.securitySettingsRestService.spyFor(
        'getSecuritySettings'
      )
    getSecuritySettingsSpy.mockImplementation(
      () =>
        new Promise<SecuritySettingsDomain.SecuritySettingsGetResponse>(
          resolve => setTimeout(() => resolve(mockData), 100)
        )
    )

    const { result } = renderHook(
      () => useGetSecuritySettingsQuery(mockRequest),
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
    expect(result.current.data).toEqual(mockData)
    expect(result.current.isError).toBe(false)
  })
})
