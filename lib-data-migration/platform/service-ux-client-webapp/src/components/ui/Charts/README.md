# Chart Component

A flexible and configurable chart component built on top of Recharts that supports area, bar, and stacked chart types with intelligent defaults and extensive customization options.

## Overview

The Chart component features a modern configuration-based API that separates chart data from visual configuration, making it easy to use with sensible defaults while still allowing full customization when needed.

## Key Features

- **Smart Defaults**: Automatically chooses appropriate chart type (area with stacking for multi-series)
- **Configuration-Based**: Clean separation between data and visual configuration
- **Flexible Chart Types**: Supports area, bar, and stacked_bar chart types
- **Intelligent Legend**: Automatic overflow handling with popover for excess items
- **Multi-Series Support**: Automatic stacking for area charts with multiple data series
- **Responsive**: Adapts to container size changes
- **Accessibility**: Proper ARIA labels and keyboard navigation support

## Basic Usage

### Minimal Example (Recommended)

```tsx
import { Chart } from './Chart'

// Simplest usage - just provide chart data
<Chart chart={chartData} />
```

This will:
- Use 'area' chart type by default
- Automatically stack if the chart has multiple series
- Apply sensible defaults for all visual configurations

### With Custom Styling

```tsx
<Chart 
  chart={chartData}
  className="my-chart-wrapper"
/>
```

### With Test ID

```tsx
<Chart 
  chart={chartData}
  testId="my-chart-component"
/>
```

## Advanced Configuration

### Using ChartConfiguration

For more control over the chart appearance and behavior, use the `ChartConfiguration` class:

```tsx
import { Chart, ChartConfiguration } from './Chart'

const chartConfig = new ChartConfiguration({
  type: 'bar',
  showYAxis: true,
  legendAlign: 'left',
  legendMaxWidth: 400,
  isAnimationActive: false
})

<Chart 
  chart={chartData}
  config={chartConfig}
/>
```

### Configuration Examples

#### Bar Chart with Y-Axis

```tsx
const config = new ChartConfiguration({
  type: 'bar',
  showYAxis: true,
  yAxisLabel: 'Values',
  yAxisUnit: 'currency'
})

<Chart chart={chartData} config={config} />
```

#### Stacked Bar Chart

```tsx
const config = new ChartConfiguration({
  type: 'stacked_bar',
  showLegend: true,
  legendAlign: 'right',
  legendVerticalAlign: 'top'
})

<Chart chart={chartData} config={config} />
```

#### Legend Layout Examples

```tsx
// Smart legend - shows only if all items fit
const smartConfig = new ChartConfiguration({
  legendLayout: 'smart',
  legendMaxWidth: 300,        // Limit available width
  legendLabelMaxWidth: 80,    // Truncate long labels
})

// Hidden legend - never shows
const hiddenConfig = new ChartConfiguration({
  legendLayout: 'hidden',
  // Useful for single-series charts or minimal designs
})

// Auto legend with overflow handling (default behavior)
const autoConfig = new ChartConfiguration({
  legendLayout: 'auto',
  legendMaxWidth: 'auto',     // Uses container width
})

<Chart chart={chartData} config={smartConfig} />
```

#### Custom Styling and Labels

```tsx
const config = new ChartConfiguration({
  type: 'area',
  xAxisLabel: 'Time Period',
  yAxisLabel: 'Amount',
  chartClassName: 'h-96',
  legendClassName: 'custom-legend-styles',
  margin: { top: 20, right: 30, bottom: 20, left: 20 }
})

<Chart chart={chartData} config={config} />
```

#### Series and Legend Sorting

```tsx
// Example: Legend sorted by value (largest first), but series stacked alphabetically
const config = new ChartConfiguration({
  type: 'stacked_bar',
  legendSortOn: 'value',           // Legend shows most important items first
  legendSortDirection: 'desc',
  seriesSortOn: 'label',           // But chart stacking is alphabetical for consistency
  seriesSortDirection: 'asc',
  showLegend: true
})

// Example: Both legend and series use the same sorting (default behavior)
const defaultConfig = new ChartConfiguration({
  type: 'stacked_bar',
  legendSortOn: 'value',           // Series will also sort by value
  legendSortDirection: 'desc',     // Series will also use descending order
  // seriesSortOn and seriesSortDirection are undefined, so they inherit from legend settings
})

<Chart chart={chartData} config={config} />
```

#### Legend with Aggregate Values

```tsx
// Display legend labels with aggregate values in parentheses
const config = new ChartConfiguration({
  type: 'area',
  yAxisUnit: 'currency',           // Format aggregate values as currency
  legendLabelFormat: 'labelWithValue', // Show "Label ($5,000)" format
  legendSortOn: 'value',           // Sort by aggregate value
  legendSortDirection: 'desc'      // Largest totals first
})

<Chart chart={chartData} config={config} />
```

