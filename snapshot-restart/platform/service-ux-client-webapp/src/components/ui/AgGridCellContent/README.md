# AgGridCellContent

A reusable wrapper component for AG Grid cell content that provides flexible vertical and horizontal alignment options.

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
import { AgGridCellContent } from '@/src/components/ui/AgGridCellContent'

// Vertical alignment examples
const VerticalCenterRenderer = (params: any) => {
  return (
    <AgGridCellContent verticalAlignment="middle">
      <span>Vertically centered content</span>
    </AgGridCellContent>
  )
}

// Horizontal alignment examples
const HorizontalCenterRenderer = (params: any) => {
  return (
    <AgGridCellContent horizontalAlignment="center">
      <span>Horizontally centered content</span>
    </AgGridCellContent>
  )
}

const RightAlignedRenderer = (params: any) => {
  return (
    <AgGridCellContent horizontalAlignment="right">
      <span>Right-aligned content</span>
    </AgGridCellContent>
  )
}

// Combined alignment examples
const CenteredRenderer = (params: any) => {
  return (
    <AgGridCellContent verticalAlignment="middle" horizontalAlignment="center">
      <span>Fully centered content</span>
    </AgGridCellContent>
  )
}

const BottomRightRenderer = (params: any) => {
  return (
    <AgGridCellContent verticalAlignment="bottom" horizontalAlignment="right">
      <span>Bottom-right aligned</span>
    </AgGridCellContent>
  )
}

// Default behavior (top left alignment)
const DefaultRenderer = (params: any) => {
  return (
    <AgGridCellContent>
      <span>Default alignment</span>
    </AgGridCellContent>
  )
}
```

## Common Use Cases

### Numeric Data
```tsx
// Right-align numeric values for better readability
const NumericRenderer = (params: any) => {
  return (
    <AgGridCellContent horizontalAlignment="right">
      <span>${params.value.toLocaleString()}</span>
    </AgGridCellContent>
  )
}
```

### Status Badges/Tags
```tsx
// Center status badges in cells
const StatusRenderer = (params: any) => {
  return (
    <AgGridCellContent verticalAlignment="middle" horizontalAlignment="center">
      <StatusBadge status={params.value} />
    </AgGridCellContent>
  )
}
```

### Action Buttons
```tsx
// Center action buttons both vertically and horizontally
const ActionsRenderer = (params: any) => {
  return (
    <AgGridCellContent verticalAlignment="middle" horizontalAlignment="center">
      <ActionButton onClick={() => handleAction(params.data)} />
    </AgGridCellContent>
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
<AgGridCellContent verticalAlignment="middle">
  <YourComponent />
</AgGridCellContent>
```

## CSS Classes Used

This component utilizes the following CSS classes defined in `index.css`:

### Vertical Alignment
- `ag-grid-cell-contents--middle`: Centers content vertically
- `ag-grid-cell-contents--bottom`: Aligns content to bottom

### Horizontal Alignment  
- `ag-grid-cell-contents--center`: Centers content horizontally
- `ag-grid-cell-contents--right`: Aligns content to the right

**Note:** Left and top alignments use the default AG Grid behavior and don't require additional CSS classes.
