# Testing Store Spy Strategy (Opt-In)

## Context

Today, `TestEnvironment` already exposes proxy-backed spies for core dependencies (`restService`, `featureFlagsRestService`, `router`, `i18n`, `localStorage`, etc.).

A possible extension is to make store methods spyable in the same style.

## Decision

Do **not** wrap all stores with `createProxyWithSpies` by default.

Use an **opt-in** strategy for store spying in tests.

## Why Not Global Store Proxies

- Can introduce subtle behavior differences with MobX state/action/computed internals.
- Adds test overhead and complexity even when store spying is not needed.
- Makes test intent less explicit for simple behavior tests.

## Recommended Approach

Keep dependency spies as the default (`environment.spies.*`) and add targeted APIs for store spying when needed.

### Candidate API Shape

```ts
// Example ideas (not implemented yet)
const testContext = createTestContext()

const stores = testContext.createStores()

// Option A: one-off method spy
const flagSpy = testContext.spyStoreMethod('rbacStore', 'isFeatureFlagEnabled')
flagSpy.mockReturnValue(true)

// Option B: explicit opt-in proxied stores
const { stores, storeSpies } = testContext.createStoresWithSpies({
  include: ['rbacStore', 'claimFlowStore']
})
storeSpies.rbacStore.spyFor('isFeatureFlagEnabled').mockReturnValue(true)
```

## Testing Guidance

- Prefer asserting UI behavior and route transitions first.
- Use `environment.spies.*` for network, feature flags, router, and storage behavior.
- Use store method spying only when no environment-level seam exists.
- Keep store spying opt-in and test-local.

## Rollout Plan

1. Keep current pattern as baseline (no breaking change).
2. Prototype one opt-in API in `createTestContext`.
3. Migrate a small number of tests that currently need direct store method spying.
4. Evaluate reliability and readability before wider adoption.

## Success Criteria

- Fewer ad-hoc `vi.mock(...)` usages.
- No regression in test determinism or MobX behavior.
- Improved readability for the tests that need store method overrides.
