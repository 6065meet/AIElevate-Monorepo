# Ailevate Design System — Color Tokens

_Updated: 2026-07-15_

Auto-generated from Figma. Import `design-system-tokens.css` into your project to use these as CSS custom properties.

```css
@import 'design-system-tokens.css';
```

**Usage:**
```css
.my-element {
  color: var(--tokens-base-text);
  background: var(--tokens-base-bg);
  border: 1px solid var(--tokens-base-border);
}
```

Dark mode activates automatically via `prefers-color-scheme`, or set `data-theme="dark"` on `<html>` to control it manually.

---

## Semantic Tokens

Use these in your components. They switch automatically between light and dark mode.

### NAV

| Token | CSS Variable | Light | Dark |
|-------|-------------|-------|------|
| `active-bg` | `var(--nav-active-bg)` | `primary/primary-50` | `secondary/secondary-700` |
| `text` | `var(--nav-text)` | `neutral/neutral-900` | `neutral/neutral-50` |
| `bg` | `var(--nav-bg)` | `neutral/neutral-00` | `neutral/neutral-950` |
| `head` | `var(--nav-head)` | `neutral/neutral-800` | `neutral/neutral-00` |
| `text-sub` | `var(--nav-text-sub)` | `neutral/neutral-700` | `neutral/neutral-200` |
| `hover-bg` | `var(--nav-hover-bg)` | `neutral/neutral-50` | `neutral/neutral-700` |

### BASE

| Token | CSS Variable | Light | Dark |
|-------|-------------|-------|------|
| `border` | `var(--base-border)` | `neutral/neutral-200` | `neutral/neutral-800` |
| `icons` | `var(--base-icons)` | `neutral/neutral-700` | `neutral/neutral-200` |
| `text` | `var(--base-text)` | `neutral/neutral-900` | `color-white` |
| `text-invert` | `var(--base-text-invert)` | `neutral/neutral-00` | `neutral/neutral-900` |
| `bg` | `var(--base-bg)` | `color-white` | `neutral/neutral-900` |
| `bg-page` | `var(--base-bg-page)` | `neutral/neutral-50` | `neutral/neutral-900` |
| `border-sub` | `var(--base-border-sub)` | `neutral/neutral-100` | `neutral/neutral-600` |
| `footer` | `var(--base-footer)` | `secondary/secondary-800` | `secondary/secondary-950` |
| `icons-sub` | `var(--base-icons-sub)` | `neutral/neutral-600` | `neutral/neutral-50` |
| `tooltip-bg` | `var(--base-tooltip-bg)` | `neutral/neutral-00` | `neutral/neutral-800` |
| `tooltip-border` | `var(--base-tooltip-border)` | `tokens/base/border` | `tokens/base/border` |
| `card` | `var(--base-card)` | `color-white` | `neutral/neutral-950` |
| `text-50` | `var(--base-text-50)` | `neutral/neutral-700` | `neutral/neutral-200` |
| `column-header` | `var(--base-column-header)` | `neutral/neutral-50` | `neutral/neutral-900` |
| `column-button` | `var(--base-column-button)` | `neutral/neutral-50` | `neutral/neutral-800` |
| `bg-drawer` | `var(--base-bg-drawer)` | `neutral/neutral-00` | `neutral/neutral-800` |
| `check` | `var(--base-check)` | `primary/primary-400` | `secondary/secondary-500` |

### LOGO

| Token | CSS Variable | Light | Dark |
|-------|-------------|-------|------|
| `text` | `var(--logo-text)` | `secondary/secondary-800` | `color-white` |

### BUTTON

