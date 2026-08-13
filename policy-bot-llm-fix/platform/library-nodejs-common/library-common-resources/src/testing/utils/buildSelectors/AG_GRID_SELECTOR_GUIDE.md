# AG Grid Selector System Guide

## Overview

The selector system has been extended to support AG Grid elements using their native attributes (`col-id`, `row-id`) alongside the standard `data-testid` attributes. This enables QA automation to target specific cells, headers, and rows in AG Grid tables.

## How It Works

### 1. AG Grid DOM Structure

AG Grid automatically adds these attributes to elements:
- **`col-id`**: Identifies columns (set by the `field` or `colId` property in column definitions)
- **`row-id`**: Identifies rows (set by the `getRowId` callback)
- **`role`**: ARIA role attribute (`columnheader`, `row`, `gridcell`, etc.)

Example DOM structure:
```html
<!-- Column Header -->
<div role="columnheader" col-id="name">Organization Name</div>

<!-- Row -->
<div role="row" row-id="org-123">
  <!-- Cell -->
  <div role="gridcell" col-id="name" row-id="org-123">Acme Corp</div>
  <div role="gridcell" col-id="status" row-id="org-123">Healthy</div>
</div>
```

### 2. Selector Extraction

The `extractTestIdSelectorsFromDomElement()` function now detects AG Grid attributes:

```typescript
const selectors = TestSelectors.helpers.extractTestIdSelectorsFromDomElement(element)
// Returns array like:
// [
//   'ehr-connection-route',  // parent container
//   ['cell', 'name', 'org-123'],  // AG Grid cell selector
// ]
```

### 3. Selector Types

Three types of AG Grid selectors are supported:

- **Cell**: `['cell', colId, rowId]` - Specific cell at column/row intersection
- **Header**: `['header', colId]` - Column header
- **Row**: `['row', rowId]` - Entire row

### 4. Type-Safe Column Definitions

Column fields are now type-safe and linked to selectors:

```typescript
// In selectors file (library-common-resources)
export const EhrConnectionRouteSelectors = {
  columns: {
    name: 'name',
    system: 'system',
    status: 'status',
    // ...
  }
} as const

export type EhrConnectionColumnField = 
  (typeof EhrConnectionRouteSelectors.columns)[keyof typeof EhrConnectionRouteSelectors.columns]

// In column definitions (service-ux-client-webapp)
const columns: ColDef<EhrConnectionRowData>[] = [
  {
    // TypeScript enforces this is a valid selector
    field: EhrConnectionRouteSelectors.columns.name,
    headerName: 'Organization Name'
  }
]
```

## Usage

### In TypeScript Tests

```typescript
import { TestSelectors } from '@/library-common-resources/testing'

// Build selector for a specific cell
const selectors = [
  TestSelectors.pages.EhrConnectionRoute.container,
  ['agGridCell', TestSelectors.pages.EhrConnectionRoute.columns.name, 'org-123']
]
const domPath = TestSelectors.helpers.buildDomPath(selectors)
// Result: "[data-testid='ehr-connection-route'] [col-id='name'][row-id='org-123']"

const element = document.querySelector(domPath)
```

### In Cypress

```typescript
cy.getFromSelectors([
  TestSelectors.pages.EhrConnectionRoute.container,
  ['agGridCell', TestSelectors.pages.EhrConnectionRoute.columns.name, 'org-123']
])
```

### Debug Helpers

Two browser console functions help with development:

#### `__ailevate_highlight_elements_with_selectors()`

Highlights all selectable elements with colored outlines:
- **Cyan (2px)**: AG Grid cells - most specific, unique cell identification
- **Blue (2px)**: AG Grid column headers
<!-- AG Grid rows are not currently highlighted -->
- **Lime (2px)**: Elements with `data-testid-key` (unique within context)
- **Yellow (1px)**: Elements with `data-testid`
- **Red (1px)**: Ambiguous selectors (multiple matches)

#### `__ailevate_get_qa_selector($0)`

Returns selector paths for an element (select element in DevTools first):

