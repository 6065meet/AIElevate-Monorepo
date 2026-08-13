import { existsSync, readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { init, type LDClient } from '@launchdarkly/node-server-sdk'
import { FeatureFlagDomain } from '@/library-common-resources/validators/domains/FeatureFlag'
import type { EnvironmentContainer } from '@/src/environment/EnvironmentContainer'

/**
 * Common interface for LaunchDarklyClient implementations.
 */
export interface ILaunchDarklyClient {
  /**
   * Get the variation of a feature flag
   */
  variation<TFeatureFlagKey extends keyof FeatureFlagDomain.FeatureFlags>(
    key: TFeatureFlagKey,
    defaultValue: FeatureFlagDomain.FeatureFlags[TFeatureFlagKey]
  ): Promise<FeatureFlagDomain.FeatureFlags[TFeatureFlagKey]>
  /**
   * Get all feature flags for the current context
   */
  allFlags(): Promise<FeatureFlagDomain.FeatureFlagLooseRecord>
  /**
   * Closes the client
   */
  close(): void
  /**
   * Wait for the client to be initialized
   */
  waitForInitialization(): Promise<unknown>
  /**
   * Register an event listener
   */
  on(event: string | symbol, listener: (...args: any[]) => void): this
  /**
   * Get cached feature flags synchronously
   */
  getFeatureFlagsCache<
    TFeatureFlagKey extends keyof FeatureFlagDomain.FeatureFlags
  >(
    key: TFeatureFlagKey,
    defaultValue: FeatureFlagDomain.FeatureFlags[TFeatureFlagKey]
  ): FeatureFlagDomain.FeatureFlags[TFeatureFlagKey]
}

/**
 * Wrapper around the real LaunchDarkly SDK client.
 * Supports local overrides from feature-flags.overrides.json in local environment.
 */
export class LaunchDarklyClient implements ILaunchDarklyClient {
  private _localOverrides: Record<string, unknown> = {}
  private _featureFlagsCache: FeatureFlagDomain.FeatureFlagLooseRecord = {}

  constructor(
    private readonly environment: EnvironmentContainer,
    private readonly client: LDClient
  ) {
    this._loadLocalOverrides()
  }

  /**
   * Initialize and start observing for flag changes.
   */
  async initAndObserve() {
    this._featureFlagsCache = await this.allFlags()

    this.on('update', async () => {
      this._featureFlagsCache = await this.allFlags()
    })
  }

  /**
   * Register an event listener
   */
  on(event: string | symbol, listener: (...args: any[]) => void): this {
    this.client.on(event, listener)
    return this
  }

  /**
   * Get cached feature flags synchronously.
   */
  getFeatureFlagsCache<
    TFeatureFlagKey extends keyof FeatureFlagDomain.FeatureFlags
  >(
    key: TFeatureFlagKey,
    defaultValue: FeatureFlagDomain.FeatureFlags[TFeatureFlagKey]
  ): FeatureFlagDomain.FeatureFlags[TFeatureFlagKey] {
    return (this._featureFlagsCache[key] ??
      defaultValue) as FeatureFlagDomain.FeatureFlags[TFeatureFlagKey]
  }

  /**
   * PRIVATE
   */

  /**
   * Load local overrides from feature-flags.overrides.json if in local environment
   */
  private _loadLocalOverrides(): void {
    if (this.environment.appConfig.nodeEnv !== 'local') {
      return
    }

    try {
      const overridesPath = resolve(
        process.cwd(),
        'feature-flags.overrides.json'
      )

      if (existsSync(overridesPath)) {
        const fileContent = readFileSync(overridesPath, 'utf-8')
        const parsed = JSON.parse(fileContent)

        // Extract flags from LaunchDarkly file format
        if (parsed.flags) {
          // File format: { flags: { flagKey: { on: true, fallthrough: {...} } } }
          this._localOverrides = this._extractFlagValues(parsed.flags)
        } else {
          // Simple format: { flagKey: value }
          this._localOverrides = parsed
        }

        this.environment.logger.info({
          message: `Loaded ${Object.keys(this._localOverrides).length} local flag overrides`,
          overriddenFlags: Object.keys(this._localOverrides)
        })
      }
    } catch (error) {
      this.environment.logger.error({
        message: 'Failed to load local flag overrides',
        error
      })
    }
  }

  /**
   * Extract flag values from LaunchDarkly file format
   */
  private _extractFlagValues(
    flags: Record<string, unknown>
  ): Record<string, unknown> {
    const values: Record<string, unknown> = {}

    for (const [key, flagData] of Object.entries(flags)) {
      if (
        typeof flagData === 'object' &&
        flagData !== null &&
        'fallthrough' in flagData
      ) {
        const flag = flagData as {
          fallthrough?: { variation?: number }
          variations?: unknown[]
        }
        // Get the variation value from the fallthrough
        if (
          flag.fallthrough?.variation !== undefined &&
          flag.variations &&
          Array.isArray(flag.variations)
        ) {
          values[key] = flag.variations[flag.fallthrough.variation]
        }
      } else {
        // Direct value
        values[key] = flagData
      }
    }

    return values
  }

  /**
   * Get the variation of a feature flag
   */
  async variation<TFeatureFlagKey extends keyof FeatureFlagDomain.FeatureFlags>(
    key: TFeatureFlagKey,
    defaultValue: FeatureFlagDomain.FeatureFlags[TFeatureFlagKey]
  ): Promise<FeatureFlagDomain.FeatureFlags[TFeatureFlagKey]> {
    // Check local overrides first
    if (key in this._localOverrides) {
      return this._localOverrides[
        key
      ] as FeatureFlagDomain.FeatureFlags[TFeatureFlagKey]
    }

    // Fall back to LaunchDarkly
    return this.client.variation(key, this._getContext(), defaultValue)
  }

  /**
   * Get all feature flags for the current context
   */
  async allFlags(): Promise<FeatureFlagDomain.FeatureFlagLooseRecord> {
    const flagsState = await this.client.allFlagsState(this._getContext())
    const allFlags =
      flagsState.toJSON() as FeatureFlagDomain.FeatureFlagLooseRecord

    // Handle invalid data from SDK
    if (!allFlags || typeof allFlags !== 'object') {
      return {}
    }

    // remove internal flags state that doesn't need to be exposed
    delete allFlags.$flagsState
    delete allFlags.$valid

    // Apply local overrides on top of remote flags
    const mergedFlags = { ...allFlags, ...this._localOverrides }

    const flagsAsJsonResults =
      FeatureFlagDomain.validators.FeatureFlagLooseRecordSchema.safeParse(
        mergedFlags
      )

    if (flagsAsJsonResults.success === false) {
      this.environment.logger.error({
        message: 'LaunchDarklyClient.allFlags: Failed to parse flags state'
      })
      return {}
    }

    return flagsAsJsonResults.data
  }

  /**
   * Closes the client
   */
  close(): void {
    this.client.close()
  }

  /**
   * Wait for the client to be initialized and start observing for flag changes.
   */
  async waitForInitialization(): Promise<LDClient> {
    await this.client.waitForInitialization()
    await this.initAndObserve()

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
    const sdkClient = init(environment.appConfig.launchDarkly.sdkKey, {
      application: {
        id: 'service-ux-api-webapp',
        version: environment.appConfig.launchDarkly.ailevateGitCommitSha
      }
    })

    return new LaunchDarklyClient(environment, sdkClient)
  }
}
