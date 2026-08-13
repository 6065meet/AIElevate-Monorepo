import type { FeatureFlagDomain } from '@/library-common-resources/validators/domains/FeatureFlag'
import type { ILaunchDarklyClient } from '@/src/lib/LaunchDarkly/LaunchDarklyClient'

/**
 * A mocked implementation of the LaunchDarkly client for testing purposes.
 * Allows programmatically overriding flag values for testing without connecting to LaunchDarkly.
 * Does not read from local files - all flags must be set via the API.
 *
 * Usage:
 * ```ts
 * const mockClient = new MockedLaunchDarklyClient()
 * mockClient.setFlag('my-feature', true)
 *
 * const value = await mockClient.variation('my-feature', false)
 * // value === true
 * ```
 */
export class MockedLaunchDarklyClient implements ILaunchDarklyClient {
  private flagOverrides: Map<string, boolean> = new Map()

  /**
   * Set a flag override for testing
   */
  setFlag(key: string, value: boolean): void {
    this.flagOverrides.set(key, value)
  }

  /**
   * Clear a specific flag override
   */
  clearFlag(key: string): void {
    this.flagOverrides.delete(key)
  }

  /**
   * Clear all flag overrides
   */
  clearAllFlags(): void {
    this.flagOverrides.clear()
  }

  /**
   * Get the variation of a feature flag
   */
  async variation<T>(
    key: FeatureFlagDomain.FeatureFlagKey,
    defaultValue: T
  ): Promise<T> {
    if (this.flagOverrides.has(key)) {
      return this.flagOverrides.get(key) as T
    }
    return defaultValue
  }

  /**
   * Get all feature flags for the current context
   */
  async allFlags(): Promise<FeatureFlagDomain.FeatureFlagLooseRecord> {
    const flags: Record<string, boolean> = {}

    this.flagOverrides.forEach((value, key) => {
      flags[key] = value
    })

    return flags
  }

  /**
   * Closes the client (no-op for mock)
   */
  close(): void {
    this.clearAllFlags()
  }

  /**
   * Wait for the client to be initialized
   */
  async waitForInitialization(): Promise<this> {
    return this
  }

  /**
   * Create instance.
   */
  static createInstance(): MockedLaunchDarklyClient {
    return new MockedLaunchDarklyClient()
  }
}