```javascript
// In DevTools Console:
$0  // Select an AG Grid cell
__ailevate_get_qa_selector($0)

// Returns:
{
  full: {
    cySelect: "cy.getFromSelectors([TestSelectors.pages.EhrConnectionRoute.container, ['agGridCell', TestSelectors.pages.EhrConnectionRoute.columns.name, 'org-123']])",
    domPath: "[data-testid='ehr-connection-route'] [col-id='name'][row-id='org-123']",
    targetEl: <div>...</div>
  },
  short: { ... },
  medium: { ... }
}
```

## Creating AG Grid Tables with Selectors

### Step 1: Define Column Selectors

Add column definitions to the route's selector file:

```typescript
// library-common-resources/src/testing/selectors/pages/YourRoute.ts
export const YourRouteSelectors = {
  container: 'your-route',
  columns: {
    id: 'id',
    name: 'name',
    status: 'status',
    // Add all column fields here
  }
} as const

export type YourRouteColumnField = 
  (typeof YourRouteSelectors.columns)[keyof typeof YourRouteSelectors.columns]
```

### Step 2: Use Selectors in Column Definitions

```typescript
// service-ux-client-webapp/src/components/routes/YourRoute/YourRouteColumnDefinitions.tsx
import { YourRouteSelectors } from '@/library-common-resources/testing/selectors/pages/YourRoute'

export const createColumns = (): ColDef<YourRowData>[] => [
  {
    field: YourRouteSelectors.columns.name,  // Type-safe!
    headerName: 'Name',
  },
  {
    field: YourRouteSelectors.columns.status,
    headerName: 'Status',
  }
]
```

### Step 3: Configure getRowId

Ensure each row has a unique ID:

```tsx
<DataGrid
  rowData={data}
  columnDefs={columns}
  getRowId={params => params.data.id}  // Must return unique string
/>
```

## Benefits

1. **Type Safety**: Column fields are validated at compile time
2. **Unique Identification**: Cells can be targeted by exact column + row
3. **Maintainability**: Column IDs defined in one place
4. **QA Automation**: Reliable selectors that don't break with DOM changes
5. **Debug Tools**: Visual feedback and selector generation built-in

## Implementation Details

### Class: `AgGridSelector`

Represents an AG Grid element selector:

```typescript
class AgGridSelector {
  type: 'cell' | 'header' | 'row'
  colId?: string
  rowId?: string
  
  buildTestIdString(): string {
    // cell: [row-id="org-123"][role="row"] [col-id="name"][role="gridcell"]
    // header: [col-id="name"][role="columnheader"]
    // row: [row-id="org-123"][role="row"]
  }
  
  buildTSString(): string | null {
    // cell: ['agGridCell', TestSelectors.pages.Route.columns.name, 'org-123']
    // header: ['agGridHeader', TestSelectors.pages.Route.columns.name]
    // row: ['agGridRow', 'org-123']
  }
}
```

### Updated Functions

- `extractTestIdSelectorsFromDomElement()`: Detects AG Grid attributes
- `buildSelectorsFromTestIdSelectors()`: Creates `AgGridSelector` instances
- `buildDomPath()`: Handles both `Selector` and `AgGridSelector`
- `optimizeSelectors()`: Preserves AG Grid selectors (always unique)

## Migration Checklist

For existing AG Grid tables:

1. ✅ Add `columns` object to route's selector file
2. ✅ Export `ColumnField` type from selectors
3. ✅ Import selectors in column definitions file
4. ✅ Replace string literals with selector constants
5. ✅ Verify `getRowId` returns unique IDs
6. ✅ Test with `__ailevate_highlight_elements_with_selectors()`
7. ✅ Update tests to use new AG Grid selector syntax

## Example: Full Implementation

See `EhrConnectionRoute` for a complete example:
- Selectors: `library-common-resources/src/testing/selectors/pages/EhrConnectionRoute.ts`
- Columns: `service-ux-client-webapp/src/components/routes/EhrConnectionRoute/EhrConnectionColumnDefinitions.tsx`
- Usage: `service-ux-client-webapp/src/components/routes/EhrConnectionRoute/EhrConnectionRoute.tsx`
