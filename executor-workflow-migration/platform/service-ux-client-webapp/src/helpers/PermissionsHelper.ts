import type { UserDomain } from '@/library-common-resources/validators/domains/User'
import { USER_ROLES } from '@/src/constants/UserRoles'
import type { ValidRoutePath } from '@/src/types/router'

export enum Ability {
  VIEW_CLAIM_FLOW,
  EXPORT_DASHBOARD_PDF,
  VIEW_EHR_CONNECTION,
  VIEW_ONBOARDING, // enabled for admins only - this is for the onboarding feature
  VIEW_HEALTH_STATUS,
  ENABLE_EHR_NOTE_UPLOAD,
  EXPERIMENTAL_FEATURES,
  VIEW_AI_AGENT_LOGS, // shows/hides the AI Agent Logs link in Claim Details
  VIEW_HELP_LINK, // shows/hides the help link in the main navigation
  VIEW_LOGIN_DOCUMENTATION, // shows/hides the login 'View Documentation' link
  VIEW_CONFIG_SECURITY_SETTINGS, // shows/hides the security settings page
  VIEW_CONFIG_DATASTORE_CONNECTION, // shows/hides the datastore connection page
  VIEW_TRUE_PAY, // shows/hides True Pay route and subroutes
  VIEW_TRUE_PAY_SERVICE_LIST, // shows/hides the Service List tab in True Pay
  VIEW_TRUE_PAY_CONTRACTS, // shows/hides the Contracts tab in True Pay
  VIEW_TRUE_PAY_PAYERS, // shows/hides the Payers tab in True Pay
  VIEW_TRUE_PAY_CONTRACTS_CREATE // shows/hides the Create Contract page in True Pay
}

const ANONYMOUS_USER_ABILITIES: Ability[] = [Ability.VIEW_LOGIN_DOCUMENTATION]

/**
 * Route permission configuration for routes that require specific abilities
 * This allows for explicit mapping when the convention doesn't apply
 */
export const routePermissions: Partial<Record<ValidRoutePath, Ability>> = {
  //'/foobar-baz': Ability.SOME_OTHER_ABILITY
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
 * Converts a pathname to the corresponding ability based on naming convention
 * /path-name -> Ability.VIEW_PATH_NAME
 * @param pathname - The route pathname (e.g., '/claim-flow')
 * @returns The corresponding ability key or null if no mapping exists
 */
export const pathnameToAbility = (pathname: string): Ability | null => {
  // Remove leading slash and convert any non-alphanumeric character to underscore, then uppercase
  const cleanPath = pathname
    .replace(/^\//, '')
    .replace(/[^a-zA-Z0-9]/g, '_')
    .toUpperCase()

  // Create the ability key following the convention: VIEW_{PATH_NAME}
  const abilityKey = `VIEW_${cleanPath}`
  // Check if this ability exists in the enum keys
  const result = Object.keys(Ability).includes(abilityKey)
    ? Ability[abilityKey as keyof typeof Ability]
    : null
  return result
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
      case Ability.VIEW_HEALTH_STATUS:
        return false
      case Ability.VIEW_ONBOARDING:
        return (
          this.userHasRole(user, USER_ROLES.ADMIN) &&
          this.isFeatureFlagEnabled('releaseUxAi4380InitialUserOnboardingSaas')
        )
      case Ability.VIEW_CONFIG_DATASTORE_CONNECTION:
        return this.userHasRole(user, USER_ROLES.ADMIN)
      case Ability.VIEW_CLAIM_FLOW:
        return this.isFeatureFlagEnabled('releaseUxAi5377ClaimFlow')
      case Ability.EXPORT_DASHBOARD_PDF:
        return this.isFeatureFlagEnabled('releaseUxAi3957ExportDashboardPdf')
      case Ability.VIEW_EHR_CONNECTION:
        return this.isFeatureFlagEnabled('releaseUxAi4019EhrConnection')
      case Ability.ENABLE_EHR_NOTE_UPLOAD:
        return this.isFeatureFlagEnabled('releaseUxAi5457ClaimNote')
      case Ability.EXPERIMENTAL_FEATURES:
        return this.isFeatureFlagEnabled('experimentalFeatures')
      case Ability.VIEW_LOGIN_DOCUMENTATION:
        return this.isFeatureFlagEnabled('releaseUxAi570LoginDocumentation')
      case Ability.VIEW_AI_AGENT_LOGS:
        return this.isFeatureFlagEnabled('releaseUxAi5953AiAgentLogs')
      case Ability.VIEW_HELP_LINK:
        return false
      case Ability.VIEW_CONFIG_SECURITY_SETTINGS:
        return this.isFeatureFlagEnabled('releaseUxAi2184SecuritySettings')
      case Ability.VIEW_TRUE_PAY:
      case Ability.VIEW_TRUE_PAY_CONTRACTS:
      case Ability.VIEW_TRUE_PAY_CONTRACTS_CREATE:
        return this.isFeatureFlagEnabled('releaseUxAi8170ShowTruePay')
      case Ability.VIEW_TRUE_PAY_SERVICE_LIST:
      case Ability.VIEW_TRUE_PAY_PAYERS:
        return false
      default: {
        // do exhaustive checking
        const _exhaustiveCheck: never = ability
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
      case Ability.VIEW_LOGIN_DOCUMENTATION:
        return this.isFeatureFlagEnabled('releaseUxAi570LoginDocumentation')
      default:
        return false
    }
  }

  /**
   * Check if a user can access a specific route by pathname
   * Function overloads for type safety while maintaining flexibility
   */
  userCanAccessRoute(
    user: UserDomain.UserAccount | null,
    isAuthenticated: boolean,
    pathname: string
  ): boolean {
    // First check explicit route permissions (only works for valid routes)
    const explicitAbility = (routePermissions as Record<string, Ability>)[
      pathname
    ]
    if (explicitAbility) {
      if (!user || !isAuthenticated) {
        return this.anonymousUserCan(explicitAbility)
      }
      return this.userCan(explicitAbility, user)
    }

    // Fall back to convention-based mapping
    const conventionAbility = pathnameToAbility(pathname)
    if (conventionAbility !== null) {
      if (!user || !isAuthenticated) {
        return this.anonymousUserCan(conventionAbility)
      }
      return this.userCan(conventionAbility, user)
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