| Token | CSS Variable | Light | Dark |
|-------|-------------|-------|------|
| `primary.primary-disabled-bg` | `var(--button-primary-primary-disabled-bg)` | `tokens/disabled/disabled-bg` | `tokens/disabled/disabled-bg` |
| `primary.primary-bg` | `var(--button-primary-primary-bg)` | `primary/primary-500` | `primary/primary-500` |
| `primary.primary-active-bg` | `var(--button-primary-primary-active-bg)` | `primary/primary-400` | `primary/primary-400` |
| `primary.primary-base` | `var(--button-primary-primary-base)` | `primary/primary-500` | `primary/primary-500` |
| `text-base` | `var(--button-text-base)` | `neutral/neutral-00` | `neutral/neutral-00` |
| `light-primary.light-primary-border` | `var(--button-light-primary-light-primary-border)` | `primary/primary-500` | `primary/primary-400` |
| `light-primary.light-primary-text` | `var(--button-light-primary-light-primary-text)` | `primary/primary-500` | `primary/primary-400` |
| `light-primary.light-primary-active-bg` | `var(--button-light-primary-light-primary-active-bg)` | `primary/primary-50` | `tokens/base/bg` |
| `light-primary.light-primary-disabled-text` | `var(--button-light-primary-light-primary-disabled-text)` | `tokens/disabled/disabled-bg` | `tokens/disabled/disabled-bg` |
| `light-primary.light-primary-disabled-border` | `var(--button-light-primary-light-primary-disabled-border)` | `tokens/disabled/disabled-border` | `tokens/disabled/disabled-border` |
| `light-primary.light-primary-disabled-icon` | `var(--button-light-primary-light-primary-disabled-icon)` | `tokens/disabled/disabled-light-text-icon` | `tokens/disabled/disabled-light-text-icon` |
| `light-primary.light-primary-icon` | `var(--button-light-primary-light-primary-icon)` | `primary/primary-500` | `primary/primary-400` |
| `destruct.destruct-bg` | `var(--button-destruct-destruct-bg)` | `red/red-500` | `red/red-500` |
| `destruct.destruct-hover-bg` | `var(--button-destruct-destruct-hover-bg)` | `red/red-400` | `red/red-400` |
| `destruct.destruct-text` | `var(--button-destruct-destruct-text)` | `tokens/disabled/disabled-text-icon` | `tokens/disabled/disabled-text-icon` |
| `destruct.destruct-disabled-bg` | `var(--button-destruct-destruct-disabled-bg)` | `tokens/disabled/disabled-bg` | `tokens/disabled/disabled-bg` |
| `destruct.destruct-base` | `var(--button-destruct-destruct-base)` | `red/red-500` | `red/red-500` |
| `light-destruct.light-destruct-text` | `var(--button-light-destruct-light-destruct-text)` | `red/red-500` | `red/red-300` |
| `light-destruct.light-destruct-border` | `var(--button-light-destruct-light-destruct-border)` | `red/red-500` | `red/red-400` |
| `light-destruct.light-destruct-hover-bg` | `var(--button-light-destruct-light-destruct-hover-bg)` | `red/red-50` | `red/red-900` |
| `light-destruct.light-destruct-disabled-text` | `var(--button-light-destruct-light-destruct-disabled-text)` | `tokens/disabled/disabled-light-text-icon` | `tokens/disabled/disabled-light-text-icon` |
| `light-destruct.light-destruct-disabled-border` | `var(--button-light-destruct-light-destruct-disabled-border)` | `tokens/disabled/disabled-border` | `tokens/disabled/disabled-border` |
| `light-destruct.light-destruct-disabled-icon` | `var(--button-light-destruct-light-destruct-disabled-icon)` | `tokens/disabled/disabled-light-text-icon` | `tokens/disabled/disabled-light-text-icon` |
| `light-destruct.light-destruct-icon` | `var(--button-light-destruct-light-destruct-icon)` | `red/red-500` | `red/red-300` |
| `secondary.primary-base` | `var(--button-secondary-primary-base)` | `secondary/secondary-800` | `secondary/secondary-600` |
| `secondary.primary-bg` | `var(--button-secondary-primary-bg)` | `secondary/secondary-800` | `secondary/secondary-600` |
| `secondary.primary-active-bg` | `var(--button-secondary-primary-active-bg)` | `secondary/secondary-700` | `secondary/secondary-500` |
| `secondary.primary-disabled-bg` | `var(--button-secondary-primary-disabled-bg)` | `tokens/disabled/disabled-bg` | `tokens/disabled/disabled-bg` |
| `light-secondary.light-primary-text` | `var(--button-light-secondary-light-primary-text)` | `secondary/secondary-800` | `secondary/secondary-200` |
| `light-secondary.light-primary-icon` | `var(--button-light-secondary-light-primary-icon)` | `secondary/secondary-800` | `secondary/secondary-200` |
| `light-secondary.light-primary-active-bg` | `var(--button-light-secondary-light-primary-active-bg)` | `secondary/secondary-50` | `secondary/secondary-900` |
| `light-secondary.light-primary-border` | `var(--button-light-secondary-light-primary-border)` | `secondary/secondary-800` | `secondary/secondary-400` |
| `light-secondary.light-primary-disabled-text` | `var(--button-light-secondary-light-primary-disabled-text)` | `tokens/disabled/disabled-light-text-icon` | `tokens/disabled/disabled-light-text-icon` |
| `light-secondary.light-primary-disabled-icon` | `var(--button-light-secondary-light-primary-disabled-icon)` | `tokens/disabled/disabled-light-text-icon` | `tokens/disabled/disabled-light-text-icon` |
| `light-secondary.light-primary-disabled-border` | `var(--button-light-secondary-light-primary-disabled-border)` | `tokens/disabled/disabled-border` | `tokens/disabled/disabled-border` |
| `mono.mono-text` | `var(--button-mono-mono-text)` | `secondary/secondary-800` | `neutral/neutral-00` |
| `mono.mono-icon` | `var(--button-mono-mono-icon)` | `secondary/secondary-800` | `neutral/neutral-00` |
| `mono.mono-hover-bg` | `var(--button-mono-mono-hover-bg)` | `neutral/neutral-50` | `neutral/neutral-800` |
| `mono.mono-disabled-text` | `var(--button-mono-mono-disabled-text)` | `tokens/disabled/disabled-light-text-icon` | `tokens/disabled/disabled-light-text-icon` |
| `mono.mono--disabled-icon` | `var(--button-mono-mono--disabled-icon)` | `tokens/disabled/disabled-light-text-icon` | `tokens/disabled/disabled-light-text-icon` |
| `mono.mono-border` | `var(--button-mono-mono-border)` | `tokens/neutral/border` | `tokens/neutral/border` |
| `link.mono-text` | `var(--button-link-mono-text)` | `secondary/secondary-600` | `secondary/secondary-400` |
| `link.mono-icon` | `var(--button-link-mono-icon)` | `secondary/secondary-600` | `secondary/secondary-400` |
| `link.mono-hover` | `var(--button-link-mono-hover)` | `secondary/secondary-700` | `secondary/secondary-300` |
| `link.mono-disabled-text` | `var(--button-link-mono-disabled-text)` | `tokens/disabled/disabled-light-text-icon` | `tokens/disabled/disabled-light-text-icon` |
| `link.mono--disabled-icon` | `var(--button-link-mono--disabled-icon)` | `tokens/disabled/disabled-light-text-icon` | `tokens/disabled/disabled-light-text-icon` |

