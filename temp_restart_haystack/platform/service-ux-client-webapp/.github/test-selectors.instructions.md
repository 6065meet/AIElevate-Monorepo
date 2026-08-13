---
applyTo: "service-ux-client-webapp/**"
---

# Test Selectors

## Overview

We use a combination of `data-testid` and `data-testid-key` HTML attributes as test selectors. `data-testid` identifies the **type** of element (generic), while `data-testid-key` provides **data-specific granularity** (e.g. a record ID, a step name, or any value that uniquely identifies a particular instance among many of the same type).

---

## Where to store selector constants

All selector string constants live in:

```
library-nodejs-common/library-common-resources/src/testing/selectors/
```

This directory has three subdirectories:

- `components/` — selectors for shared design-system components (auto-generated via script; do **not** edit by hand)
- `pages/` — page-level selectors
- `webapp/` — selectors for components that live directly in `service-ux-client-webapp`

When adding selectors for a new webapp component, create (or update) the file:

```
library-nodejs-common/library-common-resources/src/testing/selectors/webapp/{ComponentName}.ts
```

Export your constants object from that file and re-export it from the `webapp/index.ts` barrel.

---

## `data-testid` vs `data-testid-key` rules

| Attribute | Purpose | Required? |
|-----------|---------|-----------|
| `data-testid` | Generic element type identifier | Yes — must always be present |
| `data-testid-key` | Data-specific or instance-specific value | Optional — but **only valid when `data-testid` is also set** |

`data-testid-key` is meaningless on its own. There must always be a `data-testid` on the same element if `data-testid-key` is present.

---

## Naming conventions

- Selector constants that represent a **`data-testid` value** use a plain name, e.g. `container`, `header`, `stepTitle`.
- Selector constants that represent a **`data-testid-key` value** (or a format string for one) must end in `Key` or `KeyFormat`, e.g. `emailSubjectFieldKey`, `stepTitleKeyFormat`.

```ts
// Good
export const EmailDigestDrawerSelectors = {
  emailSubjectFieldWrapper: 'email-digest-drawer--email-subject-field-wrapper', // data-testid
  emailSubjectFieldKey: 'email-digest-drawer--email-subject-field',             // data-testid-key
} as const
```

---

## Component props: `testId` and `testIdKey`

Most existing components expose two optional props for test selectors:

| Prop | Maps to | When to use |
|------|---------|-------------|
| `testIdKey` | `data-testid-key` | **Preferred.** Pass a key to add specificity to the generic `data-testid` the component already sets internally. |
| `testId` | `data-testid` | **Rarely used.** Overrides the component's built-in generic selector. Only needed when you want a completely custom `data-testid` instead of the default one. |

**New components** should follow the same pattern: accept both a `testId` override prop and a `testIdKey` prop, and apply them to the root element.

```tsx
// Example: internal component following the convention
const MutedParagraph = ({
  children,
  testId,
  testIdKey,
}: {
  children: React.ReactNode
  testId?: string
  testIdKey?: string
}) => (
  <p
    data-testid={testId ?? MutedParagraphSelectors.container}
    data-testid-key={testIdKey}
  >
    {children}
  </p>
)
```

---

## Raw HTML vs component usage

**Raw HTML nodes** (`<div>`, `<span>`, `<p>`, etc.) set the attributes directly:

```tsx
<div
  data-testid={MyComponentSelectors.container}
  data-testid-key={someId}
/>
```

**Shared/design-system components** should generally use the `testIdKey` prop instead, because the component already manages `data-testid` internally:

```tsx
// Preferred — component manages data-testid internally
<Paragraph testIdKey={SomeSelectors.mySpecificParagraphKey}>
  …
</Paragraph>

// Only if you need to override the component's default data-testid
<Paragraph testId={SomeSelectors.customId}>
  …
</Paragraph>
```

---

## Token replacement for dynamic keys

When a key needs to include dynamic data (e.g. a step name, a row index, or an entity ID), use the `formatTestIdKey` utility and store the format string in the selector file with a `KeyFormat` suffix:

### 1. Define the format string in the selector file

```ts
// webapp/OnboardingRoute.ts
export const OnboardingRouteSelectors = {
  stepTitle: 'onboarding-step-title',             // data-testid
  stepTitleKeyFormat: '{step}',                   // token format for data-testid-key
} as const
```

Tokens use `{tokenName}` syntax inside the format string.

### 2. Call `formatTestIdKey` at the call site

```tsx
import { formatTestIdKey } from '@/library-common-resources/testing/utils/formatTestIdKey'
import { OnboardingRouteSelectors } from '@/library-common-resources/testing/selectors/webapp'

<Heading
  data-testid={OnboardingRouteSelectors.stepTitle}
  data-testid-key={formatTestIdKey(
    OnboardingRouteSelectors.stepTitleKeyFormat,
    { step }
  )}
>
  …
</Heading>
```

`formatTestIdKey(format, tokens)` replaces every `{tokenName}` occurrence in `format` with the corresponding value from `tokens`:

```ts
formatTestIdKey('user-row-{userId}-{index}', { userId: '123', index: 0 })
// → 'user-row-123-0'
```

Multiple tokens are supported. Each token is replaced exactly once (first match).
