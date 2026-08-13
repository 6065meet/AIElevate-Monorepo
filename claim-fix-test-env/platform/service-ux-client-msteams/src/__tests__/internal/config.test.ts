describe('Configuration Tests', () => {
  const OLD_ENV = process.env

  beforeEach(() => {
    jest.resetModules()
    process.env = {}
  })

  afterEach(() => {
    process.env = { ...OLD_ENV }
  })

  test('should return configuration object with new AuthConfiguration format', async () => {
    process.env.BOT_ID = 'test-bot-id'
    process.env.BOT_TYPE = 'test-bot-type'
    process.env.BOT_TENANT_ID = 'test-tenant-id'
    process.env.BOT_PASSWORD = 'test-password'

    const importedConfig = await import('../../internal/config')

    expect(importedConfig.default).toEqual({
      clientId: 'test-bot-id',
      clientSecret: 'test-password',
      tenantId: 'test-tenant-id',
      issuers: ['https://login.microsoftonline.com/test-tenant-id/v2.0']
    })
  })

  test('should handle missing environment variables', async () => {
    const importedConfig = await import('../../internal/config')

    expect(importedConfig.default.clientId).toBe('')
    expect(importedConfig.default.clientSecret).toBeUndefined()
    expect(importedConfig.default.tenantId).toBeUndefined()
    expect(importedConfig.default.issuers).toEqual([
      'https://login.microsoftonline.com/common/v2.0'
    ])
  })

  test('should handle partial environment variables', async () => {
    process.env.BOT_ID = 'partial-id'
    process.env.BOT_TENANT_ID = 'partial-tenant'

    const importedConfig = await import('../../internal/config')

    expect(importedConfig.default.clientId).toBe('partial-id')
    expect(importedConfig.default.clientSecret).toBeUndefined()
    expect(importedConfig.default.tenantId).toBe('partial-tenant')
    expect(importedConfig.default.issuers).toEqual([
      'https://login.microsoftonline.com/partial-tenant/v2.0'
    ])
  })
})
