# Permissions System Documentation

This document explains the permissions system used in the Revenue Recovery client-facing web app, specifically the UserStore-based permissions system and its associated components.

> **Note**: The permissions system now uses string literals with a `viewRoute:` prefix for route-based abilities (e.g., `'viewRoute:/claim-flow'`) instead of enum values. Abilities are defined in a single `ALL_ABILITIES` array with the type automatically derived from it.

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
- **`findWildcardAbility(pathname: string)`** - Find a wildcard ability that matches the pathname

### Ability Type

Defines all available abilities in the system. Abilities are now defined as string literals with two formats:

1. **Simple format**: For non-route abilities (e.g., `'EXPORT_DASHBOARD_PDF'`)
2. **Route format**: For route-specific abilities (e.g., `'viewRoute:/ehr-connection'`)

```typescript
export const ALL_ABILITIES = [
  'viewRoute:/claim-flow',
  'EXPORT_DASHBOARD_PDF',
  'viewRoute:/ehr-connection',
  'viewRoute:/ehr-connection/*' // wildcard - matches all /ehr-connection/* subroutes
] as const

export type Ability = (typeof ALL_ABILITIES)[number]
```

## Naming Conventions

### Route ID Format (New)

The recommended format for route abilities uses TanStack Router's route IDs directly:

**Convention**: `viewRoute:/path-name` or `viewRoute:/path/to/route`

#### Examples:
- `/claim-flow` → `viewRoute:/claim-flow`
- `/ehr-connection` → `viewRoute:/ehr-connection`
- `/true-pay/contracts/create` → `viewRoute:/true-pay/contracts/create`
- `/ehr-connection/organization/123/edit` → covered by `viewRoute:/ehr-connection/*` wildcard

#### Benefits:
- **Direct mapping**: Route IDs match TanStack Router file structure exactly
- **No conversion needed**: Pathname maps directly to ability without transformation
- **Type safety**: Maintains full TypeScript type inference
- **Clarity**: Clear that these are route-based permissions

### Adding New Route Abilities

To add a new route ability:

1. **Add to ALL_ABILITIES array**:
   ```typescript
   export const ALL_ABILITIES = [
     // existing abilities...
     'viewRoute:/my-new-feature', // route ability - directly matches /my-new-feature
     'viewRoute:/my-new-feature/settings' // nested route - matches /my-new-feature/settings
   ] as const
   ```

2. **Add permission logic in `userCan` function**:
   ```typescript
   case 'viewRoute:/my-new-feature':
     return isFeatureFlagEnabled('releaseUxMyNewFeature')
   ```

3. **Route automatically maps**: `/my-new-feature` will automatically map to `viewRoute:/my-new-feature`

### Non-Route Abilities

For abilities that aren't tied to specific routes, use simple string format:

```typescript
export const ALL_ABILITIES = [
  'EXPORT_DASHBOARD_PDF', // not a route - feature ability
  'ENABLE_EHR_NOTE_UPLOAD', // not a route - feature ability
  'ACTIVATE_NEW_MICROSOFT_ACCOUNT' // not a route - global setting
] as const
```

### Explicit Route Permissions (Rarely Needed)

The `routePermissions` object allows overriding the automatic mapping for special cases:

```typescript
export const routePermissions: Partial<Record<ValidRoutePath, Ability>> = {
  '/special-route': 'SOME_OTHER_ABILITY' // map this route to a different ability
}
```

**Note**: With the viewRoute format, explicit mappings are rarely needed since the pathname matches the ability directly.

### Wildcard Abilities

For features with multiple related routes, you can use wildcard abilities to avoid defining permissions for every sub-route. Wildcard abilities contain `*` which matches any sequence of characters at that position.

#### Wildcard Pattern

**Format**: `viewRoute:/base-path/*` - Matches all subroutes under `/base-path/`

#### Examples:
- `viewRoute:/ehr-connection/*` matches:
  - `/ehr-connection/organization` ✓
  - `/ehr-connection/organization/123` ✓
  - `/ehr-connection/organization/123/edit` ✓
  - `/ehr-connection/create` ✓
  - **BUT NOT** `/ehr-connection` (exact match - use `viewRoute:/ehr-connection` for that)

- `viewRoute:/true-pay/*` matches:
  - `/true-pay/contracts` ✓
  - `/true-pay/contracts/123` ✓
  - `/true-pay/service-list` ✓
  - **BUT NOT** `/true-pay` (exact match - use `viewRoute:/true-pay` for that)

- `viewRoute:/config/*/settings` could match:
  - `/config/user/settings` ✓
  - `/config/admin/settings` ✓
  - `/config/organization/settings` ✓

