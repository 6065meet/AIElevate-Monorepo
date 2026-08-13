import { action, computed, makeObservable, observable, toJS } from 'mobx'
import { match } from 'ts-pattern'
import { isVersionedFeatureFlagEnabled } from '@/library-common-resources/utils/featureFlags'
import { FeatureFlagDomain } from '@/library-common-resources/validators/domains/FeatureFlag'
import type { UserDomain } from '@/library-common-resources/validators/domains/User'
import { BaseStore } from '@/src/stores/BaseStore'
import { LoaderStore } from '@/src/stores/LoaderStore'
import type { RootStore } from '@/src/stores/RootStore'
import type { ValidRouteId, ValidRoutePath } from '@/src/types/router'
import {
  CLAIM_FLOW_VERSION_FLAG_KEY,
  CLAIM_FLOW_VERSION_ROUTE_TARGETS,
  type ClaimFlowVersion,
  resolveClaimFlowRouteVersions
} from '@/src/utils/claimFlowVersioning'
import type { VersionFlagValue } from '@/src/utils/versionedRouteTargets'

/**
 * All available abilities - single source of truth
 * Define abilities here, and the Ability type is automatically derived
 *
 * Abilities can be defined in two formats:
 * 1. Simple format: 'EXPORT_DASHBOARD_PDF' - for non-route abilities
 * 2. Route format: 'viewRoute:/ehr-connection/organization/$organizationId/edit' - directly matches TanStack ValidRouteId or ValidRoutePath
 *
 * Route format supports wildcards: 'viewRoute:/ehr-connection/*' matches all subroutes
 */
export const ALL_ABILITIES = [
  `viewRoute:${'/claim-flow'}`,
  `viewRoute:${'/claim-flow'}/*`,
  `viewRoute:${'/claim-flow/1'}`,
  `viewRoute:${'/claim-flow/1'}/*`,
  `viewRoute:${'/claim-flow/2'}`,
  `viewRoute:${'/claim-flow/2'}/*`,
  'EXPORT_DASHBOARD_PDF',
  `viewRoute:${'/ehr-connection'}`,
  `viewRoute:${'/ehr-connection/2'}`,
  `viewRoute:${'/ehr-connection/2'}/*`,
  'ENABLE_EHR_NOTE_UPLOAD',
  'VIEW_AI_AGENT_LOGS', // shows/hides the AI Agent Logs link in Claim Details
  'VIEW_SERVICE_AGENT_DRAWER', // shows/hides the service agent drawer in Claim Flow V2
  'VIEW_LOGIN_DOCUMENTATION', // shows/hides the login 'View Documentation' link
  `viewRoute:${'/config/security-settings'}`, // shows/hides the security settings page
  `viewRoute:${'/true-pay'}`, // shows/hides True Pay route
  `viewRoute:${'/true-pay'}/*`, // shows/hides True Pay subroutes
  `viewRoute:${'/ehr-connection'}/*`, // wildcard ability - matches all /ehr-connection/* subroutes
  `viewRoute:${'/email-digest'}`, // shows/hides Email Digest route
  `viewRoute:${'/email-digest'}/*`, // shows/hides Email Digest subroutes
  'VIEW_DISABLED_ROUTES' // special ability to explicitly disable a route
] as const

/**
 * Ability type - automatically derived from ALL_ABILITIES array
 */
type Ability = (typeof ALL_ABILITIES)[number]

// Sort by descending length so the most specific wildcard route (for example,
// /claim-flow/claims/*) is evaluated before broader patterns
// (for example, /claim-flow/*).
const WILDCARD_ABILITIES_SORTED: Ability[] = ALL_ABILITIES.filter(
  key => key.includes('*') && key.startsWith('viewRoute:')
).sort((a, b) => b.length - a.length)

/**
 * Abilities available to anonymous users
 */
const ANONYMOUS_USER_ABILITIES: Ability[] = ['VIEW_LOGIN_DOCUMENTATION']

/**
 * Route permission configuration for routes that require specific abilities
 * This allows for explicit mapping when the convention doesn't apply
 */
const ROUTE_PERMISSIONS: Partial<
  Record<ValidRouteId | ValidRoutePath, Ability>
