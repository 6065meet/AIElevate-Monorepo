import { useFlags } from 'launchdarkly-react-client-sdk'
import type { UserDomain } from '@/library-common-resources/validators/domains/User'
import { USER_ROLES } from '@/src/constants/UserRoles'
import { useEnvironment } from '@/src/hooks/useStores'
import type { ValidRoutePath } from '@/src/types/router'
import { useAuth } from './useAuth'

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
  VIEW_CONFIG_DATASTORE_CONNECTION // shows/hides the datastore connection page
}
const ANONYMOUS_USER_ABILITIES: Ability[] = [Ability.VIEW_LOGIN_DOCUMENTATION]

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
 * Route permission configuration for routes that require specific abilities
 * This allows for explicit mapping when the convention doesn't apply
 */
export const routePermissions: Partial<Record<ValidRoutePath, Ability>> = {
  //'/foobar-baz': Ability.SOME_OTHER_ABILITY
  // Add more explicit mappings here as needed
}

export const usePermissions = () => {
  const featureFlags = useFlags()
  const environment = useEnvironment()
  const { user: currentUser, isAuthenticated: currentUserIsAuthenticated } =
    useAuth()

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

  const isFeatureFlagEnabled = (flag: KnownFeatureFlags) => {
    //check FORCE_FEATURES_DISABLED
    if (environment.config.FORCE_FEATURES_DISABLED.includes(flag)) return false
    //check FORCE_FEATURES_ENABLED
    if (environment.config.FORCE_FEATURES_ENABLED.includes(flag)) return true
    // check LaunchDarkly flags
    return featureFlags[flag] === true
  }

  const userCan = (ability: Ability, user: UserDomain.UserAccount) => {
    if (environment.config.SHOW_ALL_NOT_IMPLEMENTED) return true
    switch (ability) {
      case Ability.VIEW_HEALTH_STATUS:
        return false
      case Ability.VIEW_ONBOARDING:
        return (
          user.roles?.includes(USER_ROLES.ADMIN) === true &&
          isFeatureFlagEnabled('releaseUxAi4380InitialUserOnboardingSaas')
        )
      case Ability.VIEW_CONFIG_DATASTORE_CONNECTION:
        return user.roles?.includes('role_admin') === true
      case Ability.VIEW_CLAIM_FLOW:
        return isFeatureFlagEnabled('releaseUxAi5377ClaimFlow')
      case Ability.EXPORT_DASHBOARD_PDF:
        return isFeatureFlagEnabled('releaseUxAi3957ExportDashboardPdf')
      case Ability.VIEW_EHR_CONNECTION:
        return isFeatureFlagEnabled('releaseUxAi4019EhrConnection')
      case Ability.ENABLE_EHR_NOTE_UPLOAD:
        return isFeatureFlagEnabled('releaseUxAi5457ClaimNote')
      case Ability.EXPERIMENTAL_FEATURES:
        return isFeatureFlagEnabled('experimentalFeatures')
      case Ability.VIEW_LOGIN_DOCUMENTATION:
        return isFeatureFlagEnabled('releaseUxAi570LoginDocumentation')
      case Ability.VIEW_AI_AGENT_LOGS:
        return isFeatureFlagEnabled('releaseUxAi5953AiAgentLogs')
      case Ability.VIEW_HELP_LINK:
        return false
      case Ability.VIEW_CONFIG_SECURITY_SETTINGS:
        return isFeatureFlagEnabled('releaseUxAi2184SecuritySettings')
      default: {
        // do exhaustive checking
        const _exhaustiveCheck: never = ability
        return false
      }
    }
  }

  const anonymousUserCan = (ability: Ability) => {
    // always return false if this isn't an ability an anonymous user should ever have
    if (!ANONYMOUS_USER_ABILITIES.includes(ability)) return false
    // return true if special config setting SHOW_ALL_NOT_IMPLEMENTED is enabled
    if (environment.config.SHOW_ALL_NOT_IMPLEMENTED) return true
    // return true if specific anonymous user ability is enabled
    switch (ability) {
      case Ability.VIEW_LOGIN_DOCUMENTATION:
        return isFeatureFlagEnabled('releaseUxAi570LoginDocumentation')
      default:
        return false
    }
  }

  const currentUserCan = (permission: Ability) => {
    if (!currentUser || !currentUserIsAuthenticated)
      return anonymousUserCan(permission)
    return userCan(permission, currentUser)
  }

  // Function overloads for type safety while maintaining flexibility
  function currentUserCanAccessRoute(pathname: ValidRoutePath): boolean
  function currentUserCanAccessRoute(pathname: string): boolean
  function currentUserCanAccessRoute(pathname: string): boolean {
    // First check explicit route permissions (only works for valid routes)
    const explicitAbility = (routePermissions as Record<string, Ability>)[
      pathname
    ]
    if (explicitAbility) {
      return currentUserCan(explicitAbility)
    }

    // Fall back to convention-based mapping
    const conventionAbility = pathnameToAbility(pathname)
    if (conventionAbility !== null) {
      return currentUserCan(conventionAbility)
    }

    // If no permission mapping exists, allow access by default
    return true
  }

  return {
    userCan,
    currentUserCan,
    anonymousUserCan,
    currentUserCanAccessRoute,
    pathnameToAbility
  }
}
