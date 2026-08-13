# AG Grid Cell Text Rendering

Control text rendering in AG Grid cells with a simple, type-safe API.

## Modes

- **ellipsis**: Single line with overflow ellipsis (`...`)
- **wrap**: Multi-line text with automatic row height

The utility automatically applies appropriate CSS classes (`cell-text-ellipsis` or `cell-text-wrap`) to cells for styling.

## Usage

```tsx
import { cellTextMode } from '@/src/utils/agGridCellTextMode'

// Single line with ellipsis (most columns)
{
  field: 'name',
  headerName: 'Name',
  width: 200,
  ...cellTextMode('ellipsis')
}

// Multi-line wrapping (descriptions, notes)
{
  field: 'description',
  headerName: 'Description',
  width: 300,
  ...cellTextMode('wrap')
}

// Or omit for default ellipsis behavior
{
  field: 'email',
  headerName: 'Email',
  width: 250
  // Defaults to ellipsis
}
```

## Complete Example

```tsx
import type { ColDef } from 'ag-grid-community'
import { cellTextMode } from '@/src/utils/agGridCellTextMode'

export const createColumns = (): ColDef<RowData>[] => [
  {
    field: 'id',
    headerName: 'ID',
    width: 100
    // Default ellipsis
  },
  {
    field: 'name',
    headerName: 'Name',
    width: 200,
    ...cellTextMode('ellipsis')
  },
  {
    field: 'description',
    headerName: 'Description',
    width: 300,
    ...cellTextMode('wrap')
  }
]
```

## Migration

**Before:**
```tsx
wrapText: false,
autoHeight: false
```

**After:**
```tsx
...cellTextMode('ellipsis')
```

Or just remove it since ellipsis is now the default.

## When to Use

- **ellipsis**: IDs, names, emails, status, tags
- **wrap**: Descriptions, notes, comments, error messages
