import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { SecuritySettingsDomain } from '@/library-common-resources/validators/domains/SecuritySettings'
import { createTestContext } from '@/src/test/createTestContext'

describe('SecuritySettingsStore', () => {
  const testContext = createTestContext()

  beforeEach(() => {
    testContext.restoreAll() // REQUIRED - clean state
  })

  it('initializes with default values', () => {
    // Create fresh stores
    const { securitySettingsStore } = testContext.createStores()

    expect(securitySettingsStore.ipsActive).toBe(false)
    expect(securitySettingsStore.domainsActive).toBe(false)
    expect(securitySettingsStore.ips).toHaveLength(0)
    expect(securitySettingsStore.domains).toHaveLength(0)
    expect(securitySettingsStore.isLoading).toBe(false)
    expect(securitySettingsStore.isInitialized).toBe(false)
    expect(securitySettingsStore.unsavedChanges).toBe(false)
  })

  it('can set IP filtering active state', () => {
    // Create fresh stores
    const { securitySettingsStore } = testContext.createStores()

    securitySettingsStore.setIpsActive(true)
    expect(securitySettingsStore.ipsActive).toBe(true)
    expect(securitySettingsStore.unsavedChanges).toBe(true)
  })

  it('can set domain filtering active state', () => {
    // Create fresh stores
    const { securitySettingsStore } = testContext.createStores()

    securitySettingsStore.setDomainsActive(true)
    expect(securitySettingsStore.domainsActive).toBe(true)
    expect(securitySettingsStore.unsavedChanges).toBe(true)
  })

  it('can add IP entries', () => {
    // Create fresh stores
    const { securitySettingsStore } = testContext.createStores()

    securitySettingsStore.addIp('192.168.1.1', 'Home network')
    expect(securitySettingsStore.ips).toHaveLength(1)
    expect(securitySettingsStore.ips[0].ip).toBe('192.168.1.1')
    expect(securitySettingsStore.ips[0].description).toBe('Home network')
    expect(securitySettingsStore.ips[0].id).toBeDefined()
    expect(securitySettingsStore.ips[0].createdAt).toBeInstanceOf(Date)
    expect(securitySettingsStore.unsavedChanges).toBe(true)
  })

  it('can add empty IP entries', () => {
    // Create fresh stores
    const { securitySettingsStore } = testContext.createStores()

    securitySettingsStore.addIp()
    expect(securitySettingsStore.ips).toHaveLength(1)
    expect(securitySettingsStore.ips[0].ip).toBe('')
    expect(securitySettingsStore.ips[0].description).toBe('')
  })

  it('can update IP entries', () => {
    // Create fresh stores
    const { securitySettingsStore } = testContext.createStores()

    securitySettingsStore.addIp('192.168.1.1', 'Original description')
    securitySettingsStore.updateIp(0, {
      ip: '10.0.0.1',
      description: 'Updated description'
    })

    expect(securitySettingsStore.ips[0].ip).toBe('10.0.0.1')
    expect(securitySettingsStore.ips[0].description).toBe('Updated description')
  })

  it('can remove IP entries', () => {
    // Create fresh stores
    const { securitySettingsStore } = testContext.createStores()

    securitySettingsStore.addIp('192.168.1.1', 'Home network')
    securitySettingsStore.addIp('10.0.0.1', 'Office network')
    expect(securitySettingsStore.ips).toHaveLength(2)

    securitySettingsStore.removeIp(0)
    expect(securitySettingsStore.ips).toHaveLength(1)
    expect(securitySettingsStore.ips[0].ip).toBe('10.0.0.1')
  })

  it('can set entire IP list', () => {
    // Create fresh stores
    const { securitySettingsStore } = testContext.createStores()

    const ips = [
      { ip: '192.168.1.1', description: 'Home', createdAt: new Date() },
      { ip: '10.0.0.1', description: 'Office', createdAt: new Date() }
    ]

    securitySettingsStore.setIps(ips)
    expect(securitySettingsStore.ips).toHaveLength(2)
    expect(securitySettingsStore.ips[0].ip).toBe('192.168.1.1')
    expect(securitySettingsStore.ips[1].ip).toBe('10.0.0.1')
  })

  it('can add domain entries', () => {
    // Create fresh stores
    const { securitySettingsStore } = testContext.createStores()

    securitySettingsStore.addDomain('example.com', 'Example domain')
    expect(securitySettingsStore.domains).toHaveLength(1)
    expect(securitySettingsStore.domains[0].domain).toBe('example.com')
    expect(securitySettingsStore.domains[0].description).toBe('Example domain')
    expect(securitySettingsStore.domains[0].id).toBeDefined()
    expect(securitySettingsStore.domains[0].createdAt).toBeInstanceOf(Date)
    expect(securitySettingsStore.unsavedChanges).toBe(true)
  })

  it('can add empty domain entries', () => {
    // Create fresh stores
    const { securitySettingsStore } = testContext.createStores()

    securitySettingsStore.addDomain()
    expect(securitySettingsStore.domains).toHaveLength(1)
    expect(securitySettingsStore.domains[0].domain).toBe('')
    expect(securitySettingsStore.domains[0].description).toBe('')
  })

  it('can update domain entries', () => {
    // Create fresh stores
    const { securitySettingsStore } = testContext.createStores()

    securitySettingsStore.addDomain('example.com', 'Original description')
    securitySettingsStore.updateDomain(0, {
      domain: 'newdomain.com',
      description: 'Updated description'
    })

    expect(securitySettingsStore.domains[0].domain).toBe('newdomain.com')
    expect(securitySettingsStore.domains[0].description).toBe(
      'Updated description'
    )
  })

  it('can remove domain entries', () => {
    // Create fresh stores
    const { securitySettingsStore } = testContext.createStores()

    securitySettingsStore.addDomain('example.com', 'Example domain')
    securitySettingsStore.addDomain('test.com', 'Test domain')
    expect(securitySettingsStore.domains).toHaveLength(2)

    securitySettingsStore.removeDomain(0)
    expect(securitySettingsStore.domains).toHaveLength(1)
    expect(securitySettingsStore.domains[0].domain).toBe('test.com')
  })

  it('can set entire domain list', () => {
    // Create fresh stores
    const { securitySettingsStore } = testContext.createStores()

    const domains = [
      { domain: 'example.com', description: 'Example', createdAt: new Date() },
      { domain: 'test.com', description: 'Test', createdAt: new Date() }
    ]

    securitySettingsStore.setDomains(domains)
    expect(securitySettingsStore.domains).toHaveLength(2)
    expect(securitySettingsStore.domains[0].domain).toBe('example.com')
    expect(securitySettingsStore.domains[1].domain).toBe('test.com')
  })

  it('can populate from API response', () => {
    // Create fresh stores
    const { securitySettingsStore } = testContext.createStores()

    const mockResponse: SecuritySettingsDomain.SecuritySettingsGetResponse = {
      properties: {
        ipSettings: {
          active: true,
          ips: [
            {
              ip: '192.168.1.1',
              description: 'Home',
              createdAt: '2024-01-01T00:00:00Z'
            },
            {
              ip: '10.0.0.1',
              description: 'Office',
              createdAt: '2024-01-02T00:00:00Z'
            }
          ]
        },
        domainSettings: {
          active: true,
          domains: [
            {
              domain: 'example.com',
              description: 'Example',
              createdAt: '2024-01-01T00:00:00Z'
            },
            {
              domain: 'test.com',
              description: 'Test',
              createdAt: '2024-01-02T00:00:00Z'
            }
          ]
        }
      }
    }

    securitySettingsStore.populateFromResponse(mockResponse)

    expect(securitySettingsStore.ipsActive).toBe(true)
    expect(securitySettingsStore.domainsActive).toBe(true)
    expect(securitySettingsStore.ips).toHaveLength(2)
    expect(securitySettingsStore.domains).toHaveLength(2)
    expect(securitySettingsStore.ips[0].ip).toBe('192.168.1.1')
    expect(securitySettingsStore.domains[0].domain).toBe('example.com')
  })

  it('can convert to config object', () => {
    // Create fresh stores
    const { securitySettingsStore } = testContext.createStores()

    securitySettingsStore.setIpsActive(true)
    securitySettingsStore.setDomainsActive(false)
    securitySettingsStore.addIp('192.168.1.1', 'Home network')
    securitySettingsStore.addDomain('example.com', 'Example domain')

    const config = securitySettingsStore.toConfigObject()

    expect(config.ipSettings.active).toBe(true)
    expect(config.domainSettings.active).toBe(false)
    expect(config.ipSettings.ips).toHaveLength(1)
    expect(config.domainSettings.domains).toHaveLength(1)
    expect(config.ipSettings.ips[0].ip).toBe('192.168.1.1')
    expect(config.domainSettings.domains[0].domain).toBe('example.com')
  })

  it('validates correctly when IP filtering is active', () => {
    // Create fresh stores
    const { securitySettingsStore } = testContext.createStores()

    securitySettingsStore.setIpsActive(true)
    securitySettingsStore.addIp('', 'Empty IP') // Invalid - empty IP
    securitySettingsStore.addIp('192.168.1.1', 'Valid IP') // Valid
    expect(securitySettingsStore.validate()).toBe(false)

    // Fix the invalid entry
    securitySettingsStore.updateIp(0, { ip: '10.0.0.1' })
    expect(securitySettingsStore.validate()).toBe(true)
  })

  it('validates correctly when domain filtering is active', () => {
    // Create fresh stores
    const { securitySettingsStore } = testContext.createStores()

    securitySettingsStore.setDomainsActive(true)
    securitySettingsStore.addDomain('', 'Empty domain') // Invalid - empty domain
    securitySettingsStore.addDomain('example.com', 'Valid domain') // Valid

    expect(securitySettingsStore.validate()).toBe(false)

    // Fix the invalid entry
    securitySettingsStore.updateDomain(0, { domain: 'test.com' })
    expect(securitySettingsStore.validate()).toBe(true)
  })

  it('tracks unsaved changes correctly', () => {
    // Create fresh stores
    const { securitySettingsStore } = testContext.createStores()

    // Initialize the store first
    securitySettingsStore.markAsInitialized()
    expect(securitySettingsStore.unsavedChanges).toBe(false)

    // Make changes
    securitySettingsStore.setIpsActive(true)
    expect(securitySettingsStore.unsavedChanges).toBe(true)

    // Refresh state hash to simulate save
    securitySettingsStore.refreshStateHash()
    expect(securitySettingsStore.unsavedChanges).toBe(false)
  })

  it('sets loading state correctly', () => {
    // Create fresh stores
    const { securitySettingsStore } = testContext.createStores()

    expect(securitySettingsStore.isLoading).toBe(false)

    securitySettingsStore.setIsLoading(true)
    expect(securitySettingsStore.isLoading).toBe(true)

    securitySettingsStore.setIsLoading(false)
    expect(securitySettingsStore.isLoading).toBe(false)
  })

  it('marks as initialized correctly', () => {
    // Create fresh stores
    const { securitySettingsStore } = testContext.createStores()

    expect(securitySettingsStore.isInitialized).toBe(false)

    securitySettingsStore.markAsInitialized()
    expect(securitySettingsStore.isInitialized).toBe(true)
  })

  it('includes all entries in config object', () => {
    // Create fresh stores
    const { securitySettingsStore } = testContext.createStores()

    // Add some entries with empty values
    securitySettingsStore.addIp('', '') // Empty - included in config
    securitySettingsStore.addIp('192.168.1.1', '') // Has IP - included
    securitySettingsStore.addIp('', 'Has description') // Has description - included

    securitySettingsStore.addDomain('', '') // Empty - included in config
    securitySettingsStore.addDomain('example.com', '') // Has domain - included
    securitySettingsStore.addDomain('', 'Has description') // Has description - included

    const config = securitySettingsStore.toConfigObject()

    // toConfigObject includes all entries, doesn't filter empty ones
    expect(config.ipSettings.ips).toHaveLength(3)
    expect(config.domainSettings.domains).toHaveLength(3)
  })

  it('discardChanges reloads settings and resets validation flags', async () => {
    const { securitySettingsStore } = testContext.createStores()
    const loadSpy = vi
      .spyOn(securitySettingsStore, 'loadSecuritySettings')
      .mockResolvedValue()
    await securitySettingsStore.discardChanges()
    expect(loadSpy).toHaveBeenCalled()
    expect(securitySettingsStore.isIpAllowListInvalid).toBe(false)
    expect(securitySettingsStore.isDomainListInvalid).toBe(false)
  })

  it('removeIp and removeDomain handle out-of-bounds gracefully', () => {
    const { securitySettingsStore } = testContext.createStores()
    expect(() => securitySettingsStore.removeIp(0)).not.toThrow()
    expect(() => securitySettingsStore.removeDomain(0)).not.toThrow()
  })

  it('field-specific updates clear only specific field errors', () => {
    // Create fresh stores
    const { securitySettingsStore } = testContext.createStores()

    securitySettingsStore.setIpsActive(true)
    // Add an entry with invalid data to trigger validation errors
    securitySettingsStore.addIp('invalid-ip', '') // Invalid IP format and empty description
    securitySettingsStore.validate()

    // Verify both ip and description have errors
    expect(securitySettingsStore.fieldErrors.ipEntries[0]?.ip).toBeTruthy()
    expect(
      securitySettingsStore.fieldErrors.ipEntries[0]?.description
    ).toBeTruthy()

    // Update only the IP field using the new field-specific method
    securitySettingsStore.updateIpField(0, 'ip', '192.168.1.1')

    // Verify only the IP error is cleared, description error remains
    expect(securitySettingsStore.fieldErrors.ipEntries[0]?.ip).toBeUndefined()
    expect(
      securitySettingsStore.fieldErrors.ipEntries[0]?.description
    ).toBeTruthy()

    // Update the description field
    securitySettingsStore.updateIpField(0, 'description', 'Test description')

    // Verify both errors are now cleared
    expect(securitySettingsStore.fieldErrors.ipEntries[0]).toBeUndefined()
  })

  it('field-specific updates work for domains too', () => {
    // Create fresh stores
    const { securitySettingsStore } = testContext.createStores()

    // Add an entry with invalid data to trigger validation errors
    securitySettingsStore.setDomainsActive(true)
    securitySettingsStore.addDomain('invalid-domain', '') // Invalid domain format and empty description
    securitySettingsStore.validate()

    // Verify both domain and description have errors
    expect(
      securitySettingsStore.fieldErrors.domainEntries[0]?.domain
    ).toBeTruthy()
    expect(
      securitySettingsStore.fieldErrors.domainEntries[0]?.description
    ).toBeTruthy()

    // Update only the domain field using the new field-specific method
    securitySettingsStore.updateDomainField(0, 'domain', 'example.com')

    // Verify only the domain error is cleared, description error remains
    expect(
      securitySettingsStore.fieldErrors.domainEntries[0]?.domain
    ).toBeUndefined()
    expect(
      securitySettingsStore.fieldErrors.domainEntries[0]?.description
    ).toBeTruthy()

    // Update the description field
    securitySettingsStore.updateDomainField(
      0,
      'description',
      'Test description'
    )

    // Verify both errors are now cleared
    expect(securitySettingsStore.fieldErrors.domainEntries[0]).toBeUndefined()
  })
})

