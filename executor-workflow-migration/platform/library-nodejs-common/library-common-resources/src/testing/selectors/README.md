# Test Selectors Library

> **📖 Documentation**: This same documentation is also available on [Confluence](https://ailevate.atlassian.net/wiki/x/CgB_IQ) (Page ID: 561905674)

## Overview

This library provides a centralized, hierarchical collection of DOM selectors used across the WebApp and E2E testing frameworks (Cypress & Playwright). By maintaining a single source of truth for selectors, we ensure consistency and reduce maintenance overhead across all codebases.

## Goals

- **Synchronization**: Keep selectors consistent across WebApp and test codebases
- **Reusability**: Share selectors between different testing frameworks and applications
- **Organization**: Hierarchical structure for better discoverability and maintainability
- **Type Safety**: Leverage TypeScript for autocomplete and compile-time validation

## Structure

Selectors are organized hierarchically using a namespace pattern:

```bash
selectors/
├── index.ts              # Main TestSelectors namespace
├── components/           # Reusable component selectors across pages
│   ├── Buttons.ts
│   └── index.ts
└── pages/                # Page-specific selectors
    ├── LoginPage.ts
    └── index.ts
```

## Usage

### In WebApp Components

```tsx
import { TestSelectors } from '@ailevate/common-resources';

export const LoginButton = () => (
  <button aria-label="Login with Microsoft" id="login-button">
    Login
  </button>
);
```

### In Cypress Tests

```typescript
import { TestSelectors } from '@ailevate/common-resources';

describe('Login Flow', () => {
  it('should login successfully with Microsoft SSO', () => {
    cy.get(TestSelectors.pages.Login.buttons.microsoftLogin).click();
    cy.get(TestSelectors.pages.Login.microsoft.emailInput).type('user@example.com');
    cy.get(TestSelectors.pages.Login.microsoft.nextButton).click();
  });
});
```

### In Playwright Tests

```typescript
import { TestSelectors } from '@ailevate/common-resources';

test('should login successfully', async ({ page }) => {
  await page.click(TestSelectors.pages.Login.buttons.microsoftLogin);
  await page.fill(TestSelectors.pages.Login.microsoft.emailInput, 'user@example.com');
  await page.click(TestSelectors.pages.Login.microsoft.nextButton);
});
```

## Namespace & Hierarchical Approach

Selectors are organized using the `TestSelectors` namespace with a hierarchical structure:

```typescript
export namespace TestSelectors {
  export const pages = {
    Login: LoginPage
  }

  export const components = {
    Buttons
  }
}
```

### Pages Structure

Page selectors are organized by sections and components within each page.

#### Current Implementation (Backported)

The current `LoginPage` selectors are backported from the existing implementation and use a mix of ARIA labels, semantic attributes, and CSS selectors:

```typescript
export const LoginPage = {
  /**
   * Main login dialog section
   */
  section: {
    loginDialog: 'section[aria-label="Login Dialog"][role="dialog"]',
    background: 'div.amg-g.amg-interactive'
  },

  /**
   * Branding components
   */
  branding: {
    logo: 'span.brand-logo--light svg[aria-label="ailevate"]',
    productName: 'h1.h3'
  },

  /**
   * Authentication buttons
   */
  buttons: {
    microsoftLogin: 'button[aria-label="Login with Microsoft"][id^="react-aria"]',
    continueWithEmail: 'button[aria-label="Continue with Email"][id^="react-aria"]'
  },

  /**
   * Form inputs
   */
  inputs: {
    email: 'input[aria-label="Email"][placeholder="Email"]'
  },

  /**
   * Error and alert messages
   */
  alerts: {
    disableError: 'p[data-testid="login-route-alert-message"]'
  },

  /**
   * Microsoft SSO flow selectors
   */
  microsoft: {
    emailInput: 'input#i0116[name="loginfmt"]',
    passwordInput: 'input#i0118[name="passwd"]',
    nextButton: '#idSIButton9',
    noButton: '#idBtn_Back'
  }
} as const
```

#### Recommended Approach (Using data-testid)

For new implementations or refactoring, prefer using `data-testid` attributes for more stable and maintainable selectors:

```typescript
export const LoginPage = {
  /**
   * Main login dialog section
   */
  section: {
    loginDialog: '[data-testid="login-dialog"]',
    background: '[data-testid="login-background"]'
  },

  /**
   * Branding components
   */
  branding: {
    logo: '[data-testid="login-logo"]',
    productName: '[data-testid="login-product-name"]'
  },

  /**
   * Authentication buttons
   */
  buttons: {
    microsoftLogin: '[data-testid="login-button-microsoft"]',
    continueWithEmail: '[data-testid="login-button-email"]',
    submit: '[data-testid="login-button-submit"]'
  },

  /**
   * Form inputs
   */
  inputs: {
    email: '[data-testid="login-input-email"]',
    password: '[data-testid="login-input-password"]'
  },

  /**
   * Links
   */
  links: {
    forgotPassword: '[data-testid="login-link-forgot-password"]',
    support: '[data-testid="login-link-support"]',
    documentation: '[data-testid="login-link-documentation"]'
  },

  /**
   * Error and alert messages
   */
  alerts: {
    error: '[data-testid="login-alert-error"]',
    success: '[data-testid="login-alert-success"]',
    disableError: '[data-testid="login-alert-disabled"]'
  },

  /**
   * Microsoft SSO flow selectors
   * Note: These are external Microsoft pages, so we use their IDs/names
   */
  microsoft: {
    emailInput: 'input[name="loginfmt"]',
    passwordInput: 'input[name="passwd"]',
    nextButton: 'input[type="submit"]',
    cancelButton: 'input#idBtn_Back'
  },

  /**
   * Post-login user menu
   */
  userMenu: {
    trigger: '[data-testid="login-user-menu-trigger"]',
    profile: '[data-testid="login-user-menu-profile"]',
    settings: '[data-testid="login-user-menu-settings"]',
    logout: '[data-testid="login-user-menu-logout"]'
  }
} as const
```

### Component Selectors

Reusable component selectors that work across different pages.

#### Current Buttons Implementation (Backported)

```typescript
export const Buttons = {
  submit: 'button[type="submit"]'
} as const
```

#### Recommended Component Selectors (Using data-testid)

```typescript
export const Buttons = {
  /**
   * Generic submit button selector
   */
  submit: '[data-testid="button-submit"]',

  /**
   * Generic cancel button selector
   */
  cancel: '[data-testid="button-cancel"]',

  /**
   * Primary action button (typically the main CTA)
   */
  primary: '[data-testid="button-primary"]',

  /**
   * Secondary action button
   */
  secondary: '[data-testid="button-secondary"]',

  /**
   * Close/dismiss button (usually in modals or dialogs)
   */
  close: '[data-testid="button-close"]',

  /**
   * Delete button
   */
  delete: '[data-testid="button-delete"]'
} as const

export const Forms = {
  /**
   * Generic input selectors
   */
  inputs: {
    text: '[data-testid="input-text"]',
    email: '[data-testid="input-email"]',
    password: '[data-testid="input-password"]',
    search: '[data-testid="input-search"]'
  },

  /**
   * Form controls
   */
  controls: {
    checkbox: '[data-testid="checkbox"]',
    radio: '[data-testid="radio"]',
    select: '[data-testid="select"]',
    textarea: '[data-testid="textarea"]'
  },

  /**
   * Form validation
   */
  validation: {
    error: '[data-testid="form-error"]',
    success: '[data-testid="form-success"]',
    warning: '[data-testid="form-warning"]'
  }
} as const

export const Modals = {
  /**
   * Modal container and backdrop
   */
  container: '[data-testid="modal-container"]',
  backdrop: '[data-testid="modal-backdrop"]',

  /**
   * Modal sections
   */
  header: '[data-testid="modal-header"]',
  body: '[data-testid="modal-body"]',
  footer: '[data-testid="modal-footer"]',

  /**
   * Modal actions
   */
  closeButton: '[data-testid="modal-close"]'
} as const
```

## Best Practices

### 1. Naming Conventions

- Use **PascalCase** for page selector objects (e.g., `LoginPage`, `Buttons`)
- Use **camelCase** for selector properties (e.g., `microsoftLogin`, `emailInput`)
- Group selectors by logical sections within pages (e.g., `section`, `branding`, `buttons`, `inputs`)

### 2. Selector Strategy

The library currently uses a **semantic selector strategy** with backported selectors prioritizing:

1. **ARIA labels**: `button[aria-label="Login with Microsoft"]`
2. **Semantic HTML attributes**: `input[name="loginfmt"]`, `button[type="submit"]`
3. **data-testid attributes**: `p[data-testid="login-route-alert-message"]` (when needed)
4. **IDs and classes**: Only when they represent stable, meaningful identifiers

**For new implementations or refactoring, prefer `data-testid` attributes**:

- ✅ **More stable**: Not affected by styling or HTML structure changes
- ✅ **Explicit intent**: Clearly marks elements as test targets
- ✅ **Consistent naming**: Follow a predictable pattern (`[page/component]-[element]-[purpose]`)
- ✅ **Better isolation**: Separates test concerns from accessibility and styling

**Naming pattern for data-testid**:

```text
[context]-[element-type]-[specific-purpose]

Examples:
- login-button-microsoft
- login-input-email
- dashboard-card-revenue
- modal-button-close
```

**Avoid**:

- Fragile CSS selectors that may change with styling
- Complex XPath expressions when simpler alternatives exist
- Relying on dynamic IDs (e.g., `id^="react-aria"`)
- Class names that are styling-dependent

### 3. Organization

- **Pages**: Group selectors by page in the `pages/` directory
  - Within each page, organize by logical sections (e.g., `section`, `buttons`, `inputs`, `alerts`)
- **Components**: Place reusable component selectors in `components/` directory
  - Examples: generic button selectors, form controls, shared UI components
- **Type Safety**: Export types for each selector object (e.g., `LoginPageSelectors`, `ButtonsSelectors`)

### 4. Documentation

- Add JSDoc comments to selector groups explaining their purpose
- Document complex selectors inline
- Use `as const` to ensure type safety and immutability

### 5. Maintenance

- Update selectors in **one place** when component structure changes
- Keep page selectors focused on that specific page
- Move repeated selectors to `components/` for reusability
- Use TypeScript types for compile-time validation

## Contributing

When adding new selectors:

1. **Determine the appropriate location**:
   - Add to `pages/` if specific to a single page (e.g., `LoginPage.ts`)
   - Add to `components/` if reusable across multiple pages (e.g., `Buttons.ts`)

2. **Follow the naming conventions**:
   - Use PascalCase for file and export names
   - Use camelCase for selector properties
   - Group by logical sections within page selectors

3. **Structure your selectors**:

   ```typescript
   /**
    * [Page/Component] Selectors
    * Brief description of purpose
    */
   export const [Name] = {
     /**
      * Logical grouping (e.g., section, buttons, inputs)
      */
     groupName: {
       selectorName: 'css-selector-here'
     }
   } as const

   export type [Name]Selectors = typeof [Name]
   ```

4. **Add to the namespace**:
   - Export from the appropriate `index.ts` file
   - Import and add to the `TestSelectors` namespace in the main `index.ts`

5. **Use semantic selectors**:
   - Prefer ARIA labels and semantic attributes
   - Add inline comments for complex selectors

6. **Test your selectors**:
   - Verify they work in the actual application
   - Check that they don't match unintended elements
   - Confirm they're stable across UI updates

## Benefits

✅ **Single Source of Truth**: One place to update selectors across all test suites

✅ **Framework Agnostic**: Works with Cypress, Playwright, and any CSS selector-based testing tool

✅ **Type Safe**: Full TypeScript support with autocomplete and compile-time validation

✅ **Discoverable**: Namespace structure (`TestSelectors.pages.Login.buttons.microsoftLogin`) makes finding selectors intuitive

✅ **Maintainable**: Organized by pages and sections, making updates and refactoring easier

✅ **Future-Proof**: Recommended `data-testid` approach isolates test selectors from implementation details

## Migration Guide

### From Current (Backported) to Recommended Approach

When refactoring components to use `data-testid`:

1. **Add data-testid attributes to components**:

   ```tsx
   // Before (backported selector targets this)
   <button aria-label="Login with Microsoft">Login</button>

   // After (recommended approach)
   <button
     aria-label="Login with Microsoft"
     data-testid="login-button-microsoft"
   >
     Login
   </button>
   ```

2. **Update the selector definition**:

   ```typescript
   // Before
   microsoftLogin: 'button[aria-label="Login with Microsoft"][id^="react-aria"]'

   // After
   microsoftLogin: '[data-testid="login-button-microsoft"]'
   ```

3. **Test compatibility**: Both selectors can coexist during migration

4. **Update tests**: No changes needed in test files (they use the same `TestSelectors` import)

### Adding New Pages

To add a new page (e.g., Dashboard):

1. Create `pages/DashboardPage.ts` using the recommended `data-testid` approach
2. Export from `pages/index.ts`
3. Add to `TestSelectors.pages` in main `index.ts`
4. Follow the naming pattern: `[page]-[element-type]-[purpose]`
