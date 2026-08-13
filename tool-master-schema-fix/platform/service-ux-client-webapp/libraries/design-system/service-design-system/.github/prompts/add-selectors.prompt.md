---
mode: agent
description: Implement test selectors to enable reliable QA automation by adding `data-testid` attributes to components.
model: Claude Sonnet 4.5 (copilot)
tools: ['edit', 'search', 'usages', 'todos']
---

## Context
Working on: `${file}`
Component: `${fileBasename}`

## Overview
Implement test selectors to enable reliable QA automation by adding `data-testid` attributes to the component in the current file.

## Steps

### 1. Identify Elements Requiring Selectors
Add `data-testid` attributes to:
- **Container/wrapper elements**: Main component containers
- **Interactive elements**: Buttons, inputs, links, checkboxes, tabs
- **Content areas**: Labels, descriptions, error messages
- **Structural elements**: Headers, footers, list items, sections
- **Dynamic collections**: List items, dropdown options, table rows

Prioritize user-facing interactive elements. Avoid over-instrumenting purely decorative elements.

### 2. Create or Update Selector Files

**Location**: `src/selectors/components/`

**Naming Convention**:
- Format: `{component-name}--{element-name}`
- Examples: `button--container`, `checkbox--input`, `tabs--panel`
- Use kebab-case for all names

**File Structure**:
```typescript
/**
 * ComponentName Component Selectors
 */
export const ComponentNameSelectors = {
  container: 'component-name--container',
  element: 'component-name--element',
  // For nested structures, use objects
  group: {
    container: 'component-name-group--container',
    label: 'component-name-group--label'
  }
} as const
```

**Examples to Reference**:
- `CheckboxSelectors`: Nested group structure
- `TabsSelectors`: Using `data-testid-key` with dynamic items
- `ButtonSelectors`: Simple structure

### 3. Add `data-testid-key` for Dynamic Elements

Use `data-testid-key` attribute for elements in dynamic collections to enable selecting specific items by their unique identifier.

**When to Use**:
- List items (ListBox, Menu, GridList)
- Form inputs with unique IDs
- Tabs and tab panels
- Table rows
- Any repeating elements

**How to Derive the Key**:
- Use `props.id` when available
- Use `props.name` for form inputs
- Use helper function `getTestIdKey(props)` when appropriate
- Ensure the key is unique within the collection

**Example Usage**:
```tsx
<Tab
  data-testid={TabsSelectors.tab}
  data-testid-key={props.id}
>
  {/* Tab content */}
</Tab>
```

### 4. Update Exports

Add the new selector to `src/selectors/components/index.ts`:
```typescript
export * from './ComponentName'
```

Maintain alphabetical order in the exports list.

## Testing Perspective

Consider common test scenarios when adding selectors:
- Finding and clicking interactive elements
- Typing into form fields
- Verifying validation messages
- Checking visibility states
- Selecting specific items from collections
- Navigating between views/tabs

## Checklist
- [ ] Identified all key interactive and structural elements
- [ ] Created/updated selector file with proper naming convention
- [ ] Added `as const` assertion to selector object
- [ ] Used `data-testid-key` for dynamic elements
- [ ] Updated `src/selectors/components/index.ts`
- [ ] Applied selectors to component implementation
- [ ] Verified selectors work for common test scenarios