describe('SecuritySettingsStore init / loader / isBusy', () => {
  const testContext = createTestContext()

  beforeEach(() => {
    testContext.restoreAll()
  })

  const serverResponse: SecuritySettingsDomain.SecuritySettingsGetResponse = {
    properties: {
      ipSettings: {
        active: true,
        ips: [
          {
            ip: '192.168.1.1',
            description: 'Home',
            createdAt: '2025-05-05T22:42:57.000Z'
          }
        ]
      },
      domainSettings: {
        active: true,
        domains: [
          {
            domain: 'example.com',
            description: 'Company domain',
            createdAt: '2025-05-05T22:42:57.000Z'
          }
        ]
      }
    }
  }

  it('flips isInitialized only after a successful load and reflects isBusy during load', async () => {
    const environment = testContext.createEnvironment()
    const { securitySettingsStore } = testContext.createStores()

    let resolveGet: (
      value: SecuritySettingsDomain.SecuritySettingsGetResponse
    ) => void = () => {
      throw new Error('resolveGet not assigned yet')
    }
    const pending =
      new Promise<SecuritySettingsDomain.SecuritySettingsGetResponse>(
        resolve => {
          resolveGet = resolve
        }
      )

    environment.spies.securitySettingsRestService
      .spyFor('getSecuritySettings')
      .mockReturnValue(pending)

    expect(securitySettingsStore.isInitialized).toBe(false)
    expect(securitySettingsStore.isBusy).toBe(false)

    const initPromise = securitySettingsStore.init()

    expect(securitySettingsStore.loader.isLoading).toBe(true)
    expect(securitySettingsStore.isBusy).toBe(true)
    expect(securitySettingsStore.isInitialized).toBe(false)
    // While loading, editability helpers gate on isBusy.
    expect(securitySettingsStore.isDomainCreationAllowed).toBe(false)

    resolveGet(serverResponse)
    await initPromise

    expect(securitySettingsStore.isInitialized).toBe(true)
    expect(securitySettingsStore.loader.isLoading).toBe(false)
    expect(securitySettingsStore.isBusy).toBe(false)
    expect(securitySettingsStore.ips).toHaveLength(1)
    expect(securitySettingsStore.domains).toHaveLength(1)
  })

  it('de-dupes concurrent init() calls by reusing the in-flight promise', async () => {
    const environment = testContext.createEnvironment()
    const { securitySettingsStore } = testContext.createStores()

    const getSpy = environment.spies.securitySettingsRestService
      .spyFor('getSecuritySettings')
      .mockResolvedValue(serverResponse)

    await Promise.all([
      securitySettingsStore.init(),
      securitySettingsStore.init(),
      securitySettingsStore.init()
    ])

    expect(getSpy).toHaveBeenCalledTimes(1)
    expect(securitySettingsStore.isInitialized).toBe(true)

    await securitySettingsStore.init()
    expect(getSpy).toHaveBeenCalledTimes(1)
  })

  it('captures errors on loader without rethrowing and without leaving isLoading true', async () => {
    const environment = testContext.createEnvironment()
    const { securitySettingsStore } = testContext.createStores()

    const boom = new Error('boom')
    environment.spies.securitySettingsRestService
      .spyFor('getSecuritySettings')
      .mockRejectedValueOnce(boom)

    await expect(securitySettingsStore.init()).resolves.toBeUndefined()

    expect(securitySettingsStore.loader.isError).toBe(true)
    expect(securitySettingsStore.loader.error?.message).toBe('boom')
    expect(securitySettingsStore.loader.isLoading).toBe(false)
    expect(securitySettingsStore.isBusy).toBe(false)
    expect(securitySettingsStore.isInitialized).toBe(false)
  })

  it('isBusy gates editability helpers during save', async () => {
    const environment = testContext.createEnvironment()
    const { securitySettingsStore } = testContext.createStores()

    // Seed valid state so handleSave passes validation and reaches the save call.
    securitySettingsStore.setIpsActive(true)
    securitySettingsStore.addIp('192.168.1.1', 'Home')
    securitySettingsStore.setDomainsActive(true)
    securitySettingsStore.addDomain('example.com', 'Company domain')

    let resolvePost: (
      value: SecuritySettingsDomain.SecuritySettingsCreateResponse
    ) => void = () => {
      throw new Error('resolvePost not assigned yet')
    }
    const pending =
      new Promise<SecuritySettingsDomain.SecuritySettingsCreateResponse>(
        resolve => {
          resolvePost = resolve
        }
      )

    environment.spies.securitySettingsRestService
      .spyFor('postSecuritySettings')
      .mockReturnValue(pending)

    const toast = vi.fn()
    const focusFirstInvalidField = vi.fn()
    const savePromise = securitySettingsStore.handleSave({
      toast,
      focusFirstInvalidField
    })

    expect(securitySettingsStore.saveLoader.isLoading).toBe(true)
    expect(securitySettingsStore.isBusy).toBe(true)
    // While saving, editability helpers should return false.
    expect(
      securitySettingsStore.isIpRemovable(0, securitySettingsStore.ips[0])
    ).toBe(false)
    expect(securitySettingsStore.isDomainCreationAllowed).toBe(false)
    expect(securitySettingsStore.isIpCreationAllowed).toBe(false)

    resolvePost({ success: true })
    await savePromise

    expect(securitySettingsStore.saveLoader.isLoading).toBe(false)
    expect(securitySettingsStore.isBusy).toBe(false)
    expect(toast).toHaveBeenCalledWith(
      expect.objectContaining({ variant: 'success' })
    )
  })
})
