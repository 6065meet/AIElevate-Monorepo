import type { UserDomain } from '@/library-common-resources/validators/domains/User'
import { USER_ROLES } from '@/src/constants/UserRoles'
import type { ValidRouteId, ValidRoutePath } from '@/src/types/router'
import { ROUTES } from '../routes/config/routeConstants'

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
  'EXPORT_DASHBOARD_PDF',
  `viewRoute:${ROUTES.EHR_CONNECTION}`,
  `viewRoute:${ROUTES.ONBOARDING}`, // enabled for admins only - this is for the onboarding feature
  `viewRoute:${ROUTES.HEALTH_STATUS}`,
  'ENABLE_EHR_NOTE_UPLOAD',
  'VIEW_AI_AGENT_LOGS', // shows/hides the AI Agent Logs link in Claim Details
  'VIEW_LOGIN_DOCUMENTATION', // shows/hides the login 'View Documentation' link
  `viewRoute:${ROUTES.SECURITY_SETTINGS}`, // shows/hides the security settings page
  `viewRoute:${ROUTES.DATASTORE_CONNECTION}`, // shows/hides the datastore connection page
  `viewRoute:${ROUTES.TRUE_PAY}`, // shows/hides True Pay route
  `viewRoute:${ROUTES.TRUE_PAY}/*`, // shows/hides True Pay subroutes
  `viewRoute:${ROUTES.EHR_CONNECTION}/*`, // wildcard ability - matches all /ehr-connection/* subroutes
  'VIEW_DISABLED_ROUTES' // special ability to explicitly disable a route
] as const

/**
 * Ability type - automatically derived from ALL_ABILITIES array
 * This ensures we never have to maintain the list in two places
 */
export type Ability = (typeof ALL_ABILITIES)[number]

const ANONYMOUS_USER_ABILITIES: Ability[] = ['VIEW_LOGIN_DOCUMENTATION']

/**
 * Route permission configuration for routes that require specific abilities
 * This allows for explicit mapping when the convention doesn't apply
 */
export const routePermissions: Partial<
  Record<ValidRouteId | ValidRoutePath, Ability>
> = {
  '/true-pay/service-list': 'VIEW_DISABLED_ROUTES',
  [ROUTES.TRUE_PAY_PAYERS]: 'VIEW_DISABLED_ROUTES'
  // Add more explicit mappings here as needed
}

type KnownFeatureFlags =
  | 'releaseUxAi5377ClaimFlow'
  | 'releaseUxAi3957ExportDashboardPdf'
  | 'releaseUxAi4019EhrConnection'
  | 'releaseUxAi5457ClaimNote'
  | 'experimentalFeatures'
  | 'releaseUxAi570LoginDocumentation'
  | 'releaseUxAi5953AiAgentLogs'
  | 'releaseUxAi4380InitialUserOnboardingSaas'
  | 'releaseUxAi2184SecuritySettings'
  | 'releaseUxAi8170ShowTruePay'

export interface PermissionsConfig {
  SHOW_ALL_NOT_IMPLEMENTED: boolean
  FORCE_FEATURES_ENABLED: string[]
  FORCE_FEATURES_DISABLED: string[]
}

export interface FeatureFlags {
  [key: string]: boolean | undefined
}

export interface EnvironmentConfig {
  SHOW_ALL_NOT_IMPLEMENTED: boolean
  FORCE_FEATURES_ENABLED: string[]
  FORCE_FEATURES_DISABLED: string[]
}

/**
 * Converts a pathname to the corresponding ability using the viewRoute format
 * /path-name -> viewRoute:/path-name
 * /path-name/sub-path -> viewRoute:/path-name/sub-path
 * /path-name/$dynamicSegment -> viewRoute:/path-name/$dynamicSegment
 * @param pathname - The route pathname (e.g., '/claim-flow')
 * @returns The corresponding ability key or null if no mapping exists
 */
export const pathnameToAbility = (pathname: string): Ability | null => {
  // Create the ability key following the viewRoute format
  const abilityKey = `viewRoute:${pathname}` as Ability
  // Check if this ability exists in the abilities array
  const result = ALL_ABILITIES.includes(abilityKey) ? abilityKey : null
  return result
}

