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

## Task
Review the component and add appropriate `data-testid` and `data-testid-key` attributes to enable QA automation testing.

## Guidelines

### Elements to Instrument
Add `data-testid` attributes to:
- **Container/wrapper elements**: Main component containers
- **Interactive elements**: Buttons, inputs, links, checkboxes, tabs
- **Content areas**: Labels, descriptions, error messages
- **Structural elements**: Headers, footers, list items, sections
- **Dynamic collections**: List items, dropdown options, table rows

Prioritize user-facing interactive elements. Avoid over-instrumenting purely decorative elements.

### Selector Naming Convention

**Format**: `{component-name}--{element-name}`
- Examples: `button--container`, `checkbox--input`, `tabs--panel`
- Use kebab-case for all names

**Selector Definition**: Check `src/selectors/components/` for existing selector constants to use in `data-testid` attributes.

If selectors don't exist for this component, note that in your response and suggest creating them as a follow-up task.

**Selector File Structure Example**:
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

**Reference Examples**:
- `CheckboxSelectors`: Nested group structure
- `TabsSelectors`: Using `data-testid-key` with dynamic items
- `ButtonSelectors`: Simple structure

### Using `data-testid-key` for Dynamic Elements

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

## Expected Outcome

Modify only the component file (`${file}`) to add `data-testid` and `data-testid-key` attributes using existing selectors from `src/selectors/components/`.

If selectors don't exist yet, note this and recommend creating them as a separate follow-up task.

## Testing Perspective

Consider common test scenarios when adding selectors:
- Finding and clicking interactive elements
- Typing into form fields
- Verifying validation messages
- Checking visibility states
- Selecting specific items from collections
- Navigating between views/tabs
