# Testing Profile Endpoint Behavior

The `/users/profile` endpoint in the fake API supports simulation of various error conditions for testing purposes.

## Configuration

Edit the `PROFILE_SIMULATION_CONFIG` object at the top of the profile endpoint handler in `fake/api.mjs`:

```javascript
const PROFILE_SIMULATION_CONFIG = {
  // Set to > 0 to simulate 401 errors every N requests (0 = disabled)
  simulateUnauthorizedEveryNRequests: 0,
  // Set to > 0 to simulate no_access role every N requests (0 = disabled)
  simulateNoAccessRoleEveryNRequests: 0
}
```

## Test Scenarios

### Test Automatic Logout on Unauthorized

To test that the application properly handles 401 Unauthorized responses and shows the login screen:

```javascript
const PROFILE_SIMULATION_CONFIG = {
  simulateUnauthorizedEveryNRequests: 5, // Simulate 401 every 5th request
  simulateNoAccessRoleEveryNRequests: 0
}
```

With this configuration:
- The profile endpoint will return a 401 error every 5th request
- The application should redirect to the login screen
- User should be logged out

### Test Automatic Logout on no_access Role

To test that the application automatically logs out users when they receive the `role_no_access` role:

```javascript
const PROFILE_SIMULATION_CONFIG = {
  simulateUnauthorizedEveryNRequests: 0,
  simulateNoAccessRoleEveryNRequests: 3 // Assign no_access role every 3rd request
}
```

With this configuration:
- Every 3rd profile request will return a user with `roles: ['role_no_access']`
- The UserStore will detect this role change via MobX reaction
- **Auto-login will be disabled** to prevent infinite redirect loops (important for Microsoft/Entra auto-login)
- The user will be automatically logged out
- The application will redirect to `/login?error=access_denied`
- The login page will display an "Access Denied" error message explaining why the user was logged out

### Combined Testing

You can test both scenarios together:

```javascript
const PROFILE_SIMULATION_CONFIG = {
  simulateUnauthorizedEveryNRequests: 10,
  simulateNoAccessRoleEveryNRequests: 7
}
```

## Implementation Details

### How it Works

1. **Profile Polling**: The application polls `/users/profile` every 10 seconds (default) via `useGetUserProfileQuery`

2. **Role Detection**: The `UserStore` has a MobX reaction that watches for changes to user roles:
   ```typescript
   reaction(
     () => this.$user?.roles,
     (roles) => {
       if (roles?.includes(USER_ROLES.NO_ACCESS)) {
         // Disable auto-login to prevent infinite loop
         this.setIsAutoLoginDisabled(true)
         // Logout and redirect to login page with error
         this.logout()
           .then(() => {
             window.location.href = '/login?error=access_denied'
           })
           .catch((error) => {
             console.error('Logout failed during no_access auto-logout:', error)
             window.location.href = '/login?error=access_denied'
           })
       }
     }
   )
   ```

3. **Automatic Logout**: When `role_no_access` is detected, the store automatically:
   - Disables auto-login (prevents infinite redirect loops with Microsoft auto-login)
   - Calls `logout()` which:
     - Calls the logout endpoint
     - Clears user data from localStorage
     - Sets user to null
   - Redirects to `/login?error=access_denied`
   - The login page displays an error message to the user explaining the access denial

### Benefits Over Random Approach

The previous implementation used `Math.random() < 0.1` (10% chance) which had several problems:
- Unpredictable timing made testing difficult
- Could not be easily disabled or configured
- Made debugging frustrating due to random occurrences

The new approach:
- ✅ Deterministic behavior (every N requests)
- ✅ Easily configurable and disable-able (set to 0)
- ✅ Better for testing and debugging
- ✅ Follows best practices by centralizing configuration
- ✅ Clearly documented behavior

## Disabling Test Simulations

For normal development, keep both values at 0:

```javascript
const PROFILE_SIMULATION_CONFIG = {
  simulateUnauthorizedEveryNRequests: 0, // Disabled
  simulateNoAccessRoleEveryNRequests: 0  // Disabled
}
```

## Related Files

- **Fake API**: `fake/api.mjs` - Profile endpoint implementation
- **User Store**: `src/stores/UserStore.ts` - Role detection and auto-logout
- **Profile Query**: `src/queries/useGetUserProfileQuery.ts` - Profile polling
- **Tests**: `src/stores/__tests__/UserStore.noAccessRole.test.ts` - Unit tests
