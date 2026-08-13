import { EnvironmentEnum } from '../../../environment/config'

// Mock console methods to test warning scenarios
const mockConsoleError = jest
  .spyOn(console, 'error')
  .mockImplementation(() => {})
const mockConsoleWarn = jest.spyOn(console, 'warn').mockImplementation(() => {})

describe('Configuration Tests', () => {
  let originalEnv: NodeJS.ProcessEnv

  beforeEach(() => {
    // Store original environment
    originalEnv = { ...process.env }

    // Clear mock calls
    mockConsoleError.mockClear()
    mockConsoleWarn.mockClear()

    // Clear the module cache to force re-evaluation
    jest.resetModules()
  })

  afterEach(() => {
    // Restore original environment
    process.env = originalEnv
  })

  afterAll(() => {
    mockConsoleError.mockRestore()
    mockConsoleWarn.mockRestore()
  })

  describe('createConfiguration', () => {
    it('should create configuration with default values when no environment variables are set', () => {
      // Clear environment variables
      delete process.env.PORT
      delete process.env.HEADLESS
      delete process.env.PDF_FORMAT
      delete process.env.PDF_PRINT_BACKGROUND
      delete process.env.PDF_MARGIN_TOP
      delete process.env.PDF_MARGIN_RIGHT
      delete process.env.PDF_MARGIN_BOTTOM
      delete process.env.PDF_MARGIN_LEFT
      delete process.env.NAVIGATION_WAIT_UNTIL
      delete process.env.ALLOWED_DOMAINS
      delete process.env.ALLOWED_PORTS
      delete process.env.DEBUG
      delete process.env.NODE_ENV

      const {
        createConfiguration,
        DEFAULT_CONFIG
      } = require('../../../environment/config')
      const config = createConfiguration()

      expect(config.PORT).toBe(DEFAULT_CONFIG.PORT)
      expect(config.HEADLESS).toBe(DEFAULT_CONFIG.HEADLESS)
      expect(config.PDF_FORMAT).toBe(DEFAULT_CONFIG.PDF_FORMAT)
      expect(config.PDF_PRINT_BACKGROUND).toBe(
        DEFAULT_CONFIG.PDF_PRINT_BACKGROUND
      )
      expect(config.PDF_MARGIN).toEqual(DEFAULT_CONFIG.PDF_MARGIN)
      expect(config.NAVIGATION_WAIT_UNTIL).toBe(
        DEFAULT_CONFIG.NAVIGATION_WAIT_UNTIL
      )
      expect(config.ALLOWED_DOMAINS).toEqual(DEFAULT_CONFIG.ALLOWED_DOMAINS)
      expect(config.ALLOWED_PORTS).toEqual(DEFAULT_CONFIG.ALLOWED_PORTS)
      expect(config.ENVIRONMENT).toBe(DEFAULT_CONFIG.ENVIRONMENT)
      expect(config.DEBUG).toBe(false)
    })

    it('should use environment variables when they are set', () => {
      process.env.PORT = '3000'
      process.env.HEADLESS = 'false'
      process.env.PDF_FORMAT = 'a4'
      process.env.PDF_PRINT_BACKGROUND = 'false'
      process.env.PDF_MARGIN_TOP = '10px'
      process.env.PDF_MARGIN_RIGHT = '15px'
      process.env.PDF_MARGIN_BOTTOM = '20px'
      process.env.PDF_MARGIN_LEFT = '25px'
      process.env.NAVIGATION_WAIT_UNTIL = 'networkidle0'
      process.env.ALLOWED_DOMAINS = 'example.com,test.com'
      process.env.ALLOWED_PORTS = '8080,9000'
      process.env.DEBUG = 'true'
      process.env.NODE_ENV = 'dev'

      const {
        createConfiguration,
        EnvironmentEnum
      } = require('../../../environment/config')
      const config = createConfiguration()

      expect(config.PORT).toBe(3000)
      expect(config.HEADLESS).toBe(false)
      expect(config.PDF_FORMAT).toBe('a4')
      expect(config.PDF_PRINT_BACKGROUND).toBe(false)
      expect(config.PDF_MARGIN.top).toBe('10px')
      expect(config.PDF_MARGIN.right).toBe('15px')
      expect(config.PDF_MARGIN.bottom).toBe('20px')
      expect(config.PDF_MARGIN.left).toBe('25px')
      expect(config.NAVIGATION_WAIT_UNTIL).toBe('networkidle0')
      expect(config.ALLOWED_DOMAINS).toEqual(['example.com', 'test.com'])
      expect(config.ALLOWED_PORTS).toEqual(['8080', '9000'])
      expect(config.DEBUG).toBe(true)
      expect(config.ENVIRONMENT).toBe(EnvironmentEnum.DEVELOPMENT)
    })

    it('should handle numeric PDF margins', () => {
      process.env.PDF_MARGIN_TOP = '10'
      process.env.PDF_MARGIN_RIGHT = '20'
      process.env.PDF_MARGIN_BOTTOM = '30'
      process.env.PDF_MARGIN_LEFT = '40'

      const { createConfiguration } = require('../../../environment/config')
      const config = createConfiguration()

      expect(config.PDF_MARGIN.top).toBe(10)
      expect(config.PDF_MARGIN.right).toBe(20)
      expect(config.PDF_MARGIN.bottom).toBe(30)
      expect(config.PDF_MARGIN.left).toBe(40)
    })

    it('should handle empty string margin values', () => {
      process.env.PDF_MARGIN_TOP = ''
      process.env.PDF_MARGIN_RIGHT = ''

      const {
        createConfiguration,
        DEFAULT_CONFIG
      } = require('../../../environment/config')
      const config = createConfiguration()

      expect(config.PDF_MARGIN.top).toBe(DEFAULT_CONFIG.PDF_MARGIN.top)
      expect(config.PDF_MARGIN.right).toBe(DEFAULT_CONFIG.PDF_MARGIN.right)
    })

    it('should handle comma-separated NAVIGATION_WAIT_UNTIL values', () => {
      process.env.NAVIGATION_WAIT_UNTIL = 'domcontentloaded,networkidle0'

      const { createConfiguration } = require('../../../environment/config')
      const config = createConfiguration()

      expect(config.NAVIGATION_WAIT_UNTIL).toEqual([
        'domcontentloaded',
        'networkidle0'
      ])
    })

    it('should handle undefined NAVIGATION_WAIT_UNTIL', () => {
      delete process.env.NAVIGATION_WAIT_UNTIL

      const {
        createConfiguration,
        DEFAULT_CONFIG
      } = require('../../../environment/config')
      const config = createConfiguration()

      expect(config.NAVIGATION_WAIT_UNTIL).toBe(
        DEFAULT_CONFIG.NAVIGATION_WAIT_UNTIL
      )
    })

    it('should handle empty NAVIGATION_WAIT_UNTIL', () => {
      process.env.NAVIGATION_WAIT_UNTIL = ''

      const {
        createConfiguration,
        DEFAULT_CONFIG
      } = require('../../../environment/config')
      const config = createConfiguration()

      expect(config.NAVIGATION_WAIT_UNTIL).toBe(
        DEFAULT_CONFIG.NAVIGATION_WAIT_UNTIL
      )
    })

    it('should handle single NAVIGATION_WAIT_UNTIL value', () => {
      process.env.NAVIGATION_WAIT_UNTIL = 'networkidle2'

      const { createConfiguration } = require('../../../environment/config')
      const config = createConfiguration()

      expect(config.NAVIGATION_WAIT_UNTIL).toBe('networkidle2')
    })

    it('should handle undefined PDF_FORMAT', () => {
      delete process.env.PDF_FORMAT

      const {
        createConfiguration,
        DEFAULT_CONFIG
      } = require('../../../environment/config')
      const config = createConfiguration()

      expect(config.PDF_FORMAT).toBe(DEFAULT_CONFIG.PDF_FORMAT)
    })

    it('should handle empty PDF_FORMAT', () => {
      process.env.PDF_FORMAT = ''

      const {
        createConfiguration,
        DEFAULT_CONFIG
      } = require('../../../environment/config')
      const config = createConfiguration()

      expect(config.PDF_FORMAT).toBe(DEFAULT_CONFIG.PDF_FORMAT)
    })

    it('should use custom PDF_FORMAT when provided', () => {
      process.env.PDF_FORMAT = 'legal'

      const { createConfiguration } = require('../../../environment/config')
      const config = createConfiguration()

      expect(config.PDF_FORMAT).toBe('legal')
    })

    it('should handle invalid numeric values for margins', () => {
      process.env.PDF_MARGIN_TOP = 'invalid-number'

      const { createConfiguration } = require('../../../environment/config')
      const config = createConfiguration()

      expect(config.PDF_MARGIN.top).toBe('invalid-number')
    })

    it('should handle NaN values gracefully', () => {
      process.env.PDF_MARGIN_TOP = 'NaN'
      process.env.PDF_MARGIN_RIGHT = '15.5px'

      const { createConfiguration } = require('../../../environment/config')
      const config = createConfiguration()

      expect(config.PDF_MARGIN.top).toBe('NaN')
      expect(config.PDF_MARGIN.right).toBe('15.5px')
    })

    it('should use default domains when ALLOWED_DOMAINS is undefined', () => {
      delete process.env.ALLOWED_DOMAINS

      const {
        createConfiguration,
        DEFAULT_CONFIG
      } = require('../../../environment/config')
      const config = createConfiguration()

      expect(config.ALLOWED_DOMAINS).toEqual(DEFAULT_CONFIG.ALLOWED_DOMAINS)
    })

    it('should use default ports when ALLOWED_PORTS is undefined', () => {
      delete process.env.ALLOWED_PORTS

      const {
        createConfiguration,
        DEFAULT_CONFIG
      } = require('../../../environment/config')
      const config = createConfiguration()

      expect(config.ALLOWED_PORTS).toEqual(DEFAULT_CONFIG.ALLOWED_PORTS)
    })
  })

  describe('getEnvironment', () => {
    it('should return undefined when env is undefined', () => {
      const { getEnvironment } = require('../../../environment/config')
      expect(getEnvironment(undefined)).toBeUndefined()
    })

    it('should return PRODUCTION for "prod"', () => {
      const { getEnvironment } = require('../../../environment/config')
      expect(getEnvironment('prod')).toBe(EnvironmentEnum.PRODUCTION)
    })

    it('should return DEVELOPMENT for "dev"', () => {
      const { getEnvironment } = require('../../../environment/config')
      expect(getEnvironment('dev')).toBe(EnvironmentEnum.DEVELOPMENT)
    })

    it('should return TEST for "test"', () => {
      const { getEnvironment } = require('../../../environment/config')
      expect(getEnvironment('test')).toBe(EnvironmentEnum.TEST)
    })

    it('should return STAGING for "staging"', () => {
      const { getEnvironment } = require('../../../environment/config')
      expect(getEnvironment('staging')).toBe(EnvironmentEnum.STAGING)
    })

    it('should return LOCAL for "local"', () => {
      const { getEnvironment } = require('../../../environment/config')
      expect(getEnvironment('local')).toBe(EnvironmentEnum.LOCAL)
    })

    it('should handle case insensitive environment values', () => {
      const { getEnvironment } = require('../../../environment/config')
      expect(getEnvironment('PROD')).toBe(EnvironmentEnum.PRODUCTION)
      expect(getEnvironment('Dev')).toBe(EnvironmentEnum.DEVELOPMENT)
      expect(getEnvironment('TEST')).toBe(EnvironmentEnum.TEST)
    })

    it('should return undefined and log warning for unknown environment', () => {
      // Mock console.warn before requiring the module
      const consoleSpy = jest
        .spyOn(console, 'warn')
        .mockImplementation(() => {})

      const { getEnvironment } = require('../../../environment/config')
      const result = getEnvironment('unknown')

      expect(result).toBeUndefined()
      expect(consoleSpy).toHaveBeenCalledWith(
        'Unknown environment: unknown. using default environment.'
      )

      consoleSpy.mockRestore()
    })
  })

  describe('Edge cases and error handling', () => {
    it('should handle malformed environment variable values gracefully', () => {
      process.env.PORT = 'not-a-number'

      const { createConfiguration } = require('../../../environment/config')
      const config = createConfiguration()

      expect(config.PORT).toBeNaN()
    })

    it('should trim whitespace from allowed domains and ports', () => {
      process.env.ALLOWED_DOMAINS = ' example.com , test.com '
      process.env.ALLOWED_PORTS = ' 8080 , 9000 '

      const { createConfiguration } = require('../../../environment/config')
      const config = createConfiguration()

      expect(config.ALLOWED_DOMAINS).toEqual(['example.com', 'test.com'])
      expect(config.ALLOWED_PORTS).toEqual(['8080', '9000'])
    })

    it('should handle DEBUG set to false', () => {
      process.env.DEBUG = 'false'

      const { createConfiguration } = require('../../../environment/config')
      const config = createConfiguration()

      expect(config.DEBUG).toBe(false)
    })

    it('should handle DEBUG not set', () => {
      delete process.env.DEBUG

      const { createConfiguration } = require('../../../environment/config')
      const config = createConfiguration()

      expect(config.DEBUG).toBe(false)
    })
  })
})
