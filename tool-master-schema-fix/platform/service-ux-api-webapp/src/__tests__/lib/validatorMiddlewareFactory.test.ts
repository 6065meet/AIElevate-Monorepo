describe('validatorMiddlewareFactory', () => {
  afterEach(() => {
    vi.resetModules()
    vi.clearAllMocks()
    vi.doUnmock('@/src/config')
  })

  it.each([
    ['prod', true],
    ['staging', false],
    ['dev', false],
    ['local', false],
    ['test', false]
  ])('sets production mode to %s only for prod nodeEnv', async (nodeEnv, expectedIsProduction) => {
    vi.doMock('@/src/config', () => ({
      appConfig: { nodeEnv }
    }))

    const { getValidatorMiddlewareFactoryParams } = await import(
      '../../lib/validatorMiddlewareFactory'
    )

    expect(getValidatorMiddlewareFactoryParams().context.isProduction).toBe(
      expectedIsProduction
    )
  })
})