/**
 * Finds a wildcard ability that matches the given pathname
 * Wildcard abilities use the /* pattern to match subroutes
 *
 * Examples:
 * - viewRoute:/ehr-connection/* matches paths like /ehr-connection/foo, /ehr-connection/bar/baz
 * - viewRoute:/true-pay/* matches paths like /true-pay/contracts, /true-pay/payers/123
 * - The /* pattern requires at least one character after the slash
 *
 * @param pathname - The route pathname like /ehr-connection/organization/123
 * @returns The matching wildcard ability or null if no match exists
 */
export const findWildcardAbility = (pathname: string): Ability | null => {
  // Get all ability keys that contain * and start with viewRoute:
  const wildcardAbilities = ALL_ABILITIES.filter(
    key => key.includes('*') && key.startsWith('viewRoute:')
  )

  // Check each wildcard ability to see if the pathname matches
  for (const wildcardAbility of wildcardAbilities) {
    // Extract the route pattern after 'viewRoute:'
    const routePattern = wildcardAbility.substring('viewRoute:'.length)

    // Convert the wildcard pattern to a regex
    // Escape special regex characters except *
    const regexPattern = routePattern
      .replace(/[.+?^${}()|[\]\\]/g, '\\$&') // Escape regex special chars
      .replace(/\/\*/g, '/.+') // Convert /* to /.+ (one or more characters after slash)

    const regex = new RegExp(`^${regexPattern}$`)

    // Test if the pathname matches the wildcard pattern
    if (regex.test(pathname)) {
      return wildcardAbility
    }
  }

  return null
}

/**
 * Helper class for managing user permissions and abilities
 * This class encapsulates all permission logic and can be used by both React hooks and stores
 */
export class PermissionsHelper {
  private config: PermissionsConfig
  private featureFlags: FeatureFlags

  constructor(config: PermissionsConfig, featureFlags: FeatureFlags)
  constructor(environmentConfig: EnvironmentConfig, featureFlags?: FeatureFlags)
  constructor(
    configOrEnvironment: PermissionsConfig | EnvironmentConfig,
    featureFlags: FeatureFlags = {}
  ) {
    // Handle both old constructor (PermissionsConfig) and new constructor (EnvironmentConfig)
    this.config = {
      SHOW_ALL_NOT_IMPLEMENTED: configOrEnvironment.SHOW_ALL_NOT_IMPLEMENTED,
      FORCE_FEATURES_ENABLED: configOrEnvironment.FORCE_FEATURES_ENABLED,
      FORCE_FEATURES_DISABLED: configOrEnvironment.FORCE_FEATURES_DISABLED
    }
    this.featureFlags = featureFlags
  }

  /**
   * Create a PermissionsHelper from environment config (convenience factory method)
   */
  static fromEnvironmentConfig(
    environmentConfig: EnvironmentConfig,
    featureFlags: FeatureFlags = {}
  ): PermissionsHelper {
    return new PermissionsHelper(environmentConfig, featureFlags)
  }

  /**
   * Check if a feature flag is enabled, taking into account environment overrides
   */
  private isFeatureFlagEnabled(flag: KnownFeatureFlags): boolean {
    // check FORCE_FEATURES_DISABLED
    if (this.config.FORCE_FEATURES_DISABLED.includes(flag)) return false
    // check FORCE_FEATURES_ENABLED
    if (this.config.FORCE_FEATURES_ENABLED.includes(flag)) return true
    // check LaunchDarkly flags
    return this.featureFlags[flag] === true
  }

  /**
   * Check if a user has a specific role
   */
  private userHasRole(
    user: UserDomain.UserAccount,
    role: UserDomain.UserRoleEnum
  ): boolean {
    return user.roles?.includes(role) === true
  }

