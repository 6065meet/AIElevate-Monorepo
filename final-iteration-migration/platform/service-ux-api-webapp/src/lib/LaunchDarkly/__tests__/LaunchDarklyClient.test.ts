import type { LDClient, LDFlagsState } from '@launchdarkly/node-server-sdk'
import { createTestEnvironment } from '@/src/environment/createTestEnvironment'
import { LaunchDarklyClient } from '@/src/lib/LaunchDarkly/LaunchDarklyClient'

describe('LaunchDarklyClient', () => {
  const testEnvironment = createTestEnvironment()
  let mockLDClient: jest.Mocked<LDClient>
  let client: LaunchDarklyClient

  beforeEach(() => {
    testEnvironment.mockClear()
    testEnvironment.logger.level = 'silent'

    mockLDClient = {
      variation: jest.fn(),
      allFlagsState: jest.fn(),
      on: jest.fn().mockReturnThis(),
      close: jest.fn(),
      waitForInitialization: jest.fn().mockResolvedValue(undefined)
    } as unknown as jest.Mocked<LDClient>

    client = new LaunchDarklyClient(testEnvironment, mockLDClient)
  })

  describe('variation', () => {
    it('should return value from LaunchDarkly SDK client', async () => {
      mockLDClient.variation.mockResolvedValue('test-suffix')

      const result = await client.variation(
        'debug-ux-ai-10514-true-pay-es-indices-suffix-2',
        ''
      )

      expect(result).toBe('test-suffix')
      expect(mockLDClient.variation).toHaveBeenCalledWith(
        'debug-ux-ai-10514-true-pay-es-indices-suffix-2',
        expect.objectContaining({
          kind: 'customer',
          key: expect.any(String)
        }),
        ''
      )
    })

    it('should return default value when SDK returns default', async () => {
      mockLDClient.variation.mockResolvedValue('default-value')

      const result = await client.variation('experimental-features', false)

      expect(result).toBe('default-value')
    })
  })

  describe('allFlags', () => {
    it('should return all flags from SDK and remove internal state', async () => {
      const mockFlagsState = {
        toJSON: jest.fn().mockReturnValue({
          'flag-one': true,
          'flag-two': 'value',
          $flagsState: { key: 'internal' },
          $valid: true
        })
      } as Partial<LDFlagsState> as LDFlagsState

      mockLDClient.allFlagsState.mockResolvedValue(mockFlagsState)

      const result = await client.allFlags()

      expect(result).toEqual({
        'flag-one': true,
        'flag-two': 'value'
      })
      expect(result).not.toHaveProperty('$flagsState')
      expect(result).not.toHaveProperty('$valid')
    })

    it('should return empty object when SDK returns invalid data', async () => {
      const mockFlagsState = {
        toJSON: jest.fn().mockReturnValue(null)
      } as Partial<LDFlagsState> as LDFlagsState

      mockLDClient.allFlagsState.mockResolvedValue(mockFlagsState)

      const result = await client.allFlags()

      expect(result).toEqual({})
    })
  })

  describe('getFeatureFlagsCache', () => {
    it('should return cached value after initialization', async () => {
      const mockFlagsState = {
        toJSON: jest.fn().mockReturnValue({
          'experimental-features': true
        })
      } as Partial<LDFlagsState> as LDFlagsState

      mockLDClient.allFlagsState.mockResolvedValue(mockFlagsState)
      await client.initAndObserve()

      const result = client.getFeatureFlagsCache('experimental-features', false)

      expect(result).toBe(true)
    })

    it('should return default value when cache is empty', () => {
      const result = client.getFeatureFlagsCache('experimental-features', false)

      expect(result).toBe(false)
    })
  })

  describe('initAndObserve', () => {
    it('should populate cache and register update listener', async () => {
      const mockFlagsState = {
        toJSON: jest.fn().mockReturnValue({
          'experimental-features': true
        })
      } as Partial<LDFlagsState> as LDFlagsState

      mockLDClient.allFlagsState.mockResolvedValue(mockFlagsState)

      await client.initAndObserve()

      expect(mockLDClient.on).toHaveBeenCalledWith(
        'update',
        expect.any(Function)
      )
      expect(client.getFeatureFlagsCache('experimental-features', false)).toBe(
        true
      )
    })
  })

  describe('waitForInitialization', () => {
    it('should wait for SDK client and initialize cache', async () => {
      const mockFlagsState = {
        toJSON: jest.fn().mockReturnValue({})
      } as Partial<LDFlagsState> as LDFlagsState

      mockLDClient.allFlagsState.mockResolvedValue(mockFlagsState)

      await client.waitForInitialization()

      expect(mockLDClient.waitForInitialization).toHaveBeenCalled()
      expect(mockLDClient.allFlagsState).toHaveBeenCalled()
    })
  })

  describe('close', () => {
    it('should close the SDK client', () => {
      client.close()

      expect(mockLDClient.close).toHaveBeenCalled()
    })
  })

  describe('on', () => {
    it('should register event listener on SDK client', () => {
      const listener = jest.fn()

      const result = client.on('update', listener)

      expect(mockLDClient.on).toHaveBeenCalledWith('update', listener)
      expect(result).toBe(client)
    })
  })
})
