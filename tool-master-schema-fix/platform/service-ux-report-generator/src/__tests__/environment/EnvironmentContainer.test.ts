import { EnvironmentContainer } from '@/src/environment/EnvironmentContainer'
import { TestEnvironmentContainer } from '@/src/environment/TestEnvironmentContainer'

describe('EnvironmentContainer', () => {
  it('should create container with all dependencies', () => {
    const container = new EnvironmentContainer()

    expect(container).toBeDefined()
    expect(container.appConfig).toBeDefined()
    expect(container.logger).toBeDefined()
    expect(container.pdfController).toBeDefined()
    expect(container.pdfGeneratorService).toBeDefined()
  })

  it('should return base environment', () => {
    const container = new EnvironmentContainer()
    const baseEnv = container.getBaseEnvironment()

    expect(baseEnv).toBeDefined()
    expect(baseEnv.appConfig).toBe(container.appConfig)
    expect(baseEnv.logger).toBe(container.logger)
    expect(baseEnv.pdfController).toBe(container.pdfController)
    expect(baseEnv.pdfGeneratorService).toBe(container.pdfGeneratorService)
  })

  it('should return environment', () => {
    const container = new EnvironmentContainer()
    const env = container.getEnvironment()

    expect(env).toBeDefined()
    expect(env.appConfig).toBeDefined()
    expect(env.logger).toBeDefined()
    expect(env.pdfController).toBeDefined()
    expect(env.pdfGeneratorService).toBeDefined()
  })

  it('should allow custom appConfig', () => {
    const customConfig = {
      ...new EnvironmentContainer().appConfig,
      debug: true
    }

    const container = new EnvironmentContainer({
      appConfig: customConfig
    })

    expect(container.appConfig.debug).toBe(true)
  })

  it('should initialize without errors', async () => {
    const container = new EnvironmentContainer()
    await expect(container.init()).resolves.toBe(container)
  })
})

describe('TestEnvironmentContainer', () => {
  it('should create test container with all dependencies', () => {
    const container = new TestEnvironmentContainer()

    expect(container).toBeDefined()
    expect(container.appConfig).toBeDefined()
    expect(container.logger).toBeDefined()
    expect(container.pdfController).toBeDefined()
    expect(container.pdfGeneratorService).toBeDefined()
  })

  it('should create spies for all services', () => {
    const container = new TestEnvironmentContainer()

    expect(container.spies).toBeDefined()
    expect(container.spies.logger).toBeDefined()
    expect(container.spies.pdfController).toBeDefined()
    expect(container.spies.pdfGeneratorService).toBeDefined()
  })

  it('should support spyFor pattern', () => {
    const container = new TestEnvironmentContainer()

    const loggerSpy = container.spies.logger.spyFor('info')
    expect(loggerSpy).toBeDefined()
    expect(typeof loggerSpy.mockReturnValue).toBe('function')

    const controllerSpy = container.spies.pdfController.spyFor('generatePDF')
    expect(controllerSpy).toBeDefined()
    expect(typeof controllerSpy.mockResolvedValue).toBe('function')

    const serviceSpy = container.spies.pdfGeneratorService.spyFor('generatePDF')
    expect(serviceSpy).toBeDefined()
    expect(typeof serviceSpy.mockResolvedValue).toBe('function')
  })

  it('should clear all spies', () => {
    const container = new TestEnvironmentContainer()

    const loggerSpy = container.spies.logger.spyFor('info')
    loggerSpy.mockReturnValue(undefined)
    container.logger.info({ message: 'test' })

    expect(loggerSpy).toHaveBeenCalled()

    container.mockClear()

    expect(loggerSpy).not.toHaveBeenCalled()
  })

  it('should allow custom baseEnvironment', () => {
    const customConfig = {
      ...new TestEnvironmentContainer().appConfig,
      debug: true
    }

    const container = new TestEnvironmentContainer({
      appConfig: customConfig
    })

    expect(container.appConfig.debug).toBe(true)
  })

  it('should return base environment', () => {
    const container = new TestEnvironmentContainer()
    const baseEnv = container.getBaseEnvironment()

    expect(baseEnv).toBeDefined()
    expect(baseEnv.appConfig).toBe(container.appConfig)
    expect(baseEnv.logger).toBe(container.logger)
    expect(baseEnv.pdfController).toBe(container.pdfController)
    expect(baseEnv.pdfGeneratorService).toBe(container.pdfGeneratorService)
  })

  it('should return environment', () => {
    const container = new TestEnvironmentContainer()
    const env = container.getEnvironment()

    expect(env).toBeDefined()
    expect(env.appConfig).toBeDefined()
    expect(env.logger).toBeDefined()
    expect(env.pdfController).toBeDefined()
    expect(env.pdfGeneratorService).toBeDefined()
  })

  it('should initialize without errors', async () => {
    const container = new TestEnvironmentContainer()
    await expect(container.init()).resolves.toBe(container)
  })
})
