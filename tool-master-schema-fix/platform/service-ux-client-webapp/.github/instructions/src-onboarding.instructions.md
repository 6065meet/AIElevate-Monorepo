---
applyTo: "src-onboarding/**/*.{ts,tsx}"
description: "Use when working in src-onboarding. Follow onboarding component style, MobX-first store patterns, and imperative handler conventions with promise chaining instead of async handlers."
---
# src-onboarding Patterns

## Components

- Prefer `export const Component = observer(() => { ... })` for observer-wrapped components.
- Example:
	`export const AuthPage = observer(() => { return <Section /> })`
- Do not add explicit `React.ReactElement` return types to observer component callbacks when inference is clear.
- Keep components focused on rendering and simple view composition.
- Push state transitions, async work, and derived behavior into stores or dedicated handlers.
- Prefer existing onboarding atoms before raw HTML wrappers when a matching atom already exists.
- When a semantic wrapper is needed repeatedly in onboarding, use or extend a small atom such as `Section`, `ContainerFlex`, `LoaderContainer`, or `OnboardingCard`.
- Favor readable composition over inline branching; use small wrappers like `LoaderContainer` for loading and error rendering.

## MobX Stores

- Follow `.github/mobx.instructions.md` for store structure and decorator rules.
- Example:
	`fetchUserProfile(): Promise<void> {`
	`  this.profileFlags.startLoading()`
	`  return this.environment.fetchClient`
	`    .get(getApiUrl('/api/...'))`
	`    .then(response => { this.profileFlags.success() })`
	`    .catch(error => { this.profileFlags.fail(getErrorMessage(error)) })`
	`}`
- Keep stores MobX-first: observables and computed values should drive UI state, with observer components reacting to those changes.
- Prefer promise chaining with `.then()` and `.catch()` in onboarding stores where that pattern is already established.
- Keep side effects and request lifecycle flags in stores rather than components.
- Let store flags and observable state drive UI updates instead of local component orchestration when possible.

## Handlers

- Example:
	`export const handleSendClick = (store: SomeStore) =>`
	`  action(() => store.requestSomething())`
- Handlers should stay small, imperative, and non-async at the top level.
- Prefer MobX `action(...)` wrappers plus promise chaining over `async` event handlers.
- Avoid `void` on handler-triggered promise calls unless it is specifically needed for type or lint reasons.
- Let stores own the actual async operations and observable updates; handlers should coordinate calls, not own state.
- Components should call handlers and observe store state changes rather than manually synchronizing UI state after requests.

## Style Summary

- Keep onboarding code simple, explicit, and rendering-focused.
- Reuse the patterns already present in `src-onboarding` before introducing new abstractions.
- Prefer consistency with existing onboarding stores, handlers, and atoms over generic app-wide patterns.
