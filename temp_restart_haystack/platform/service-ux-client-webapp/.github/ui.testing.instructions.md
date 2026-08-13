---
applyTo: "**/*.test.tsx"
---

# UI Testing Guidelines

## Purpose

Use this guide for UI-level tests (components, routes, and hook-driven UI behavior).
Prefer behavior-driven tests with real providers and test environment stores instead of brittle module-level mocks.
`TestEnvironment` and `testContext` already expose proxy-backed spies for isolation, so custom `vi` spies/mocks should be rare.

## Standard Setup

### Required baseline
- Create `testContext` once per `describe`: `const testContext = createTestContext()`
- Reset test state in `beforeEach`: `testContext.restoreAll()`
- Use fresh stores/environment per test or per `beforeEach`
- Clear browser state when relevant (`localStorage.clear()`)

### Preferred render patterns
- For simple component tests, use `wrapper` from `@/src/test/TestWrapper`
- For route-aware tests, render with real router context (`createRouter`, `createMemoryHistory`, `RouterContextProvider`)
- For store-aware tests, use `ContextStores.Provider` with `stores.rootStore`
- For query hooks/components, include `QueryClientProvider` with the test environment query client

## Mocking Strategy (Important)

### Prefer these
- `environment.spies.restService.spyFor('method')` for API behavior
- `environment.spies.localStorage.spyFor('getItem' | 'setItem')` for persistence behavior
- `environment.spies.featureFlagsRestService.spyFor(...)` and other environment proxy spies for behavior toggles
- `environment.spies.router.spyFor(...)`, `environment.spies.i18n.spyFor(...)`, and other built-in proxy spies when needed
- `axiosMockAdapter` baseline mocks in `beforeEach` for bootstrapping endpoints

### Avoid these unless unavoidable
- `vi.mock(...)` for app modules like store hooks, i18n hooks, router hooks
- `vi.spyOn(...)` for app/store/router methods when proxy spies are available
- `importOriginal` mock hacks
- Spying on ESM namespace exports that are not configurable (for example router hook exports)

If navigation must be asserted, use a real in-memory router and assert final location/state.
If you absolutely need custom spying, use `testContext.getMocker()` as a last-resort fallback.

## Assertions: What to Verify

- User-visible behavior first (rendered text, enabled/disabled states, button interactions)
- Then side effects (service calls, localStorage keys, route transitions)
- Include at least one negative path when behavior has a guard or feature-flag condition
- Use `waitFor` for async transitions and avoid arbitrary timeouts

## Route Test Pattern

For route components:
- Build a minimal route tree with only required routes
- Start from `initialEntries` for the route under test
- Assert destination with `router.state.location.pathname`

This is more reliable than mocking `useNavigate`.

## Stability Rules

- Keep tests deterministic and isolated
- One behavior focus per test
- Mock only what the test needs
- Prefer proxy spies over direct `vi` mocking APIs
- Do not assert internal implementation details when user-facing outcomes can be asserted
- Use stable selectors (`getByRole`, labels, explicit test selectors) over brittle DOM structure queries

## Anti-Patterns

❌ Shared stores across tests
❌ Late mocks (after store/component setup)
❌ Global module mocks for hooks when test environment/store spies can cover it
❌ Defaulting to `vi.spyOn`/`vi.mock` when an environment proxy spy exists
❌ ESM hook export spying for navigation
❌ Over-asserting call counts for non-critical internals

## Minimal Example

```typescript
import { QueryClientProvider } from '@tanstack/react-query'
import {
  RouterContextProvider,
  createMemoryHistory,
  createRootRoute,
  createRoute,
  createRouter
} from '@tanstack/react-router'
import { render, waitFor } from '@testing-library/react'
import { beforeEach, describe, expect, it } from 'vitest'
import ContextStores from '@/src/contexts/ContextStores'
import { createTestContext } from '@/src/test/createTestContext'

describe('MyRoute', () => {
  const testContext = createTestContext()

  beforeEach(() => {
    testContext.restoreAll()
    localStorage.clear()
  })

  it('navigates after successful action', async () => {
    const stores = testContext.createStores()
    const environment = stores.rootStore.environment

    environment.spies.axiosMockAdapter.onGet('/api/organizations').reply(200, [])
    environment.spies.axiosMockAdapter
      .onGet('/api/user/profile')
      .reply(200, { id: 1, name: 'Test User' })
    environment.spies.axiosMockAdapter.onAny().reply(404, { error: 'Not mocked' })

    const apiSpy = environment.spies.restService.spyFor('postInternalLogin')
    apiSpy.mockResolvedValue({ success: true, message: 'ok' })

    const rootRoute = createRootRoute()
    const sourceRoute = createRoute({
      getParentRoute: () => rootRoute,
      path: '/source',
      component: () => null
    })
    const destinationRoute = createRoute({
      getParentRoute: () => rootRoute,
      path: '/destination',
      component: () => null
    })

    const router = createRouter({
      routeTree: rootRoute.addChildren([sourceRoute, destinationRoute]),
      history: createMemoryHistory({ initialEntries: ['/source'] })
    })

    render(
      <ContextStores.Provider value={stores.rootStore}>
        <QueryClientProvider client={environment.queryClient}>
          <RouterContextProvider router={router}>
            <MyRoute />
          </RouterContextProvider>
        </QueryClientProvider>
      </ContextStores.Provider>
    )

    await waitFor(() => {
      expect(router.state.location.pathname).toBe('/destination')
    })
  })
})
```
