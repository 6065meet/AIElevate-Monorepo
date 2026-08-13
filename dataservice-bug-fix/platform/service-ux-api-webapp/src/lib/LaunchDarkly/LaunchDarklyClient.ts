import * as LaunchDarkly from '@launchdarkly/node-server-sdk'
import type { FeatureFlagDomain } from '@/library-common-resources/validators/domains/FeatureFlag'
import type { EnvironmentContainer } from '@/src/environment/EnvironmentContainer'

/**
 * Common interface for LaunchDarklyClient implementations.
 */
export interface ILaunchDarklyClient {
  /**
   * Get the variation of a feature flag
   */
  variation<T>(key: FeatureFlagDomain.FeatureFlag, defaultValue: T): Promise<T>
  /**
   * Get all feature flags for the current context
   */
  allFlags(): Promise<FeatureFlagDomain.FeatureFlagRecord>
  /**
   * Closes the client
   */
  close(): void
  /**
   * Wait for the client to be initialized
   */
  waitForInitialization(): Promise<unknown>
}

/**
 * Wrapper around the real LaunchDarkly SDK client.
 */
export class LaunchDarklyClient implements ILaunchDarklyClient {
  constructor(
    private readonly environment: EnvironmentContainer,
    private readonly client: LaunchDarkly.LDClient
  ) {}

  /**
   * Get the variation of a feature flag
   */
  async variation<T>(
    key: FeatureFlagDomain.FeatureFlag,
    defaultValue: T
  ): Promise<T> {
    return this.client.variation(key, this._getContext(), defaultValue)
  }

  /**
   * Get all feature flags for the current context
   */
  async allFlags(): Promise<FeatureFlagDomain.FeatureFlagRecord> {
    const flagsState = await this.client.allFlagsState(this._getContext())
    const flagsAsJson = flagsState.toJSON() as Record<string, unknown>

    // remove internal flags state that doesn't need to be exposed
    delete flagsAsJson.$flagsState
    delete flagsAsJson.$valid

    return flagsAsJson
  }

  /**
   * Closes the client
   */
  close(): void {
    this.client.close()
  }

  /**
   * Wait for the client to be initialized
   */
  async waitForInitialization(): Promise<LaunchDarkly.LDClient> {
    await this.client.waitForInitialization()
    return this.client
  }

  /**
   * Retrieves the LaunchDarkly context based on the environment configuration.
   */
  private _getContext() {
    const config = this.environment.appConfig.launchDarkly

    const tenantName = config.ailevateCustomerName
    const tenantEnv = config.ailevateCustomerEnvironment

    // Create context with proper fallbacks
    const customerName = tenantName || 'unknown'
    const environment = tenantEnv || 'unknown'
    const tenantId = `${customerName}-${environment}`
    const tenantDisplayName = `${customerName} (${environment})`

    return {
      kind: 'customer',
      key: tenantId,
      name: tenantDisplayName,
      environment,
      customer: customerName
    }
  }

  /**
   * Create instance.
   */
  static createInstance(environment: EnvironmentContainer): LaunchDarklyClient {
    const sdkClient = LaunchDarkly.init(
      environment.appConfig.launchDarkly.sdkKey
    )
    return new LaunchDarklyClient(environment, sdkClient)
  }
}

/**
 * A mocked implementation of the LaunchDarkly client for testing purposes.
 * Allows overriding flag values for testing without connecting to LaunchDarkly.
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
  private flagOverrides: Map<string, unknown> = new Map()

  /**
   * Set a flag value override for testing
   */
  setFlag<T>(flagKey: FeatureFlagDomain.FeatureFlag, value: T): void {
    this.flagOverrides.set(flagKey, value)
  }

  /**
   * Clear all flag overrides
   */
  clearFlags(): void {
    this.flagOverrides.clear()
  }

  /**
   * Get the variation of a feature flag
   */
  async variation<T>(
    key: FeatureFlagDomain.FeatureFlag,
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
  async allFlags(): Promise<FeatureFlagDomain.FeatureFlagRecord> {
    const flags: Record<string, unknown> = {}

    this.flagOverrides.forEach((value, key) => {
      flags[key] = value
    })

    return flags
  }

  /**
   * Closes the client (no-op for mock)
   */
  close(): void {
    this.flagOverrides.clear()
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