### PANEL

| Token | CSS Variable | Light | Dark |
|-------|-------------|-------|------|
| `bg` | `var(--panel-bg)` | `neutral/neutral-100` | `neutral/neutral-900` |
| `head` | `var(--panel-head)` | `neutral/neutral-200` | `neutral/neutral-500` |

### FORM

| Token | CSS Variable | Light | Dark |
|-------|-------------|-------|------|
| `text-label` | `var(--form-text-label)` | `neutral/neutral-700` | `neutral/neutral-200` |
| `field-bg` | `var(--form-field-bg)` | `neutral/neutral-50` | `neutral/neutral-800` |
| `text-placeholder` | `var(--form-text-placeholder)` | `neutral/neutral-400` | `neutral/neutral-500` |
| `tag-bg` | `var(--form-tag-bg)` | `neutral/neutral-100` | `neutral/neutral-100` |

### DISABLED

| Token | CSS Variable | Light | Dark |
|-------|-------------|-------|------|
| `disabled-bg` | `var(--disabled-disabled-bg)` | `neutral/neutral-200` | `neutral/neutral-700` |
| `disabled-text-icon` | `var(--disabled-disabled-text-icon)` | `neutral/neutral-400` | `neutral/neutral-500` |
| `disabled-border` | `var(--disabled-disabled-border)` | `neutral/neutral-200` | `neutral/neutral-700` |
| `disabled-light-text-icon` | `var(--disabled-disabled-light-text-icon)` | `neutral/neutral-400` | `neutral/neutral-600` |

### SUCCESS

| Token | CSS Variable | Light | Dark |
|-------|-------------|-------|------|
| `bg` | `var(--success-bg)` | `green/green-100` | `green/green-600` |
| `bg-50` | `var(--success-bg-50)` | `green/green-50` | `green/green-700` |
| `border` | `var(--success-border)` | `green/green-300` | `green/green-700` |
| `icon` | `var(--success-icon)` | `green/green-500` | `green/green-400` |
| `text` | `var(--success-text)` | `green/green-600` | `green/green-300` |
| `hover` | `var(--success-hover)` | `green/green-200` | `green/green-800` |
| `text-strong` | `var(--success-text-strong)` | `green/green-800` | `green/green-200` |
| `border-50` | `var(--success-border-50)` | `green/green-100` | `green/green-900` |

### WARN