#### Important Notes:
- **Wildcard `/*` requires at least one more segment**: The pattern `viewRoute:/base/*` will NOT match `/base`, only `/base/something`
- **For exact + wildcard**: Define both abilities if you need to match the base path AND its subroutes:
  ```typescript
  'viewRoute:/ehr-connection',     // matches /ehr-connection exactly
  'viewRoute:/ehr-connection/*'    // matches all /ehr-connection/* subroutes
  ```

#### Adding a Wildcard Ability

1. **Add to ALL_ABILITIES array with `*` wildcard**:
   ```typescript
   export const ALL_ABILITIES = [
     'viewRoute:/claim-flow',
     'viewRoute:/ehr-connection/*', // matches all /ehr-connection/* subroutes
     // ... other abilities
   ] as const
   ```

2. **Add permission logic in `userCan` function**:
   ```typescript
   case 'viewRoute:/ehr-connection/*':
     return isFeatureFlagEnabled('releaseUxAi4019EhrConnection')
   ```

3. **All matching routes automatically protected**: Any route matching the wildcard pattern will require this permission.

#### Route Matching Priority

The system checks permissions in the following order:
1. **Explicit route permissions** - Defined in `routePermissions` object
2. **Convention-based mapping** - Exact pathname match (e.g., `/claim-flow` → `viewRoute:/claim-flow`)
3. **Wildcard abilities** - Pattern match using `*` (e.g., `/ehr-connection/foo` → `viewRoute:/ehr-connection/*`)
4. **Default allow** - If no mapping exists, access is allowed

This priority ensures you can override wildcard behavior for specific routes when needed.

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
case 'viewRoute:/onboarding':
  return (
    this.userHasRole(user, USER_ROLES.ADMIN) &&
    this.isFeatureFlagEnabled('releaseUxAi4380InitialUserOnboardingSaas')
  )
```

This ability requires:
- User must have `ADMIN` role
- Feature flag `releaseUxAi4380InitialUserOnboardingSaas` must be enabled

## Usage Examples

### Basic Permission Check

```typescript
import { useStores } from '@/src/hooks/useStores'

const { userStore } = useStores()

// Check if user can view claim flow
if (userStore.currentUserCan('viewRoute:/claim-flow')) {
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

const { userStore } = useStores()

return (
  <div>
    {userStore.currentUserCan('EXPORT_DASHBOARD_PDF') && (
      <ExportButton />
    )}
  </div>
)
```

## Best Practices

### 1. Follow Naming Convention
- Use kebab-case for route paths: `/my-feature`
- For route abilities, use: `viewRoute:/my-feature` (matches route path exactly)
- For non-route abilities, use SCREAMING_SNAKE_CASE: `EXPORT_DASHBOARD_PDF`
- Use wildcard patterns to cover multiple related routes: `viewRoute:/feature/*`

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

Anonymous users have limited permissions. Currently, only `VIEW_LOGIN_DOCUMENTATION` is available to anonymous users. Additional abilities can be added to the `ANONYMOUS_USER_ABILITIES` array to support guest access to certain features.

## Troubleshooting

### Route Not Mapping to Ability
1. Check if the ability exists in the `ALL_ABILITIES` array
2. Verify the route format matches: `viewRoute:/your-route-path`
3. Consider adding an explicit mapping in `routePermissions`
4. Check if a wildcard ability could be used instead of individual abilities (e.g., `viewRoute:/feature/*`)

### Permission Always Denied
1. Check LaunchDarkly feature flag status
2. Verify user has required roles
3. Check environment configuration overrides
4. Ensure user is authenticated if required

### Wildcard Not Matching Routes
1. Verify the ability contains `*` at the appropriate position (e.g., `viewRoute:/feature/*`)
2. Ensure the wildcard pattern matches your intended routes
3. Remember that `/*` requires at least one more path segment (won't match the base path itself)
4. Test your wildcard pattern - `*` matches any sequence of characters after the position
5. Check if you need both exact and wildcard abilities (e.g., `viewRoute:/feature` AND `viewRoute:/feature/*`)

### Adding Debug Information
Debug functions can be used to troubleshoot route-to-ability mapping:

```typescript
import { pathnameToAbility, findWildcardAbility } from '@/src/helpers/PermissionsHelper'

// Check exact convention-based mapping
console.log('Route /my-feature maps to:', pathnameToAbility('/my-feature'))

// Check wildcard ability matching
console.log('Wildcard match for /ehr-connection/foo:', findWildcardAbility('/ehr-connection/foo'))
```
