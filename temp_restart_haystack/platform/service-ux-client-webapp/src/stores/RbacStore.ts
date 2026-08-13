import { action, computed, makeObservable, observable, toJS } from 'mobx'
import { match } from 'ts-pattern'
import type { FeatureFlagDomain } from '@/library-common-resources/validators/domains/FeatureFlag'
import type { UserDomain } from '@/library-common-resources/validators/domains/User'
import { ROUTES } from '@/src/config/routeConstants'
import { ROUTE_VERSION_FLAGS } from '@/src/config/routeVersionRegistry'
import { USER_ROLES } from '@/src/constants/UserRoles'
import { BaseStore } from '@/src/stores/BaseStore'
import { LoaderStore } from '@/src/stores/LoaderStore'
import type { RootStore } from '@/src/stores/RootStore'
import type { ValidRouteId, ValidRoutePath } from '@/src/types/router'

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
  `viewRoute:${ROUTES.CLAIM_FLOW_BASE}`,
  `viewRoute:${ROUTES.CLAIM_FLOW_BASE}/*`,
  `viewRoute:${ROUTES.CLAIM_FLOW_V1_BASE}`,
  `viewRoute:${ROUTES.CLAIM_FLOW_V1_BASE}/*`,
  `viewRoute:${ROUTES.CLAIM_FLOW_V2_BASE}`,
  `viewRoute:${ROUTES.CLAIM_FLOW_V2_BASE}/*`,
  'EXPORT_DASHBOARD_PDF',
  `viewRoute:${ROUTES.EHR_CONNECTION}`,
  `viewRoute:${ROUTES.ONBOARDING}`, // enabled for admins only - this is for the onboarding feature
  'ENABLE_EHR_NOTE_UPLOAD',
  'VIEW_AI_AGENT_LOGS', // shows/hides the AI Agent Logs link in Claim Details
  'VIEW_LOGIN_DOCUMENTATION', // shows/hides the login 'View Documentation' link
  `viewRoute:${ROUTES.SECURITY_SETTINGS}`, // shows/hides the security settings page
  `viewRoute:${ROUTES.DATASTORE_CONNECTION}`, // shows/hides the datastore connection page
  `viewRoute:${ROUTES.TRUE_PAY}`, // shows/hides True Pay route
  `viewRoute:${ROUTES.TRUE_PAY}/*`, // shows/hides True Pay subroutes
  `viewRoute:${ROUTES.EHR_CONNECTION}/*`, // wildcard ability - matches all /ehr-connection/* subroutes
  `viewRoute:${ROUTES.EMAIL_DIGEST}`, // shows/hides Email Digest route
  `viewRoute:${ROUTES.EMAIL_DIGEST}/*`, // shows/hides Email Digest subroutes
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
  [ROUTES.CLAIM_FLOW_BASE]: `viewRoute:${ROUTES.CLAIM_FLOW_BASE}`,
  [ROUTES.CLAIM_FLOW_INDEX]: `viewRoute:${ROUTES.CLAIM_FLOW_BASE}`,
  // Trailing-slash index routes for each version must be mapped explicitly
  // because the wildcard ability (viewRoute:/claim-flow/1/*) is built with
  // /.+/ and therefore does not match a bare trailing slash.
  [ROUTES.CLAIM_FLOW_V1_INDEX]: `viewRoute:${ROUTES.CLAIM_FLOW_V1_BASE}`,
  [ROUTES.CLAIM_FLOW_V2_INDEX]: `viewRoute:${ROUTES.CLAIM_FLOW_V2_BASE}`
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
    | Map<FeatureFlagDomain.FeatureFlagKey, boolean | number>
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
      .with(
        'viewRoute:/onboarding',
        () =>
          this._userHasRole(USER_ROLES.ADMIN) &&
          this.isFeatureFlagEnabled(
            'release-ux-ai-4380-initial-user-onboarding-saas'
          )
      )
      .with('viewRoute:/config/datastore-connection', () =>
        this._userHasRole(USER_ROLES.ADMIN)
      )
      .with('viewRoute:/claim-flow', 'viewRoute:/claim-flow/*', () =>
        (ROUTE_VERSION_FLAGS[ROUTES.CLAIM_FLOW_BASE] ?? []).some(flag =>
          this.isFeatureFlagEnabled(flag)
        )
      )
      .with('viewRoute:/claim-flow/1', 'viewRoute:/claim-flow/1/*', () =>
        this.isFeatureFlagEnabled('release-ux-ai-5377-claim-flow')
      )
      .with('viewRoute:/claim-flow/2', 'viewRoute:/claim-flow/2/*', () =>
        this.isFeatureFlagEnabled('release-ux-ai-8166-show-claimflowv-2')
      )
      .with('EXPORT_DASHBOARD_PDF', () =>
        this.isFeatureFlagEnabled('release-ux-ai-3957-export-dashboard-pdf')
      )
      .with('viewRoute:/ehr-connection', 'viewRoute:/ehr-connection/*', () =>
        this.isFeatureFlagEnabled('release-ux-ai-4019-ehr-connection')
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
    const explicitAbility = ROUTE_PERMISSIONS[route as ValidRouteId]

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

    // Cast needed because toJS() returns 'any' when used on Map.get() result.
    // The underlying Map is typed as FeatureFlagLooseMap which accepts any string key,
    // but this method is constrained to typed keys from FeatureFlags schema.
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
    return Array.from(this.$featureFlags.entries()).reduce(
      (acc, [key, value]) => {
        acc[key] = value
        return acc
      },
      {} as FeatureFlagDomain.FeatureFlagLooseRecord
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
      this.$featureFlags.set(key as FeatureFlagDomain.FeatureFlagKey, value)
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
   * Checks if a user has a specific role
   */
  private _userHasRole(role: UserDomain.UserRoleEnum): boolean {
    return this.user?.roles?.includes(role) === true
  }

  /**
   * Converts a pathname to the corresponding ability
   */
  private _pathnameToAbility(pathname: string): Ability | null {
    const abilityKey = `viewRoute:${pathname}` as Ability

    return ALL_ABILITIES.includes(abilityKey) ? abilityKey : null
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

  private _applyConfiguredFeatureFlagOverrides(): void {
    const overrides = this._getConfiguredFeatureFlagOverrides()

    if (!overrides || overrides.size === 0) {
      return
    }

    overrides.forEach((value, key) => {
      this.$featureFlags.set(key, value)
    })
  }

  private _getConfiguredFeatureFlagOverrides(): Map<
    FeatureFlagDomain.FeatureFlagKey,
    boolean | number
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
      boolean | number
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

      const key = entry.slice(0, separatorIndex).trim()
      const rawValue = entry
        .slice(separatorIndex + 1)
        .trim()
        .toLowerCase()

      const parsedValue = this._parseFeatureFlagOverrideValue(rawValue)

      if (parsedValue === null) {
        this.logger.warn(
          `Ignoring invalid FEATURE_FLAG_OVERRIDES value '${rawValue}' for '${key}'. Use true/false or a number.`
        )
        continue
      }

      parsedOverrides.set(key as FeatureFlagDomain.FeatureFlagKey, parsedValue)
    }

    this._parsedFeatureFlagOverrides = parsedOverrides
    return parsedOverrides
  }

  private _parseFeatureFlagOverrideValue(
    value: string
  ): boolean | number | null {
    if (value === 'true') return true
    if (value === 'false') return false

    const numeric = Number(value)
    if (!Number.isNaN(numeric)) return numeric

    return null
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