| Token | CSS Variable | Light | Dark |
|-------|-------------|-------|------|
| `bg` | `var(--warn-bg)` | `yellow/yellow-100` | `yellow/yellow-700` |
| `bg-50` | `var(--warn-bg-50)` | `yellow/yellow-50` | `yellow/yellow-800` |
| `border` | `var(--warn-border)` | `yellow/yellow-300` | `yellow/yellow-800` |
| `icon` | `var(--warn-icon)` | `yellow/yellow-600` | `yellow/yellow-400` |
| `text` | `var(--warn-text)` | `yellow/yellow-700` | `yellow/yellow-200` |
| `hover` | `var(--warn-hover)` | `yellow/yellow-200` | `yellow/yellow-800` |
| `text-strong` | `var(--warn-text-strong)` | `yellow/yellow-800` | `yellow/yellow-100` |
| `border-50` | `var(--warn-border-50)` | `yellow/yellow-100` | `yellow/yellow-900` |

### ERROR

| Token | CSS Variable | Light | Dark |
|-------|-------------|-------|------|
| `bg` | `var(--error-bg)` | `red/red-100` | `red/red-700` |
| `bg-50` | `var(--error-bg-50)` | `red/red-50` | `red/red-800` |
| `border` | `var(--error-border)` | `red/red-300` | `red/red-700` |
| `hover` | `var(--error-hover)` | `red/red-200` | `red/red-800` |
| `text` | `var(--error-text)` | `red/red-500` | `red/red-200` |
| `icon` | `var(--error-icon)` | `red/red-500` | `red/red-400` |
| `text-strong` | `var(--error-text-strong)` | `red/red-800` | `red/red-100` |
| `border-50` | `var(--error-border-50)` | `red/red-100` | `red/red-800` |

### INFO

| Token | CSS Variable | Light | Dark |
|-------|-------------|-------|------|
| `bg` | `var(--info-bg)` | `secondary/secondary-100` | `secondary/secondary-700` |
| `bg-50` | `var(--info-bg-50)` | `secondary/secondary-50` | `secondary/secondary-800` |
| `border` | `var(--info-border)` | `secondary/secondary-300` | `secondary/secondary-700` |
| `icon` | `var(--info-icon)` | `secondary/secondary-600` | `secondary/secondary-400` |
| `text` | `var(--info-text)` | `secondary/secondary-600` | `secondary/secondary-200` |
| `hover` | `var(--info-hover)` | `secondary/secondary-200` | `secondary/secondary-800` |
| `text-strong` | `var(--info-text-strong)` | `secondary/secondary-800` | `secondary/secondary-100` |
| `border-50` | `var(--info-border-50)` | `secondary/secondary-100` | `secondary/secondary-900` |

### NEUTRAL

| Token | CSS Variable | Light | Dark |
|-------|-------------|-------|------|
| `bg` | `var(--neutral-bg)` | `neutral/neutral-00` | `neutral/neutral-700` |
| `bg-50` | `var(--neutral-bg-50)` | `neutral/neutral-50` | `neutral/neutral-800` |
| `border` | `var(--neutral-border)` | `neutral/neutral-200` | `neutral/neutral-700` |
| `icon` | `var(--neutral-icon)` | `neutral/neutral-600` | `neutral/neutral-400` |
| `text` | `var(--neutral-text)` | `neutral/neutral-600` | `neutral/neutral-200` |
| `hover` | `var(--neutral-hover)` | `neutral/neutral-100` | `neutral/neutral-700` |
| `text-strong` | `var(--neutral-text-strong)` | `neutral/neutral-800` | `neutral/neutral-100` |
| `border-50` | `var(--neutral-border-50)` | `neutral/neutral-100` | `neutral/neutral-900` |

### BRAND

| Token | CSS Variable | Light | Dark |
|-------|-------------|-------|------|
| `bg-50` | `var(--brand-bg-50)` | `primary/primary-50` | `primary/primary-800` |
| `border` | `var(--brand-border)` | `primary/primary-200` | `primary/primary-700` |
| `icon` | `var(--brand-icon)` | `primary/primary-600` | `primary/primary-400` |
| `text` | `var(--brand-text)` | `primary/primary-600` | `primary/primary-200` |
| `text-strong` | `var(--brand-text-strong)` | `primary/primary-800` | `primary/primary-100` |
| `hover` | `var(--brand-hover)` | `primary/primary-100` | `primary/primary-700` |
| `border-50` | `var(--brand-border-50)` | `primary/primary-100` | `primary/primary-900` |
| `bg` | `var(--brand-bg)` | `primary/primary-100` | `primary/primary-700` |

