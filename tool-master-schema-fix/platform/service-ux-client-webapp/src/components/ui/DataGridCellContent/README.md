# DataGridCellContent

A reusable wrapper component for DataGrid cell content that provides flexible vertical and horizontal alignment options.

## Alignment Options

### Vertical Alignment
- **`top`** (default): Content aligns to the top of the cell
- **`middle`**: Content is vertically centered in the cell  
- **`bottom`**: Content aligns to the bottom of the cell

### Horizontal Alignment
- **`left`** (default): Content aligns to the left of the cell
- **`center`**: Content is horizontally centered in the cell
- **`right`**: Content aligns to the right of the cell

## Usage

```tsx
import { DataGridCellContent } from '@/src/components/ui/DataGridCellContent'

// Vertical alignment examples
const VerticalCenterRenderer = (params: any) => {
  return (
    <DataGridCellContent verticalAlignment="middle">
      <span>Vertically centered content</span>
    </DataGridCellContent>
  )
}

// Horizontal alignment examples
const HorizontalCenterRenderer = (params: any) => {
  return (
    <DataGridCellContent horizontalAlignment="center">
      <span>Horizontally centered content</span>
    </DataGridCellContent>
  )
}

const RightAlignedRenderer = (params: any) => {
  return (
    <DataGridCellContent horizontalAlignment="right">
      <span>Right-aligned content</span>
    </DataGridCellContent>
  )
}

// Combined alignment examples
const CenteredRenderer = (params: any) => {
  return (
    <DataGridCellContent verticalAlignment="middle" horizontalAlignment="center">
      <span>Fully centered content</span>
    </DataGridCellContent>
  )
}

const BottomRightRenderer = (params: any) => {
  return (
    <DataGridCellContent verticalAlignment="bottom" horizontalAlignment="right">
      <span>Bottom-right aligned</span>
    </DataGridCellContent>
  )
}

// Default behavior (top left alignment)
const DefaultRenderer = (params: any) => {
  return (
    <DataGridCellContent>
      <span>Default alignment</span>
    </DataGridCellContent>
  )
}
```

## Common Use Cases

### Numeric Data
```tsx
// Right-align numeric values for better readability
const NumericRenderer = (params: any) => {
  return (
    <DataGridCellContent horizontalAlignment="right">
      <span>${params.value.toLocaleString()}</span>
    </DataGridCellContent>
  )
}
```

### Status Badges/Tags
```tsx
// Center status badges in cells
const StatusRenderer = (params: any) => {
  return (
    <DataGridCellContent verticalAlignment="middle" horizontalAlignment="center">
      <StatusBadge status={params.value} />
    </DataGridCellContent>
  )
}
```

### Action Buttons
```tsx
// Center action buttons both vertically and horizontally
const ActionsRenderer = (params: any) => {
  return (
    <DataGridCellContent verticalAlignment="middle" horizontalAlignment="center">
      <ActionButton onClick={() => handleAction(params.data)} />
    </DataGridCellContent>
  )
}
```

## Props

| Prop | Type | Default | Description |
|------|------|---------|-------------|
| `children` | `React.ReactNode` | - | The content to render inside the cell |
| `verticalAlignment` | `'top' \| 'middle' \| 'bottom'` | `'top'` | Controls vertical alignment of content within the cell |
| `horizontalAlignment` | `'left' \| 'center' \| 'right'` | `'left'` | Controls horizontal alignment of content within the cell |
| `className` | `string` | - | Additional CSS classes to apply |

## Migration

This component replaces the need for the `vertically-centered-cell-contents` CSS class:

**Before:**
```tsx
<div className="vertically-centered-cell-contents">
  <YourComponent />
</div>
```

**After:**
```tsx
<DataGridCellContent verticalAlignment="middle">
  <YourComponent />
</DataGridCellContent>
```

## CSS Classes Used

This component utilizes the following CSS classes defined in `index.css`:

### Vertical Alignment
- `ag-grid-cell-contents--middle`: Centers content vertically
- `ag-grid-cell-contents--bottom`: Aligns content to bottom

### Horizontal Alignment  
- `ag-grid-cell-contents--center`: Centers content horizontally
- `ag-grid-cell-contents--right`: Aligns content to the right