> = {
  // The shared entry point (/claim-flow and /claim-flow/) is accessible
  // if either version's access flag is enabled.
  '/claim-flow': `viewRoute:${'/claim-flow'}`,
  '/claim-flow/': `viewRoute:${'/claim-flow'}`,
  // Trailing-slash index routes for each version must be mapped explicitly
  // because the wildcard ability (viewRoute:/claim-flow/1/*) is built with
  // /.+/ and therefore does not match a bare trailing slash.
  '/claim-flow/1/': `viewRoute:${'/claim-flow/1'}`,
  '/claim-flow/2/': `viewRoute:${'/claim-flow/2'}`,
  '/ehr-connection/': `viewRoute:${'/ehr-connection'}`,
  '/ehr-connection/2/': `viewRoute:${'/ehr-connection/2'}`
}

/**
 * Debounce time for feature flag fetching (in milliseconds)
 */
const FEATURE_FLAG_FETCH_DEBOUNCE_TIME = 120000

/**
 * Store for managing Role-Based Access Control (RBAC) and feature flags
 */
export class RbacStore extends BaseStore {
  @observable private $featureFlags: FeatureFlagDomain.FeatureFlagLooseMap =
    new Map()

  private _parsedFeatureFlagOverrides:
    | Map<
        FeatureFlagDomain.FeatureFlagKey,
        FeatureFlagDomain.FeatureFlagValueType
      >
    | null
    | undefined = undefined

  private _lastFeatureFlagFetch: Map<FeatureFlagDomain.FeatureFlagKey, number> =
    new Map()

  public loader = new LoaderStore(this.rootStore)

  /**
   * Constructs a new RbacStore instance
   */
  constructor(rootStore: RootStore) {
    super(rootStore, null)

    makeObservable(this)
  }

  /**
   * Public Methods
   */

  /**
   * Fetches feature flags from the API
   */
  async fetchFeatureFlags(): Promise<void> {
    try {
      this.loader.setIsLoading(true)

      const response =
        await this.environment.featureFlagsRestService.getFeatureFlags()

      this._setFeatureFlags(response)
    } catch (error) {
      this.logger.error('Failed to fetch feature flags')
      this.loader.setError(error)
    } finally {
      this.loader.setIsLoading(false)
    }
  }

  /**
   * Checks if a specific user has a given ability
   */
  userCan(ability: Ability): boolean {
    return match(ability)
      .with('viewRoute:/claim-flow', 'viewRoute:/claim-flow/*', () =>
        this._hasAnyEnabledClaimFlowVersion()
      )
      .with('viewRoute:/claim-flow/1', 'viewRoute:/claim-flow/1/*', () =>
        this._isClaimFlowVersionEnabled(1)
      )
      .with('viewRoute:/claim-flow/2', 'viewRoute:/claim-flow/2/*', () =>
        this._isClaimFlowVersionEnabled(2)
      )
      .with('EXPORT_DASHBOARD_PDF', () =>
        this.isFeatureFlagEnabled('release-ux-ai-3957-export-dashboard-pdf')
      )
      .with(
        'viewRoute:/ehr-connection',
        'viewRoute:/ehr-connection/*',
        'viewRoute:/ehr-connection/2',
        'viewRoute:/ehr-connection/2/*',
        () => true
      )
      .with('ENABLE_EHR_NOTE_UPLOAD', () =>
        this.isFeatureFlagEnabled('release-ux-ai-5457-claim-note')
      )
      .with('VIEW_LOGIN_DOCUMENTATION', () =>
        this.isFeatureFlagEnabled('release-ux-ai-570-login-documentation')
      )
      .with('VIEW_AI_AGENT_LOGS', () =>
        this.isFeatureFlagEnabled('release-ux-ai-5953-ai-agent-logs')
      )
      .with('VIEW_SERVICE_AGENT_DRAWER', () =>
        this.isFeatureFlagEnabled('release-ux-ai-12823-show-cf-agents-drawer')
      )
      .with('viewRoute:/config/security-settings', () =>
        this.isFeatureFlagEnabled('release-ux-ai-2184-security-settings')
      )
      .with('viewRoute:/true-pay', 'viewRoute:/true-pay/*', () =>
        this.isFeatureFlagEnabled('release-ux-ai-8170-show-true-pay')
      )
      .with('viewRoute:/email-digest', 'viewRoute:/email-digest/*', () =>
        this.isFeatureFlagEnabled(
          'release-ux-ai-4020-show-daily-digest-reports'
        )
      )
      .with('VIEW_DISABLED_ROUTES', () => false)
      .exhaustive()
  }