### ACCENTS

| Token | CSS Variable | Light | Dark |
|-------|-------------|-------|------|
| `purple.bg-50` | `var(--accents-purple-bg-50)` | `purple/purple-50` | `purple/purple-800` |
| `purple.border` | `var(--accents-purple-border)` | `purple/purple-200` | `purple/purple-700` |
| `purple.icon` | `var(--accents-purple-icon)` | `purple/purple-600` | `purple/purple-400` |
| `purple.text` | `var(--accents-purple-text)` | `purple/purple-600` | `purple/purple-200` |
| `purple.text-strong` | `var(--accents-purple-text-strong)` | `purple/purple-800` | `purple/purple-100` |
| `purple.hover` | `var(--accents-purple-hover)` | `purple/purple-100` | `purple/purple-700` |
| `purple.bg` | `var(--accents-purple-bg)` | `purple/purple-100` | `purple/purple-700` |
| `teal.hover` | `var(--accents-teal-hover)` | `teal/teal-100` | `teal/teal-700` |
| `teal.border` | `var(--accents-teal-border)` | `teal/teal-200` | `teal/teal-700` |
| `teal.text-strong` | `var(--accents-teal-text-strong)` | `teal/teal-800` | `teal/teal-100` |
| `teal.text` | `var(--accents-teal-text)` | `teal/teal-700` | `teal/teal-200` |
| `teal.icon` | `var(--accents-teal-icon)` | `teal/teal-600` | `teal/teal-400` |
| `teal.bg-50` | `var(--accents-teal-bg-50)` | `teal/teal-50` | `teal/teal-800` |
| `teal.bg` | `var(--accents-teal-bg)` | `teal/teal-100` | `teal/teal-700` |
| `violet.bg-50` | `var(--accents-violet-bg-50)` | `violet/violet-50` | `violet/violet-800` |
| `violet.border` | `var(--accents-violet-border)` | `violet/violet-200` | `violet/violet-700` |
| `violet.icon` | `var(--accents-violet-icon)` | `violet/violet-600` | `violet/violet-400` |
| `violet.text` | `var(--accents-violet-text)` | `violet/violet-600` | `violet/violet-200` |
| `violet.text-strong` | `var(--accents-violet-text-strong)` | `violet/violet-800` | `violet/violet-200` |
| `violet.hover` | `var(--accents-violet-hover)` | `violet/violet-100` | `violet/violet-700` |
| `violet.bg` | `var(--accents-violet-bg)` | `violet/violet-100` | `violet/violet-700` |
| `lagoon.bg-50` | `var(--accents-lagoon-bg-50)` | `lagoon/lagoon-50` | `lagoon/lagoon-800` |
| `lagoon.border` | `var(--accents-lagoon-border)` | `lagoon/lagoon-200` | `lagoon/lagoon-700` |
| `lagoon.icon` | `var(--accents-lagoon-icon)` | `lagoon/lagoon-600` | `lagoon/lagoon-400` |
| `lagoon.text` | `var(--accents-lagoon-text)` | `lagoon/lagoon-600` | `lagoon/lagoon-200` |
| `lagoon.text-strong` | `var(--accents-lagoon-text-strong)` | `lagoon/lagoon-800` | `lagoon/lagoon-100` |
| `lagoon.hover` | `var(--accents-lagoon-hover)` | `lagoon/lagoon-100` | `lagoon/lagoon-700` |
| `lagoon.bg` | `var(--accents-lagoon-bg)` | `lagoon/lagoon-100` | `lagoon/lagoon-700` |
| `brown.bg-50` | `var(--accents-brown-bg-50)` | `brown/brown-50` | `brown/brown-800` |
| `brown.border` | `var(--accents-brown-border)` | `brown/brown-200` | `brown/brown-700` |
| `brown.icon` | `var(--accents-brown-icon)` | `brown/brown-600` | `brown/brown-400` |
| `brown.text` | `var(--accents-brown-text)` | `brown/brown-600` | `brown/brown-200` |
| `brown.text-strong` | `var(--accents-brown-text-strong)` | `brown/brown-800` | `brown/brown-100` |
| `brown.hover` | `var(--accents-brown-hover)` | `brown/brown-100` | `brown/brown-700` |
| `brown.bg` | `var(--accents-brown-bg)` | `brown/brown-100` | `brown/brown-700` |

### CHART

