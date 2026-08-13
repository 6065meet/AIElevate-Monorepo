# Table Component - New Features

## Overview

The Table component now supports table-level configuration for `isStriped` and `isHeaderEmphasized` properties. This makes it much easier to apply consistent styling across all table elements without having to set the properties on each individual sub-component.

## New Props

- `isStriped: boolean` - Applies striped styling to all Column and Cell components by default
- `isHeaderEmphasized: boolean` - Applies emphasized styling to the TableHeader by default

## Usage Examples

### Before (Setting props on each component)

```tsx
<Table>
  <TableHeader isEmphasized>
    <Row>
      <Column isStriped>Name</Column>
      <Column isStriped>Email</Column>
      <Column isStriped>Role</Column>
    </Row>
  </TableHeader>
  <TableBody>
    <Row>
      <Cell isStriped>John Doe</Cell>
      <Cell isStriped>john@example.com</Cell>
      <Cell isStriped>Admin</Cell>
    </Row>
  </TableBody>
</Table>
```

### After (Using table-level props)

```tsx
<Table isStriped isHeaderEmphasized>
  <TableHeader>
    <Row>
      <Column>Name</Column>
      <Column>Email</Column>
      <Column>Role</Column>
    </Row>
  </TableHeader>
  <TableBody>
    <Row>
      <Cell>John Doe</Cell>
      <Cell>john@example.com</Cell>
      <Cell>Admin</Cell>
    </Row>
  </TableBody>
</Table>
```

### Overriding Table-Level Props

You can still override the table-level settings on individual components:

```tsx
<Table isStriped isHeaderEmphasized>
  <TableHeader>
    <Row>
      <Column>Name</Column>
      <Column isStriped={false}>Email (No Stripe)</Column>
      <Column>Role</Column>
    </Row>
  </TableHeader>
  <TableBody>
    <Row>
      <Cell>John Doe</Cell>
      <Cell isStriped={false}>john@example.com</Cell>
      <Cell>Admin</Cell>
    </Row>
  </TableBody>
</Table>
```

## Implementation Details

- Uses React Context (`TableContext`) to pass configuration to child components
- Sub-components use `useContext(TableContext)` to get default values
- Individual component props take precedence over table-level configuration
- Maintains backward compatibility with existing code