  /**
   * Checks if an anonymous user has a given ability
   */
  anonymousUserCan(ability: Ability): boolean {
    if (!ANONYMOUS_USER_ABILITIES.includes(ability)) return false

    switch (ability) {
      case 'VIEW_LOGIN_DOCUMENTATION':
        return this.isFeatureFlagEnabled(
          'release-ux-ai-570-login-documentation'
        )
      default:
        return false
    }
  }

  /**
   * Checks if a user can access a specific route ID or concrete pathname.
   */
  userCanAccessRoute(route: ValidRouteId | ValidRoutePath | string): boolean {
    // Widen the lookup table to plain string keys so arbitrary pathnames can be probed
    const routePermissions: Partial<Record<string, Ability>> = ROUTE_PERMISSIONS
    const explicitAbility = routePermissions[route]

    if (explicitAbility) {
      if (!this.user || !this.isAuthenticated) {
        return this.anonymousUserCan(explicitAbility)
      }
      return this.userCan(explicitAbility)
    }

    const conventionAbility = this._pathnameToAbility(route)
    if (conventionAbility !== null) {
      if (!this.user || !this.isAuthenticated) {
        return this.anonymousUserCan(conventionAbility)
      }
      return this.userCan(conventionAbility)
    }

    const wildcardAbility = this._findWildcardAbility(route)
    if (wildcardAbility !== null) {
      if (!this.user || !this.isAuthenticated) {
        return this.anonymousUserCan(wildcardAbility)
      }
      return this.userCan(wildcardAbility)
    }

    return true
  }

  /**
   * Checks if a feature flag is enabled and refreshes its value if needed.
   */
  public isFeatureFlagEnabled(
    featureFlagKey: FeatureFlagDomain.FeatureFlagKey
  ): boolean {
    if (!this.$featureFlags) {
      return false
    }

    this._refreshFeatureFlagValue(featureFlagKey)

    return this.$featureFlags.get(featureFlagKey) === true
  }

  /**
   * Retrieves the value of a feature flag and refreshes it if needed.
   */
  public getFeatureFlagValue<
    TFeatureFlagKey extends keyof FeatureFlagDomain.FeatureFlags
  >(
    featureFlagKey: TFeatureFlagKey
  ): FeatureFlagDomain.FeatureFlags[TFeatureFlagKey] | undefined {
    this._refreshFeatureFlagValue(featureFlagKey)

    // Cast needed because the Map is typed as FeatureFlagLooseMap, which accepts any
    // string key and returns the loose value union; a Map cannot correlate a specific
    // key with its value type, so the schema-registered value shape for the requested
    // key has to be asserted at the read site.
    return toJS(this.$featureFlags.get(featureFlagKey)) as
      | FeatureFlagDomain.FeatureFlags[TFeatureFlagKey]
      | undefined
  }

  /**
   * Computed Properties
   */

  /**
   * Retrieves the current user from the UserStore.
   */
  @computed
  get user(): UserDomain.UserAccount | null {
    return this.rootStore.stores.userStore.user
  }

  /**
   * Gets whether the user is authenticated
   */
  @computed
  get isAuthenticated(): boolean {
    return this.rootStore.stores.userStore.isAuthenticated
  }

  /**
   * Gets the current feature flags
   * Do not use this computed directly; use userCan or userCanAccessRoute or
   * isFeatureFlagEnabled instead that sends analytic events when feature flags are checked.
   */
  @computed
  get featureFlags(): FeatureFlagDomain.FeatureFlagLooseRecord {
    return Object.fromEntries(this.$featureFlags.entries())
  }

  /**
   * Gets the default Claim Flow version resolved from the version feature flag.
   */
  @computed
  get claimFlowDefaultVersion(): ClaimFlowVersion | null {
    return this._claimFlowRouteVersions.defaultVersion?.version ?? null
  }

  /**
   * Checks if onboarding v2 is explicitly enabled in the version flag.
   */
  @computed
  get isOnboardingV2Enabled(): boolean {
    const onboardingVersionFlag = this.getFeatureFlagValue(
      'release-ux-ai-12884-onboarding-version'
    )

    if (!onboardingVersionFlag) {
      return false
    }

    return isVersionedFeatureFlagEnabled(onboardingVersionFlag, 2)
  }

  /**
   * Gates Athenahealth as a selectable vendor during organization creation.
   */
  @computed
  get shouldShowAthenahealthVendor(): boolean {
    return (
      this.$featureFlags.get('release-ux-ai-14415-show-athenahealth-vendor') ===
      true
    )
  }