| Token | CSS Variable | Light | Dark |
|-------|-------------|-------|------|
| `surface.gridline` | `var(--chart-surface-gridline)` | `neutral/neutral-100` | `neutral/neutral-700` |
| `surface.baseline` | `var(--chart-surface-baseline)` | `neutral/neutral-300` | `neutral/neutral-700` |
| `surface.axis-text` | `var(--chart-surface-axis-text)` | `neutral/neutral-600` | `neutral/neutral-400` |
| `surface.axis-text-strong` | `var(--chart-surface-axis-text-strong)` | `neutral/neutral-800` | `neutral/neutral-200` |
| `quantitative.positive` | `var(--chart-quantitative-positive)` | `green/green-600` | `green/green-400` |
| `quantitative.warning` | `var(--chart-quantitative-warning)` | `yellow/yellow-500` | `yellow/yellow-400` |
| `quantitative.neutral` | `var(--chart-quantitative-neutral)` | `neutral/neutral-500` | `neutral/neutral-400` |
| `quantitative.negative` | `var(--chart-quantitative-negative)` | `red/red-600` | `red/red-400` |
| `line chart.sparkline` | `var(--chart-line-chart-sparkline)` | `green/green-500` | `green/green-400` |
| `line chart.area-fill-top` | `var(--chart-line-chart-area-fill-top)` | `0.2` | `0.2` |
| `line chart.area-fill-bottom` | `var(--chart-line-chart-area-fill-bottom)` | `0` | `0` |
| `line chart.area-fill-angle` | `var(--chart-line-chart-area-fill-angle)` | `180` | `180` |
| `line chart.area-stroke-width` | `var(--chart-line-chart-area-stroke-width)` | `2.5` | `2.5` |

---

## Primitive Palette

Base color values. Prefer semantic tokens in components — use primitives only when no semantic token fits.

### primary

| Token | CSS Variable | Value |
|-------|-------------|-------|
| `primary.primary-50` | `var(--primary-primary-50)` | `#fbeeea` |
| `primary.primary-100` | `var(--primary-primary-100)` | `#f7ddd4` |
| `primary.primary-200` | `var(--primary-primary-200)` | `#f0baa8` |
| `primary.primary-300` | `var(--primary-primary-300)` | `#e8987d` |
| `primary.primary-400` | `var(--primary-primary-400)` | `#e07552` |
| `primary.primary-500` | `var(--primary-primary-500)` | `#d95326` |
| `primary.primary-600` | `var(--primary-primary-600)` | `#ad421f` |
| `primary.primary-700` | `var(--primary-primary-700)` | `#823217` |
| `primary.primary-800` | `var(--primary-primary-800)` | `#57210f` |
| `primary.primary-900` | `var(--primary-primary-900)` | `#2b1108` |
| `primary.primary-950` | `var(--primary-primary-950)` | `#160804` |

### secondary

| Token | CSS Variable | Value |
|-------|-------------|-------|
| `secondary.secondary-50` | `var(--secondary-secondary-50)` | `#ebf1fa` |
| `secondary.secondary-100` | `var(--secondary-secondary-100)` | `#d9e4f1` |
| `secondary.secondary-200` | `var(--secondary-secondary-200)` | `#b3c7e5` |
| `secondary.secondary-300` | `var(--secondary-secondary-300)` | `#8cabd9` |
| `secondary.secondary-400` | `var(--secondary-secondary-400)` | `#668fcc` |
| `secondary.secondary-500` | `var(--secondary-secondary-500)` | `#4073bf` |
| `secondary.secondary-600` | `var(--secondary-secondary-600)` | `#295aa3` |
| `secondary.secondary-700` | `var(--secondary-secondary-700)` | `#1f437a` |
| `secondary.secondary-800` | `var(--secondary-secondary-800)` | `#142d52` |
| `secondary.secondary-900` | `var(--secondary-secondary-900)` | `#0a1629` |
| `secondary.secondary-950` | `var(--secondary-secondary-950)` | `#050b14` |

### neutral

