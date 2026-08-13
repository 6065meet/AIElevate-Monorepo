# Table Component

The current `Table` component is the design system's simple semantic table primitive.
It renders native HTML table elements and is the surface already used throughout the webapp.

## Goals

- Preserve native table semantics.
- Keep the default behavior backward-compatible for existing consumers.
- Support additive styling and layout options for simpler product tables.
- Support responsive stacked presentation for narrow comparison-style tables.

## Core exports

- `Table`
- `TableContainer`
- `TableHeader`
- `Column`
- `TableBody`
- `Row`
- `Cell`

## Backward-compatible defaults

When no new props are supplied, `Table` preserves the current design-system behavior:

- scroll container wrapper
- standard header/body table layout
- table-level `isStriped`
- table-level `isHeaderEmphasized`
- per-cell and per-column class overrides

## Additive props

### Table

- `variant`: `default | comparison`
- `responsiveMode`: `scroll | stack`
- `stackAt`: `sm | md | lg | xl | 2xl`
- `layout`: `auto | fixed`
- `overflowBehavior`: `auto | visible | hidden | scroll`
- `comparisonPaddingMode`: `flush | inset` for comparison-style edge padding behavior
- `spacing`: responsive inline+block cell spacing
- `rowSpacing`: responsive block cell spacing override
- `columnSpacing`: responsive inline cell spacing override

### Row

- `showDivider`
- `tone`
- `toneIntensity`
- `highlightOnHover`

### Column and Cell

- `align`: `start | center | end`
- `verticalAlign`: `top | middle | bottom`
- `width` on `Column`: responsive CSS width value, for example `{ md: '10rem' }`
- `tone`
- `toneIntensity`
- `stackLabel`
- `stackLabelClassName`

## Comparison defaults

The `comparison` variant now owns the structural defaults that the Claim Flow appeal-comparison table needed:

- `layout="fixed"`
- `overflowBehavior="visible"`
- top-aligned cells by default

You can still override those defaults explicitly when a specific table needs different behavior.

## Responsive stacking

Use `responsiveMode="stack"` for narrow, low-column-count tables where the mobile layout should present each row as a vertical group.

- the table markup remains semantic
- the header stays in the DOM for accessibility
- per-cell `stackLabel` values become visible below the configured breakpoint
- the default mode remains `scroll`

## Example

```tsx
<Table variant="comparison" responsiveMode="stack" stackAt="md">
  <TableHeader>
    <Row>
      <Column width={{ md: '10rem' }}>Category</Column>
      <Column>This Claim</Column>
      <Column>Recommendation</Column>
    </Row>
  </TableHeader>

  <TableBody>
    <Row>
      <Column isColumnHeader={false} isRowHeader>
        Documentation
      </Column>
      <Cell stackLabel="This Claim">Not available</Cell>
      <Cell stackLabel="Recommendation" tone="positive" toneIntensity="extra-light">
        Updated progress note
      </Cell>
    </Row>
  </TableBody>
</Table>
```