  /**
   * Gates Paragon Denali as a selectable vendor during organization creation.
   */
  @computed
  get shouldShowParagonVendor(): boolean {
    return (
      this.$featureFlags.get('release-ux-ai-14767-show-paragon-vendor') === true
    )
  }

  /**
   * Actions
   */

  /**
   * Sets the feature flags
   */
  @action
  private _setFeatureFlags(featureFlags: FeatureFlagDomain.FeatureFlags): void {
    Object.entries(featureFlags).forEach(([key, value]) => {
      this.$featureFlags.set(key, value)
    })

    this._applyConfiguredFeatureFlagOverrides()
  }

  /**
   * Sets a single feature flag
   */
  @action
  private _setFeatureFlag(
    key: FeatureFlagDomain.FeatureFlagKey,
    value: FeatureFlagDomain.FeatureFlagValueType
  ): void {
    this.$featureFlags.set(key, value)

    this._applyConfiguredFeatureFlagOverrides()
  }

  /**
   * Private Methods
   */

  /**
   * Converts a pathname to the corresponding ability
   */
  private _pathnameToAbility(pathname: string): Ability | null {
    const abilityKey = `viewRoute:${pathname}`

    // find() narrows the free-form pathname key to the Ability union without a cast
    return ALL_ABILITIES.find(ability => ability === abilityKey) ?? null
  }

  /**
   * Finds a wildcard ability that matches the given pathname
   */
  private _findWildcardAbility(pathname: string): Ability | null {
    for (const wildcardAbility of WILDCARD_ABILITIES_SORTED) {
      const routePattern = wildcardAbility.substring('viewRoute:'.length)

      const regexPattern = routePattern
        .replace(/[.+?^${}()|[\]\\]/g, '\\$&')
        .replace(/\/\*/g, '/.+')

      const regex = new RegExp(`^${regexPattern}$`)

      if (regex.test(pathname)) {
        return wildcardAbility
      }
    }

    return null
  }

  /**
   * Checks whether any Claim Flow route version is enabled.
   */
  private _hasAnyEnabledClaimFlowVersion(): boolean {
    this._refreshFeatureFlagValue(CLAIM_FLOW_VERSION_FLAG_KEY)
    return this._claimFlowRouteVersions.enabledVersions.length > 0
  }

  /**
   * Checks whether a specific Claim Flow route version is enabled.
   */
  private _isClaimFlowVersionEnabled(version: ClaimFlowVersion): boolean {
    this._refreshFeatureFlagValue(CLAIM_FLOW_VERSION_FLAG_KEY)
    return this._claimFlowRouteVersions.enabledVersions.some(
      target => target.version === version
    )
  }

  /**
   * Memoized resolution of Claim Flow enabled/default versions from the JSON feature flag.
   * Reads directly from the observable map to avoid triggering refresh side effects
   * inside a computed. The debounced refresh is triggered by the userCan callers above.
   */
  @computed
  private get _claimFlowRouteVersions() {
    return resolveClaimFlowRouteVersions(
      // Cast needed because the Map is typed as FeatureFlagLooseMap (loose value union
      // for any string key); a Map cannot correlate a specific key with its value type,
      // so the registered shape of this flag has to be asserted at the read site.
      toJS(this.$featureFlags.get(CLAIM_FLOW_VERSION_FLAG_KEY)) as
        | FeatureFlagDomain.FeatureFlags[typeof CLAIM_FLOW_VERSION_FLAG_KEY]
        | undefined,
      CLAIM_FLOW_VERSION_ROUTE_TARGETS,
      message => this.logger.warn(message)
    )
  }

  /**
   * Applies parsed FEATURE_FLAG_OVERRIDES values on top of the fetched feature-flag cache.
   */
  private _applyConfiguredFeatureFlagOverrides(): void {
    const overrides = this._getConfiguredFeatureFlagOverrides()

    if (!overrides || overrides.size === 0) {
      return
    }

    overrides.forEach((value, key) => {
      this.$featureFlags.set(key, value)
    })
  }