| Token | CSS Variable | Value |
|-------|-------------|-------|
| `neutral.neutral-00` | `var(--neutral-neutral-00)` | `#fafafa` |
| `neutral.neutral-50` | `var(--neutral-neutral-50)` | `#f3f2f2` |
| `neutral.neutral-100` | `var(--neutral-neutral-100)` | `#e6e5e5` |
| `neutral.neutral-200` | `var(--neutral-neutral-200)` | `#cdcbcc` |
| `neutral.neutral-300` | `var(--neutral-neutral-300)` | `#b4b1b3` |
| `neutral.neutral-400` | `var(--neutral-neutral-400)` | `#9b979a` |
| `neutral.neutral-500` | `var(--neutral-neutral-500)` | `#827d82` |
| `neutral.neutral-600` | `var(--neutral-neutral-600)` | `#676369` |
| `neutral.neutral-700` | `var(--neutral-neutral-700)` | `#4c4a4f` |
| `neutral.neutral-800` | `var(--neutral-neutral-800)` | `#28272a` |
| `neutral.neutral-900` | `var(--neutral-neutral-900)` | `#18191b` |
| `neutral.neutral-950` | `var(--neutral-neutral-950)` | `#0c0d0d` |

### green

| Token | CSS Variable | Value |
|-------|-------------|-------|
| `green.green-50` | `var(--green-green-50)` | `#f7fbf7` |
| `green.green-100` | `var(--green-green-100)` | `#eef6ee` |
| `green.green-200` | `var(--green-green-200)` | `#ddecdd` |
| `green.green-300` | `var(--green-green-300)` | `#bedcbe` |
| `green.green-400` | `var(--green-green-400)` | `#89bf89` |
| `green.green-500` | `var(--green-green-500)` | `#519751` |
| `green.green-600` | `var(--green-green-600)` | `#376737` |
| `green.green-700` | `var(--green-green-700)` | `#234023` |
| `green.green-800` | `var(--green-green-800)` | `#152615` |
| `green.green-900` | `var(--green-green-900)` | `#0c160c` |
| `green.green-950` | `var(--green-green-950)` | `#060c06` |

### yellow

| Token | CSS Variable | Value |
|-------|-------------|-------|
| `yellow.yellow-50` | `var(--yellow-yellow-50)` | `#fef9e7` |
| `yellow.yellow-100` | `var(--yellow-yellow-100)` | `#fcf3cf` |
| `yellow.yellow-200` | `var(--yellow-yellow-200)` | `#fae89e` |
| `yellow.yellow-300` | `var(--yellow-yellow-300)` | `#f7dc6e` |
| `yellow.yellow-400` | `var(--yellow-yellow-400)` | `#f5d03d` |
| `yellow.yellow-500` | `var(--yellow-yellow-500)` | `#f2c40d` |
| `yellow.yellow-600` | `var(--yellow-yellow-600)` | `#c49b08` |
| `yellow.yellow-700` | `var(--yellow-yellow-700)` | `#917108` |
| `yellow.yellow-800` | `var(--yellow-yellow-800)` | `#614a05` |
| `yellow.yellow-900` | `var(--yellow-yellow-900)` | `#302403` |
| `yellow.yellow-950` | `var(--yellow-yellow-950)` | `#181201` |

### red

| Token | CSS Variable | Value |
|-------|-------------|-------|
| `red.950` | `var(--red-950)` | `#090201` |
| `red.red-50` | `var(--red-red-50)` | `#fcefee` |
| `red.red-100` | `var(--red-red-100)` | `#f4c6c2` |
| `red.red-200` | `var(--red-red-200)` | `#ed9e97` |
| `red.red-300` | `var(--red-red-300)` | `#e5766c` |
| `red.red-400` | `var(--red-red-400)` | `#dd4d40` |
| `red.red-500` | `var(--red-red-500)` | `#c73123` |
| `red.red-600` | `var(--red-red-600)` | `#9c261c` |
| `red.red-700` | `var(--red-red-700)` | `#77160d` |
| `red.red-800` | `var(--red-red-800)` | `#491308` |
| `red.red-900` | `var(--red-red-900)` | `#1c0503` |

### purple

| Token | CSS Variable | Value |
|-------|-------------|-------|
| `purple.purple-50` | `var(--purple-purple-50)` | `#f5eff6` |
| `purple.purple-100` | `var(--purple-purple-100)` | `#ecdcef` |
| `purple.purple-200` | `var(--purple-purple-200)` | `#d6bddb` |
| `purple.purple-300` | `var(--purple-purple-300)` | `#c29cc9` |
| `purple.purple-400` | `var(--purple-purple-400)` | `#ad7ab8` |
| `purple.purple-500` | `var(--purple-purple-500)` | `#9959a6` |
| `purple.purple-600` | `var(--purple-purple-600)` | `#7a4785` |
| `purple.purple-700` | `var(--purple-purple-700)` | `#5c3663` |
| `purple.purple-800` | `var(--purple-purple-800)` | `#3d2442` |
| `purple.purple-900` | `var(--purple-purple-900)` | `#1f1221` |
| `purple.purple-950` | `var(--purple-purple-950)` | `#0f0911` |

