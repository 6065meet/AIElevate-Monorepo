# Permissions System Documentation

This document explains the permissions system used in the Revenue Recovery client-facing web app, specifically the UserStore-based permissions system and its associated components.

## Overview

The permissions system controls access to different features and routes within the application. It integrates with:
- **LaunchDarkly feature flags** for feature toggles
- **User roles** for role-based access control
- **Environment configuration** for development/testing overrides

## Core Components

### UserStore-based Permissions

The permissions system is now integrated into the UserStore, providing permission checking functionality through the MobX store system. This eliminates the need for a separate permissions hook and centralizes permission logic.

#### Key Functions

- **`currentUserCan(ability: Ability)`** - Check if the current authenticated user has a specific ability
- **`userCan(ability: Ability, user: User)`** - Check if a specific user has an ability
- **`anonymousUserCan(ability: Ability)`** - Check permissions for unauthenticated users
- **`currentUserCanAccessRoute(pathname: string)`** - Check if current user can access a specific route
- **`pathnameToAbility(pathname: string)`** - Convert route pathname to corresponding ability

### Ability Enum

Defines all available abilities in the system:

```typescript
export enum Ability {
  VIEW_CLAIM_FLOW,
  EXPORT_DASHBOARD_PDF,
  VIEW_EHR_CONNECTIONS,
  VIEW_ONBOARDING
}
```

## Naming Conventions

### Automatic Route-to-Ability Mapping

The system uses a naming convention to automatically map route pathnames to abilities:

**Convention**: `/path-name` → `Ability.VIEW_PATH_NAME`

#### Examples:
- `/claim-flow` → `Ability.VIEW_CLAIM_FLOW`
- `/ehr-connection` → `Ability.VIEW_EHR_CONNECTION`
- `/onboarding` → `Ability.VIEW_ONBOARDING`

#### Implementation Details:
1. Remove leading slash from pathname
2. Convert kebab-case to snake_case (replace `-` with `_`)
3. Convert to uppercase
4. Prefix with `VIEW_`
5. Check if the resulting key exists in the `Ability` enum

### Adding New Abilities

To add a new ability that follows the convention:

1. **Add to Ability enum**:
   ```typescript
   export enum Ability {
     // existing abilities...
     VIEW_MY_NEW_FEATURE = 4 // follows VIEW_{FEATURE_NAME} pattern
   }
   ```

2. **Add permission logic in `userCan` function**:
   ```typescript
   case Ability.VIEW_MY_NEW_FEATURE:
     return isFeatureFlagEnabled('releaseUxMyNewFeature')
   ```

3. **Route automatically maps**: `/my-new-feature` will automatically map to `VIEW_MY_NEW_FEATURE`

### Explicit Route Permissions

For routes that don't follow the naming convention, use the `routePermissions` object:

```typescript
export const routePermissions: Partial<Record<ValidRoutePath, Ability>> = {
  '/special-route': Ability.SOME_EXISTING_ABILITY,
  '/custom-path': Ability.VIEW_DIFFERENT_FEATURE
}
```

## Permission Checking Logic

### Feature Flag Integration

The system checks permissions in this order:

1. **Environment overrides**:
   - `FORCE_FEATURES_DISABLED` - Force disable specific features
   - `FORCE_FEATURES_ENABLED` - Force enable specific features
   - `SHOW_ALL_NOT_IMPLEMENTED` - Show all features (development mode)

2. **LaunchDarkly feature flags**: Check the actual feature flag value

3. **Role-based checks**: Additional role requirements (e.g., admin-only features)

### Example Permission Check

```typescript
case Ability.VIEW_ONBOARDING:
  return (
    environment.config.DEV === true &&
    user.roles?.includes('role_admin') === true
  )
```

This ability requires:
- Development environment (`DEV === true`)
- User must have `role_admin` role

## Usage Examples

### Basic Permission Check

```typescript
import { useStores } from '@/src/hooks/useStores'
import { Ability } from '@/src/helpers/PermissionsHelper'

const { userStore } = useStores()

// Check if user can view claim flow
if (userStore.currentUserCan(Ability.VIEW_CLAIM_FLOW)) {
  // Show claim flow UI
}
```

### Route Access Check

```typescript
import { useStores } from '@/src/hooks/useStores'

const { userStore } = useStores()

// Check if user can access a specific route
if (userStore.currentUserCanAccessRoute('/onboarding')) {
  // Allow navigation to onboarding
}
```

### Component Conditional Rendering

```typescript
import { useStores } from '@/src/hooks/useStores'
import { Ability } from '@/src/helpers/PermissionsHelper'

const { userStore } = useStores()

return (
  <div>
    {userStore.currentUserCan(Ability.EXPORT_DASHBOARD_PDF) && (
      <ExportButton />
    )}
  </div>
)
```

## Best Practices

### 1. Follow Naming Convention
- Use kebab-case for route paths: `/my-feature`
- Use SCREAMING_SNAKE_CASE for abilities: `VIEW_MY_FEATURE`
- Always prefix abilities with `VIEW_` for consistency

### 2. Feature Flag Naming
- Use descriptive feature flag names: `releaseUxAi5377ClaimFlow`
- Include ticket number when relevant: `releaseUxAi3957ExportDashboardPdf`

### 3. Environment Configuration
- Use `SHOW_ALL_NOT_IMPLEMENTED` for development to see all features
- Use `FORCE_FEATURES_ENABLED`/`FORCE_FEATURES_DISABLED` for testing specific scenarios

### 4. Route Protection
- Always check permissions before rendering protected components
- Use `currentUserCanAccessRoute` for navigation guards
- Provide fallback UI for users without permissions

## Environment Configuration

The following environment variables affect the permissions system:

- **`DEV`**: Enables development-only features
- **`SHOW_ALL_NOT_IMPLEMENTED`**: Shows all features regardless of permissions (development)
- **`FORCE_FEATURES_ENABLED`**: Array of feature flags to force enable
- **`FORCE_FEATURES_DISABLED`**: Array of feature flags to force disable

## Integration with LaunchDarkly

Feature flags are retrieved using the `useFlags` hook from `launchdarkly-react-client-sdk`. The system automatically checks these flags when determining permissions.

## Anonymous Users

Currently, anonymous users have no permissions (`anonymousUserCan` always returns `false`). This can be modified in the future to support guest access to certain features.

## Troubleshooting

### Route Not Mapping to Ability
1. Check if the ability exists in the `Ability` enum
2. Verify the naming convention is followed correctly
3. Consider adding an explicit mapping in `routePermissions`

### Permission Always Denied
1. Check LaunchDarkly feature flag status
2. Verify user has required roles
3. Check environment configuration overrides
4. Ensure user is authenticated if required

### Adding Debug Information
The `pathnameToAbility` function can be used to debug route-to-ability mapping:

```typescript
import { pathnameToAbility } from '@/src/helpers/PermissionsHelper'
console.log('Route /my-feature maps to:', pathnameToAbility('/my-feature'))
```