This will display legend labels like:
- "Medicare ($25,400)"
- "Blue Cross ($18,750)"
- "Aetna ($12,300)"
- "Other ($3,500)"

## ChartConfiguration Options

### Chart Type

```tsx
type: 'area' | 'bar' | 'stacked_bar' // Optional, defaults to 'area'
```

- **area**: Area chart with automatic stacking for multi-series
- **bar**: Standard bar chart
- **stacked_bar**: Stacked bar chart

### Visual Configuration

```tsx
chartClassName: string                    // CSS classes for chart container
```tsx
xAxisLabel: string | number | ReactElement  // Label for X-axis
yAxisLabel: string | number | ReactElement  // Label for Y-axis  
yAxisUnit: string                         // Unit for Y-axis values ('currency', 'percentage', etc.)
showYAxis: boolean                        // Show/hide Y-axis (default: false)
showXAxis: boolean                        // Show/hide X-axis (default: true)
```

### Axis Configuration

```tsx
xAxisMaxTicks: number | undefined         // Maximum number of X-axis ticks
yAxisMaxTicks: number                     // Maximum number of Y-axis ticks (default: 5)
```

### Legend Configuration

```tsx
showLegend: boolean | undefined           // Show legend (default: auto-detected based on series count)
legendAlign: 'left' | 'center' | 'right' // Legend horizontal alignment (default: 'center')
legendVerticalAlign: 'top' | 'middle' | 'bottom' // Legend vertical alignment (default: 'bottom')
legendClassName: string                   // CSS classes for legend
legendSwatchClassName: string             // CSS classes for legend color swatches
```

### Legend Overflow Handling

```tsx
legendMaxWidth: 'auto' | 'none' | number  // Legend width behavior (default: 'auto')
legendLabelMaxWidth: number               // Max width for individual labels (default: 100)
legendPopoverLabelMaxWidth: number        // Max width for labels in popover (default: 400)
```

- **'auto'**: Automatically detects parent container width
- **'none'**: No width constraints (useful for print mode)
- **number**: Custom max width in pixels

### Legend Layout

```tsx
legendLayout: 'auto' | 'wrap' | 'grid' | 'smart' | 'hidden' // Layout style (default: 'smart')
legendGridColumns: number                 // Columns for grid layout (default: 2)
legendZeroHandling: 'hide' | 'show'       // Handle zero values (default: 'hide')
legendLabelFormat: 'label' | 'labelWithValue' // Legend label format (default: 'label')
legendSortOn: 'label' | 'value' | 'unchanged' // Legend sort criteria (default: 'value')
legendSortDirection: 'asc' | 'desc'       // Legend sort direction (default: 'desc')
```

### Series Sorting (Stacking Order)

Controls the order of data series in stacked charts (affects visual stacking order):

```tsx
seriesSortOn?: 'label' | 'value' | 'unchanged'  // Series sort criteria (default: same as legendSortOn)
seriesSortDirection?: 'asc' | 'desc'            // Series sort direction (default: same as legendSortDirection)
```

**Series Sort Options:**
- **'label'**: Sort series alphabetically by label name
- **'value'**: Sort series by their aggregate values (sum of all data points)
- **'unchanged'**: Keep the original order from the data source

**When to use separate series sorting:**
- Legend sorted by value (largest first) but stacking by label (alphabetical)
- Different visual emphasis in legend vs. chart stacking
- Custom stacking order requirements independent of legend order

#### Legend Layout Options

- **'auto'**: Automatically detects overflow and moves excess items to a popover
- **'wrap'**: Allows legend items to wrap to multiple lines within the container
- **'grid'**: Arranges legend items in a grid with the specified number of columns
- **'smart'**: Shows the legend only if all items fit within the available width, otherwise hides it completely
- **'hidden'**: Always hides the legend regardless of content or available space

#### Smart Legend Behavior

The 'smart' layout option intelligently determines whether to show the legend based on available space:

```tsx
const config = new ChartConfiguration({
  legendLayout: 'smart',
  legendMaxWidth: 'auto',      // Uses container width for calculations
  legendLabelMaxWidth: 120,    // Max width per label for measuring
})
```

**How it works:**
- Measures the total width required for all legend items
- Compares against available container width (respecting `legendMaxWidth` setting)
- Shows legend only if all items fit without overflow
- Automatically recalculates when container is resized
- Uses proper text truncation and spacing in measurements

**Best for:** Charts where a partial legend would be confusing or misleading, such as dashboards with limited space where you want either a complete legend or none at all.

#### Hidden Legend

The 'hidden' layout option completely removes the legend from the chart:

```tsx
const config = new ChartConfiguration({
  legendLayout: 'hidden',
  // Other legend settings are ignored when hidden
})
```

**Best for:** 
- Charts where the data is self-explanatory or labeled directly
- Minimal designs where space is at a premium
- Single-series charts where a legend would be redundant
- Print layouts where legends are provided separately

### Series Grouping

```tsx
maxSeries: number | null                  // Max series to show individually (default: from constants)
otherLabel: string                        // Label for grouped series (default: 'Other')
```

### Legend Label Formatting

```tsx
legendLabelFormat: 'label' | 'labelWithValue' // Legend label format (default: 'label')
```

Controls how legend labels are displayed:

- **'label'**: Shows only the series label (default behavior)
- **'labelWithValue'**: Shows the label with aggregate value in parentheses like "My Data ($5,000)"

**Example Usage:**

```tsx
const config = new ChartConfiguration({
  legendLabelFormat: 'labelWithValue',
  yAxisUnit: 'currency'  // Formats the aggregate value as currency
})
```

This will display legend labels like:
- "Payer A ($15,000)"
- "Payer B ($8,500)"
- "Other ($2,300)"

**Value Formatting:**
- The aggregate value is calculated by summing all data points for each series
- Values are formatted using the `yAxisUnit` setting (e.g., 'currency', 'count', 'percentage')
- If no `yAxisUnit` is specified, values are displayed as plain numbers
- Formatting uses the same i18n translation keys as tooltips and Y-axis labels

**Best for:**
- Financial reports where totals are important
- Dashboards where users need quick access to aggregated values
- Multi-series charts where relative magnitude matters
- Print reports where detailed breakdowns are valuable

### Tooltip Configuration

```tsx
tooltipZeroHandling: 'hide' | 'show' | 'smart' // Zero value handling (default: 'smart')
```

- **'hide'**: Always hide zero values
- **'show'**: Always show zero values  
- **'smart'**: Hide zeros but show if only value (prevents empty tooltips)

### Animation and Margins

```tsx
isAnimationActive: boolean                // Enable/disable animations (default: true)
margin: {                                 // Chart margins (default: { left: 12, right: 12 })
  top?: number
  right?: number  
  bottom?: number
  left?: number
}
```

## Component Props

### ChartProps Interface

```tsx
interface ChartProps {
  chart: ChartDataBaseEntity              // Required: Chart data entity
  className?: string                      // Optional: CSS classes for wrapper
  config?: ChartConfiguration             // Optional: Visual configuration
  testId?: string                         // Optional: Test ID for testing
}
```

## Legend Features

### Automatic Overflow Detection

The component automatically detects when legend items exceed available width and moves excess items to a popover:

```tsx
// Legend with automatic overflow handling
const config = new ChartConfiguration({
  legendMaxWidth: 'auto',      // Detects parent width
  legendLabelMaxWidth: 120,    // Truncates long labels
})
```

### Custom Width Control

```tsx
// Fixed maximum width
const config = new ChartConfiguration({
  legendMaxWidth: 400,         // 400px maximum
})

