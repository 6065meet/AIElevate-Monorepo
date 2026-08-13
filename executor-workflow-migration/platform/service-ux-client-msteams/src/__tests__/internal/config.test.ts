describe('Configuration Tests', () => {
  const OLD_ENV = process.env

  beforeEach(() => {
    jest.resetModules()
    process.env = {}
  })

  afterEach(() => {
    process.env = { ...OLD_ENV }
  })

  test('should return configuration object', async () => {
    process.env.BOT_ID = 'test-bot-id'
    process.env.BOT_TYPE = 'test-bot-type'
    process.env.BOT_TENANT_ID = 'test-tenant-id'
    process.env.BOT_PASSWORD = 'test-password'

    const importedConfig = await import('../../internal/config')

    expect(importedConfig.default).toEqual({
      MicrosoftAppId: 'test-bot-id',
      MicrosoftAppType: 'test-bot-type',
      MicrosoftAppTenantId: 'test-tenant-id',
      MicrosoftAppPassword: 'test-password'
    })
  })

  test('should handle missing environment variables', async () => {
    const importedConfig = await import('../../internal/config')

    expect(importedConfig.default.MicrosoftAppId).toBeUndefined()
    expect(importedConfig.default.MicrosoftAppType).toBeUndefined()
    expect(importedConfig.default.MicrosoftAppTenantId).toBeUndefined()
    expect(importedConfig.default.MicrosoftAppPassword).toBeUndefined()
  })

  test('should handle partial environment variables', async () => {
    process.env.BOT_ID = 'partial-id'
    process.env.BOT_TENANT_ID = 'partial-tenant'

    const importedConfig = await import('../../internal/config')

    expect(importedConfig.default.MicrosoftAppId).toBe('partial-id')
    expect(importedConfig.default.MicrosoftAppType).toBeUndefined()
    expect(importedConfig.default.MicrosoftAppTenantId).toBe('partial-tenant')
    expect(importedConfig.default.MicrosoftAppPassword).toBeUndefined()
  })
})
