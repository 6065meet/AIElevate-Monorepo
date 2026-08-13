import { TestUtils } from '@/src/lib/tests/TestUtils'

describe('AccessControlService', () => {
  const testEnvironment = TestUtils.createTestEnvironment()
  const accessControlService = testEnvironment.accessControlService

  beforeEach(() => {
    testEnvironment.mockClear()
  })

  it('allows canonical loopback matches when allow list uses IPv6 loopback', async () => {
    testEnvironment.spies.dataService.spyFor('getDocument').mockResolvedValue({
      properties: {
        domainSettings: {
          active: false,
          domains: []
        },
        ipSettings: {
          active: true,
          ips: [{ ip: '::1' }]
        }
      }
    })

    await accessControlService.refreshConfig('access-control-ipv6-loopback')

    expect(accessControlService.isIpAllowed([], '127.0.0.1')).toBe(true)
  })

  it('allows canonical loopback matches when allow list uses IPv6 loopback CIDR', async () => {
    testEnvironment.spies.dataService.spyFor('getDocument').mockResolvedValue({
      properties: {
        domainSettings: {
          active: false,
          domains: []
        },
        ipSettings: {
          active: true,
          ips: [{ ip: '::1/128' }, { ip: '::ffff:127.0.0.1/128' }]
        }
      }
    })

    await accessControlService.refreshConfig(
      'access-control-ipv6-loopback-cidr'
    )

    expect(accessControlService.isIpAllowed([], '127.0.0.1')).toBe(true)
    expect(accessControlService.isIpAllowed([], '::1')).toBe(true)
  })

  it('applies IP validation for all roles when bypassAdminCheck is true', async () => {
    testEnvironment.spies.dataService.spyFor('getDocument').mockResolvedValue({
      properties: {
        domainSettings: {
          active: false,
          domains: []
        },
        ipSettings: {
          active: true,
          ips: [{ ip: '10.0.0.1' }]
        }
      }
    })

    await accessControlService.refreshConfig('access-control-admin-ip-bypass')

    expect(accessControlService.isIpAllowed(['role_admin'], '8.8.8.8')).toBe(
      true
    )

    // With bypassAdminCheck enabled, admin and non-admin follow the same validation path.
    expect(
      accessControlService.isIpAllowed(['role_admin'], '8.8.8.8', {
        bypassAdminCheck: true
      })
    ).toBe(false)
    expect(
      accessControlService.isIpAllowed([], '8.8.8.8', {
        bypassAdminCheck: true
      })
    ).toBe(false)

    expect(
      accessControlService.isIpAllowed(['role_admin'], '10.0.0.1', {
        bypassAdminCheck: true
      })
    ).toBe(true)
    expect(
      accessControlService.isIpAllowed([], '10.0.0.1', {
        bypassAdminCheck: true
      })
    ).toBe(true)
  })

  it('applies email-domain validation for all roles when bypassAdminCheck is true', async () => {
    testEnvironment.spies.dataService.spyFor('getDocument').mockResolvedValue({
      properties: {
        domainSettings: {
          active: true,
          domains: [{ domain: 'allowed.test' }]
        },
        ipSettings: {
          active: false,
          ips: []
        }
      }
    })

    await accessControlService.refreshConfig(
      'access-control-admin-domain-bypass'
    )

    expect(
      accessControlService.isEmailDomainAllowed(['role_admin'], 'user@bad.test')
    ).toBe(true)

    // With bypassAdminCheck enabled, admin and non-admin follow the same validation path.
    expect(
      accessControlService.isEmailDomainAllowed(
        ['role_admin'],
        'user@bad.test',
        {
          bypassAdminCheck: true
        }
      )
    ).toBe(false)
    expect(
      accessControlService.isEmailDomainAllowed([], 'user@bad.test', {
        bypassAdminCheck: true
      })
    ).toBe(false)

    expect(
      accessControlService.isEmailDomainAllowed(
        ['role_admin'],
        'user@allowed.test',
        {
          bypassAdminCheck: true
        }
      )
    ).toBe(true)
    expect(
      accessControlService.isEmailDomainAllowed([], 'user@allowed.test', {
        bypassAdminCheck: true
      })
    ).toBe(true)
  })

  it('does not throw when roles are missing in IP checks', async () => {
    testEnvironment.spies.dataService.spyFor('getDocument').mockResolvedValue({
      properties: {
        domainSettings: {
          active: false,
          domains: []
        },
        ipSettings: {
          active: true,
          ips: [{ ip: '127.0.0.1' }]
        }
      }
    })

    await accessControlService.refreshConfig('access-control-missing-roles-ip')

    expect(() =>
      accessControlService.isIpAllowed(
        undefined as unknown as string[],
        '127.0.0.1'
      )
    ).not.toThrow()
  })

  it('does not throw when roles are missing in email-domain checks', async () => {
    testEnvironment.spies.dataService.spyFor('getDocument').mockResolvedValue({
      properties: {
        domainSettings: {
          active: true,
          domains: [{ domain: 'allowed.test' }]
        },
        ipSettings: {
          active: false,
          ips: []
        }
      }
    })

    await accessControlService.refreshConfig(
      'access-control-missing-roles-domain'
    )

    expect(() =>
      accessControlService.isEmailDomainAllowed(
        undefined as unknown as string[],
        'user@allowed.test'
      )
    ).not.toThrow()
  })
})