// No width constraints (for print)
const config = new ChartConfiguration({
  legendMaxWidth: 'none',      // No limits
})
```

### Responsive Behavior

The component uses ResizeObserver to automatically recalculate legend layout when the container size changes.

## Integration Examples

### With WidgetChart (Internal)

The WidgetChart component demonstrates how to integrate with existing systems:

```tsx
// WidgetChart creates configuration based on printing context
const chartConfig = new ChartConfiguration({
  type: chartType,
  showYAxis: isPrinting,
  xAxisMaxTicks: isPrinting ? 31 : 6,
  legendAlign: isPrinting ? 'right' : 'center',
  legendMaxWidth: isPrinting ? 'none' : 'auto',
  // ... other print-specific configurations
})

return (
  <Chart 
    chart={chartData}
    config={chartConfig}
    testId={`dashboard-kpi-widget--${widget.id}--chart`}
  />
)
```

### Migration from Legacy API

If you have existing code using the old prop-based API:

```tsx
// Old way (no longer supported)
<Chart
  chart={chartData}
  type="bar"
  showYAxis={true}
  legendAlign="left"
  // ... many other props
/>

// New way
const config = new ChartConfiguration({
  type: 'bar',
  showYAxis: true,
  legendAlign: 'left',
  // ... other configurations
})

<Chart 
  chart={chartData}
  config={config}
/>
```

## Technical Details

- Built on top of [Recharts](https://recharts.org/) for chart rendering
- Uses `@ailevate/design-system` components for UI elements (Popover, Button, Tooltip)
- Integrates with the existing `ChartDataBaseEntity` data model
- Supports internationalization through react-i18next
- Performance optimized with useCallback and proper ResizeObserver cleanup
- Fully typed with TypeScript for better developer experience

## Best Practices

1. **Start Simple**: Use the minimal API (`<Chart chart={data} />`) and add configuration as needed
2. **Use Configuration Objects**: For complex charts, create reusable ChartConfiguration instances
3. **Consider Print Mode**: Use `legendMaxWidth: 'none'` for print stylesheets
4. **Test Responsiveness**: Verify legend behavior across different container sizes
5. **Internationalization**: Ensure chart labels support your i18n requirements