  /**
   * Check if a specific user has a given ability
   */
  userCan(ability: Ability, user: UserDomain.UserAccount): boolean {
    if (this.config.SHOW_ALL_NOT_IMPLEMENTED) return true

    switch (ability) {
      case `viewRoute:${ROUTES.HEALTH_STATUS}`:
        return false
      case `viewRoute:${ROUTES.ONBOARDING}`:
        return (
          this.userHasRole(user, USER_ROLES.ADMIN) &&
          this.isFeatureFlagEnabled('releaseUxAi4380InitialUserOnboardingSaas')
        )
      case `viewRoute:${ROUTES.DATASTORE_CONNECTION}`:
        return this.userHasRole(user, USER_ROLES.ADMIN)
      case `viewRoute:${ROUTES.CLAIM_FLOW_BASE}`:
        return this.isFeatureFlagEnabled('releaseUxAi5377ClaimFlow')
      case 'EXPORT_DASHBOARD_PDF':
        return this.isFeatureFlagEnabled('releaseUxAi3957ExportDashboardPdf')
      case `viewRoute:${ROUTES.EHR_CONNECTION}`:
      case `viewRoute:${ROUTES.EHR_CONNECTION}/*`:
        return this.isFeatureFlagEnabled('releaseUxAi4019EhrConnection')
      case 'ENABLE_EHR_NOTE_UPLOAD':
        return this.isFeatureFlagEnabled('releaseUxAi5457ClaimNote')
      case 'VIEW_LOGIN_DOCUMENTATION':
        return this.isFeatureFlagEnabled('releaseUxAi570LoginDocumentation')
      case 'VIEW_AI_AGENT_LOGS':
        return this.isFeatureFlagEnabled('releaseUxAi5953AiAgentLogs')
      case `viewRoute:${ROUTES.SECURITY_SETTINGS}`:
        return this.isFeatureFlagEnabled('releaseUxAi2184SecuritySettings')
      case `viewRoute:${ROUTES.TRUE_PAY}`:
      case `viewRoute:${ROUTES.TRUE_PAY}/*`:
        return this.isFeatureFlagEnabled('releaseUxAi8170ShowTruePay')
      case 'VIEW_DISABLED_ROUTES':
        return false
      default: {
        // Exhaustive check - TypeScript will error if we missed any Ability
        // We need to cast through string because template literals in case statements
        // don't narrow types as well as string literals
        const _exhaustiveCheck: never = ability as never
        return false
      }
    }
  }

  /**
   * Check if an anonymous user has a given ability
   */
  anonymousUserCan(ability: Ability): boolean {
    // return true if special config setting SHOW_ALL_NOT_IMPLEMENTED is enabled
    if (this.config.SHOW_ALL_NOT_IMPLEMENTED) return true
    // always return false if this isn't an ability an anonymous user should ever have
    if (!ANONYMOUS_USER_ABILITIES.includes(ability)) return false
    // return true if specific anonymous user ability is enabled
    switch (ability) {
      case 'VIEW_LOGIN_DOCUMENTATION':
        return this.isFeatureFlagEnabled('releaseUxAi570LoginDocumentation')
      default:
        return false
    }
  }

  /**
   * Check if a user can access a specific route
   * Accepts ValidRouteId (route tree identifiers) or ValidRoutePath (navigation paths)
   *
   * Note: ValidRoutePath and ValidRouteId differ for index routes:
   * - ValidRoutePath: '/claim-flow' (used for navigation)
   * - ValidRouteId: '/claim-flow/' (route tree identifier)
   * Both formats are handled correctly by checking convention-based abilities.
   */
  userCanAccessRoute(
    user: UserDomain.UserAccount | null,
    isAuthenticated: boolean,
    routeId: ValidRouteId | ValidRoutePath
  ): boolean {
    // First check explicit route permissions
    const explicitAbility = routePermissions[routeId]
    if (explicitAbility) {
      if (!user || !isAuthenticated) {
        return this.anonymousUserCan(explicitAbility)
      }
      return this.userCan(explicitAbility, user)
    }

    // Fall back to convention-based mapping
    const conventionAbility = pathnameToAbility(routeId)
    if (conventionAbility !== null) {
      if (!user || !isAuthenticated) {
        return this.anonymousUserCan(conventionAbility)
      }
      return this.userCan(conventionAbility, user)
    }

    // Check for wildcard ability matches
    const wildcardAbility = findWildcardAbility(routeId)
    if (wildcardAbility !== null) {
      if (!user || !isAuthenticated) {
        return this.anonymousUserCan(wildcardAbility)
      }
      return this.userCan(wildcardAbility, user)
    }

    // If no permission mapping exists, allow access by default
    return true
  }

  /**
   * Update the configuration (useful for when config changes)
   */
  updateConfig(config: PermissionsConfig): void {
    this.config = config
  }

  /**
   * Update the feature flags (useful for when flags change)
   */
  updateFeatureFlags(featureFlags: FeatureFlags): void {
    this.featureFlags = featureFlags
  }

  /**
   * Expose feature flags.
   */
  getFeatureFlags(): FeatureFlags {
    return this.featureFlags
  }
}