  /**
   * Parses and memoizes FEATURE_FLAG_OVERRIDES from environment configuration.
   */
  private _getConfiguredFeatureFlagOverrides(): Map<
    FeatureFlagDomain.FeatureFlagKey,
    FeatureFlagDomain.FeatureFlagValueType
  > | null {
    if (this._parsedFeatureFlagOverrides !== undefined) {
      return this._parsedFeatureFlagOverrides
    }

    const rawOverrides = this.environment.config.FEATURE_FLAG_OVERRIDES

    if (!rawOverrides) {
      this._parsedFeatureFlagOverrides = null
      return null
    }

    const parsedOverrides = new Map<
      FeatureFlagDomain.FeatureFlagKey,
      FeatureFlagDomain.FeatureFlagValueType
    >()
    const entries = rawOverrides
      .split(',')
      .map(entry => entry.trim())
      .filter(Boolean)

    for (const entry of entries) {
      const separatorIndex = entry.search(/[:=]/)

      if (separatorIndex <= 0) {
        this.logger.warn(
          `Ignoring invalid FEATURE_FLAG_OVERRIDES entry '${entry}'. Expected format key:value.`
        )
        continue
      }

      const rawKey = entry.slice(0, separatorIndex).trim()
      const keyParseResult =
        FeatureFlagDomain.validators.FeatureFlagKeySchema.safeParse(rawKey)

      if (!keyParseResult.success) {
        this.logger.warn(
          `Ignoring invalid FEATURE_FLAG_OVERRIDES key '${rawKey}'. Feature flag key is not registered.`
        )
        continue
      }

      const key = keyParseResult.data
      const rawValue = entry
        .slice(separatorIndex + 1)
        .trim()
        .toLowerCase()

      const parsedValue = this._parseFeatureFlagOverrideValue(key, rawValue)

      if (parsedValue === null) {
        this.logger.warn(
          `Ignoring invalid FEATURE_FLAG_OVERRIDES value '${rawValue}' for '${key}'. Use true/false or a number.`
        )
        continue
      }

      parsedOverrides.set(key, parsedValue)
    }

    this._parsedFeatureFlagOverrides = parsedOverrides
    return parsedOverrides
  }

  /**
   * Parses a single FEATURE_FLAG_OVERRIDES value into the registered flag's runtime shape.
   */
  private _parseFeatureFlagOverrideValue(
    key: FeatureFlagDomain.FeatureFlagKey,
    value: string
  ): FeatureFlagDomain.FeatureFlagValueType | null {
    if (value === 'true') return true
    if (value === 'false') return false

    const numeric = Number(value)
    if (!Number.isNaN(numeric)) {
      if (this._isVersionFeatureFlagKey(key)) {
        return this._buildVersionFeatureFlagOverride(numeric)
      }

      return numeric
    }

    return null
  }

  /**
   * Returns whether the given feature flag key expects the versioned JSON payload shape.
   */
  private _isVersionFeatureFlagKey(
    key: FeatureFlagDomain.FeatureFlagKey
  ): key is typeof CLAIM_FLOW_VERSION_FLAG_KEY {
    return key === CLAIM_FLOW_VERSION_FLAG_KEY
  }

  /**
   * Builds a versioned feature-flag override object from a single default-version number.
   */
  private _buildVersionFeatureFlagOverride(
    defaultVersion: number
  ): VersionFlagValue | null {
    if (defaultVersion !== 1 && defaultVersion !== 2) {
      return null
    }

    return {
      versions: [
        { value: 1, enabled: defaultVersion === 1 },
        { value: 2, enabled: defaultVersion === 2 }
      ],
      defaultVersion
    }
  }

  /**
   * Refreshes a feature flag value with debounce and sends an analytic
   * event on the backend side.
   */
  private _refreshFeatureFlagValue(
    featureFlagKey: FeatureFlagDomain.FeatureFlagKey
  ): void {
    const now = Date.now()
    const lastFetched = this._lastFeatureFlagFetch.get(featureFlagKey)

    // Only fetch if outside debounce window
    if (!lastFetched || now - lastFetched >= FEATURE_FLAG_FETCH_DEBOUNCE_TIME) {
      // Set timestamp immediately to prevent multiple concurrent fetches
      this._lastFeatureFlagFetch.set(featureFlagKey, now)

      // Fire and forget call to avoid to make this method async,
      // as used synchronously in many places, including React components.
      // As FeatureFlags are observable, updates will propagate automatically.
      this.environment.featureFlagsRestService
        .getFeatureFlagValue(featureFlagKey)
        .then(response => {
          this._setFeatureFlag(response.featureFlagKey, response.value)
        })
        .catch(error => {
          // Reset timestamp on error to allow retry on next call
          this._lastFeatureFlagFetch.delete(featureFlagKey)
          this.logger.error(
            `Failed to fetch feature flag value for ${featureFlagKey}: ${error}`
          )
        })
    }
  }

  /**
   * Static Methods
   */
}
