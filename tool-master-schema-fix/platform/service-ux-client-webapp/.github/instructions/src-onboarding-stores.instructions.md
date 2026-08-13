---
applyTo: "src-onboarding/stores/**/*Store.ts"
description: "Use when editing onboarding MobX stores. Follow AuthStore-style MobX patterns, keep stores observable-driven, and prefer promise chaining with explicit flag updates."
---
# src-onboarding Store Patterns

## Primary References

- Follow `.github/mobx.instructions.md` as the baseline MobX rule set.
- Example store flow:
  `requestSomething(): Promise<boolean> {`
  `  this.requestFlags.startLoading()`
  `  return this.environment.fetchClient`
  `    .post(getApiUrl('/api/...'), payload)`
  `    .then(() => { this.requestFlags.success(); return true })`
  `    .catch(error => { this.requestFlags.fail(getErrorMessage(error)); return false })`
  `}`
- Keep onboarding store changes aligned with existing store APIs before introducing new abstractions.

## Store Responsibilities

- Stores own async requests, request lifecycle flags, observable state, and computed UI-facing values.
- Components should observe store state instead of orchestrating request state locally.
- Keep derived UI state in computed getters when it is reused or meaningful to the flow.
- Prefer keeping side effects inside store methods rather than spreading them across handlers and components.

## Async Style

- Prefer promise chaining with `.then()`, `.catch()`, and `.finally()` where that is already the established store pattern.
- Avoid switching individual onboarding stores to `async` and `await` unless the file already uses that style consistently.
- Update flags explicitly around request flows so loading, success, and error states remain observable and predictable.

## State Shape

- Keep observable state minimal and explicit.
- Prefer `observable.xxx(...)` state holders for onboarding store internals instead of `@observable` field decorators.
- Use the narrowest observable helper that matches the value shape, such as `observable.box(...)` for scalar or replaceable values.
- Expose observable state through computed getters when the underlying field should stay private.
- Prefer `FlagsStore` for request state instead of ad hoc booleans.
- Prefer `FormStore` for onboarding form state instead of component-local form state when the form participates in the flow.

## Store Structure

- Keep the store layout consistent with onboarding examples:
  constructor
  public methods
  actions
  computed
  private methods
- Use clear section comments when a store grows beyond a few methods.
- Keep public methods imperative and flow-oriented.

## Collaboration With Handlers

- Handlers may trigger store methods, but stores remain the source of truth.
- Do not move observable updates into handlers.
- Let handlers coordinate, and let stores mutate observable state.

## Practical Guidance

- When adding new onboarding behavior, first ask whether it belongs in an existing store before creating a new one.
- Reuse existing flag stores, form stores, and API helper patterns before introducing custom state containers.
- Optimize for clarity and consistency with onboarding flows over generic MobX patterns.
