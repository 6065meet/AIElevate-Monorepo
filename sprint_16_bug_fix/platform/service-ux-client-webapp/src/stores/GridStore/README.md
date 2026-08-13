# Column Store Pattern with localStorage Persistence

This document describes the maintainable pattern for managing grid column state with localStorage persistence across the application.

## Overview

The `BaseTableStore` provides a consistent way to manage column visibility, ordering, and persistence for AG Grid components. Both `ClaimFlowStore` and `AccountsStore` extend this base class to inherit common functionality while maintaining their specific configurations.

## Key Features

1. **Automatic localStorage Persistence**: Column state is automatically saved to and restored from localStorage
2. **Sort State Persistence**: Sort field and direction are preserved across sessions
3. **Type Safety**: Full TypeScript support with proper type constraints
4. **Consistent API**: All grid stores implement the same interface
5. **Centralized Configuration**: Column configurations are defined in one place per store
6. **MobX Integration**: Seamless integration with MobX for reactive updates

## Architecture

### BaseTableStore

The `BaseTableStore` is an abstract class that provides:

- **Column State Management**: Handles visibility and ordering of columns
- **Sort State Management**: Handles sort field and direction persistence
- **localStorage Integration**: Automatic persistence using the existing localStorage helpers
- **Column Configuration**: Centralized column behavior configuration
- **Type Safety**: Generic implementation for different entity types

### Store Configuration

Each store extending `BaseTableStore` must provide:

```typescript
interface BaseTableStoreConfig {
  storageKey: string                    // Unique localStorage key
  columnsConfig: ColumnConfig<string>[] // Column definitions
  defaultColumnVisibility: Record<string, boolean>
  defaultColumnOrder: string[]
}
```

### Column Configuration

Each column is defined with:

```typescript
interface ColumnConfig<T extends string> {
  id: T
  defaultVisible: boolean
  canHide: boolean      // Whether the column can be hidden by users
  defaultOrder: number  // Default position in the grid
}
```

## Usage Examples

### Creating a New Grid Store

```typescript
import { BaseTableStore, type ColumnConfig } from './GridStore'

const COLUMNS_CONFIG: ColumnConfig<string>[] = [
  {
    id: 'email',
    defaultVisible: true,
    canHide: false, // Always visible
    defaultOrder: 0
  },
  {
    id: 'name',
    defaultVisible: true,
    canHide: true,
    defaultOrder: 1
  }
]

class MyGridStore extends BaseTableStore<MyEntityType> {
  constructor() {
    super({
      storageKey: 'myGrid_columnState',
      columnsConfig: COLUMNS_CONFIG,
      defaultColumnVisibility: deriveVisibilityFromConfig(COLUMNS_CONFIG),
      defaultColumnOrder: deriveOrderFromConfig(COLUMNS_CONFIG)
    })
    
    makeObservable(this, {
      colDefs: true,
      columnVisibility: true,
      allColumnOrder: true,
      visibleColumnOrder: computed,
      colDefsForMenu: computed,
      setColDefs: action,
      updateColumnOrder: action,
      toggleColumnVisibility: action,
      resetToDefaultColumns: action
    })
  }
}
```

### Using in Components

```typescript
const { myGridStore } = useStores()

// Toggle column visibility
myGridStore.toggleColumnVisibility('name', false)

// Update column order
myGridStore.updateColumnOrder(['name', 'email'])

// Update sort model
myGridStore.updateSortModel('email', 'asc')

// Clear sort model
myGridStore.clearSortModel()

// Reset to defaults
myGridStore.resetToDefaultColumns()

// Check if column can be hidden
if (myGridStore.canHideColumn('email')) {
  // Column can be hidden
}
```

## localStorage Integration

The pattern uses the existing localStorage helpers from `libs/helpers/localStorage.ts`:

- `safeGetLocalStorageItem()` - Safely retrieves persisted state
- `safeSetLocalStorageItem()` - Safely saves state changes

Storage keys are namespaced by store type:
- `claimFlow_columnState` - ClaimFlowStore
- `accounts_columnState` - AccountsStore

## Data Persistence

The following state is persisted:

```typescript
interface ColumnState {
  columnVisibility: Record<string, boolean>
  allColumnOrder: string[]
  sortModel?: {
    field: string
    direction: 'asc' | 'desc'
  }
}
```

State is automatically:
- **Loaded** on store initialization
- **Saved** when visibility is toggled
- **Saved** when column order is updated
- **Saved** when sort model is updated
- **Cleared** when reset to defaults

## MobX Integration

The stores use `makeObservable` to ensure proper reactivity:

```typescript
makeObservable(this, {
  colDefs: true,
  columnVisibility: true,
  allColumnOrder: true,
  sortModel: true,
  visibleColumnOrder: computed,
  colDefsForMenu: computed,
  setColDefs: action,
  updateColumnOrder: action,
  toggleColumnVisibility: action,
  resetToDefaultColumns: action,
  updateSortModel: action,
  clearSortModel: action
})
```

This ensures that:
- Component re-renders occur when state changes
- Computed properties are efficiently cached
- Actions properly update observable state
- Sort state changes trigger grid updates

## Benefits

1. **Consistency**: All grid stores follow the same pattern
2. **Maintainability**: Changes to persistence logic affect all stores
3. **User Experience**: Column preferences and sort order are preserved across sessions
4. **Type Safety**: Full TypeScript support prevents runtime errors
5. **Testability**: Common functionality is well-tested in the base class

## Testing

The pattern includes comprehensive tests covering:
- State initialization from localStorage
- Default state when no persistence exists
- Automatic persistence on state changes
- Sort model persistence and restoration
- Column visibility restrictions
- Store isolation (different storage keys)

See `src/__tests__/BaseTableStore.test.ts` for examples.