### brown

| Token | CSS Variable | Value |
|-------|-------------|-------|
| `brown.brown-50` | `var(--brown-brown-50)` | `#f6f3ef` |
| `brown.brown-100` | `var(--brown-brown-100)` | `#efe5dc` |
| `brown.brown-200` | `var(--brown-brown-200)` | `#dbccbd` |
| `brown.brown-300` | `var(--brown-brown-300)` | `#c9b39c` |
| `brown.brown-400` | `var(--brown-brown-400)` | `#b8997a` |
| `brown.brown-500` | `var(--brown-brown-500)` | `#a68059` |
| `brown.brown-600` | `var(--brown-brown-600)` | `#856647` |
| `brown.brown-700` | `var(--brown-brown-700)` | `#634936` |
| `brown.brown-800` | `var(--brown-brown-800)` | `#423324` |
| `brown.brown-900` | `var(--brown-brown-900)` | `#211912` |
| `brown.brown-950` | `var(--brown-brown-950)` | `#110d09` |

### color-white

| Token | CSS Variable | Value |
|-------|-------------|-------|
| `color-white` | `var(--color-white)` | `#ffffff` |

### violet

| Token | CSS Variable | Value |
|-------|-------------|-------|
| `violet.violet-50` | `var(--violet-violet-50)` | `#f7eef5` |
| `violet.violet-100` | `var(--violet-violet-100)` | `#eeddeb` |
| `violet.violet-200` | `var(--violet-violet-200)` | `#debad8` |
| `violet.violet-300` | `var(--violet-violet-300)` | `#ce98c5` |
| `violet.violet-400` | `var(--violet-violet-400)` | `#bd75b1` |
| `violet.violet-500` | `var(--violet-violet-500)` | `#ac539d` |
| `violet.violet-600` | `var(--violet-violet-600)` | `#8a427e` |
| `violet.violet-700` | `var(--violet-violet-700)` | `#67325e` |
| `violet.violet-800` | `var(--violet-violet-800)` | `#56294f` |
| `violet.violet-900` | `var(--violet-violet-900)` | `#34192f` |
| `violet.violet-950` | `var(--violet-violet-950)` | `#110810` |

### teal

| Token | CSS Variable | Value |
|-------|-------------|-------|
| `teal.teal-50` | `var(--teal-teal-50)` | `#edf7f5` |
| `teal.teal-100` | `var(--teal-teal-100)` | `#c9e8e3` |
| `teal.teal-200` | `var(--teal-teal-200)` | `#a6d9d0` |
| `teal.teal-300` | `var(--teal-teal-300)` | `#84cabe` |
| `teal.teal-400` | `var(--teal-teal-400)` | `#5ebaab` |
| `teal.teal-500` | `var(--teal-teal-500)` | `#3fa695` |
| `teal.teal-600` | `var(--teal-teal-600)` | `#318174` |
| `teal.teal-700` | `var(--teal-teal-700)` | `#206055` |
| `teal.teal-800` | `var(--teal-teal-800)` | `#1a4d44` |
| `teal.teal-900` | `var(--teal-teal-900)` | `#133933` |
| `teal.teal-950` | `var(--teal-teal-950)` | `#061311` |

### lagoon

| Token | CSS Variable | Value |
|-------|-------------|-------|
| `lagoon.lagoon-50` | `var(--lagoon-lagoon-50)` | `#ebf6fa` |
| `lagoon.lagoon-100` | `var(--lagoon-lagoon-100)` | `#d6edf5` |
| `lagoon.lagoon-200` | `var(--lagoon-lagoon-200)` | `#addbeb` |
| `lagoon.lagoon-300` | `var(--lagoon-lagoon-300)` | `#85c9e0` |
| `lagoon.lagoon-400` | `var(--lagoon-lagoon-400)` | `#5cb8d6` |
| `lagoon.lagoon-500` | `var(--lagoon-lagoon-500)` | `#33a6cc` |
| `lagoon.lagoon-600` | `var(--lagoon-lagoon-600)` | `#2985a3` |
| `lagoon.lagoon-700` | `var(--lagoon-lagoon-700)` | `#1f637a` |
| `lagoon.lagoon-800` | `var(--lagoon-lagoon-800)` | `#144252` |
| `lagoon.lagoon-900` | `var(--lagoon-lagoon-900)` | `#0a2129` |
| `lagoon.lagoon-950` | `var(--lagoon-lagoon-950)` | `#051114` |