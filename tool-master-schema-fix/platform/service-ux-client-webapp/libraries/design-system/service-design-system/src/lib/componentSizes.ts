/**
 * Centralized component size system
 * This file provides consistent sizing across all form controls and components
 * based on the Button component's size system where 'default' maps to 'md'
 *
 * Icon Sizing Approach:
 * - Icon containers use Tailwind dimension classes (w-6, h-6, etc.) with p-1 padding
 * - Icons themselves use explicit numeric size prop (e.g., size={16})
 * - Note: className="w-full h-full" doesn't work with lucide-react because SVG elements
 *   have hardcoded width/height attributes (default 24px) that override CSS classes
 */

/**
 * Standardized size type for all components
 * 'md' is the standard/default size that all components should use
 */
export type ComponentSize = 'sm' | 'md' | 'lg' | 'icon'

type ComponentSizeMetrics = {
  inlinePaddingPx: number
  iconRightOffsetPx: number
  iconTopOffsetPx: number
  iconContainerSizePx: number
  clearButtonContainerSizePx: number
  clearButtonIconSizePx: number
  overlayTopInsetPx: number
  overlayBottomInsetPx: number
  trailingIconPaddingClass: string
}

const TRAILING_ICON_BUFFER_PX = 1
const COMPONENT_SIZE_METRICS: Record<ComponentSize, ComponentSizeMetrics> = {
  sm: {
    inlinePaddingPx: 8,
    iconRightOffsetPx: 6,
    iconTopOffsetPx: 4,
    iconContainerSizePx: 24,
    clearButtonContainerSizePx: 24,
    clearButtonIconSizePx: 14,
    overlayTopInsetPx: 5,
    overlayBottomInsetPx: 5,
    trailingIconPaddingClass: 'pr-[31px]'
  },
  md: {
    inlinePaddingPx: 16,
    iconRightOffsetPx: 6,
    iconTopOffsetPx: 6,
    iconContainerSizePx: 24,
    clearButtonContainerSizePx: 24,
    clearButtonIconSizePx: 16,
    overlayTopInsetPx: 7,
    overlayBottomInsetPx: 7,
    trailingIconPaddingClass: 'pr-[31px]'
  },
  lg: {
    inlinePaddingPx: 16,
    iconRightOffsetPx: 6,
    iconTopOffsetPx: 4,
    iconContainerSizePx: 32,
    clearButtonContainerSizePx: 32,
    clearButtonIconSizePx: 24,
    overlayTopInsetPx: 10,
    overlayBottomInsetPx: 10,
    trailingIconPaddingClass: 'pr-[39px]'
  },
  icon: {
    inlinePaddingPx: 8,
    iconRightOffsetPx: 6,
    iconTopOffsetPx: 4,
    iconContainerSizePx: 24,
    clearButtonContainerSizePx: 24,
    clearButtonIconSizePx: 14,
    overlayTopInsetPx: 5,
    overlayBottomInsetPx: 5,
    trailingIconPaddingClass: 'pr-[31px]'
  }
}

function getComponentSizeMetrics(
  size: ComponentSize = 'md'
): ComponentSizeMetrics {
  return COMPONENT_SIZE_METRICS[size]
}

/**
 * Size classes for consistent component styling based on Button's implementation
 * These classes match the Button component's size variants for consistency
 */
export const COMPONENT_SIZE_CLASSES = {
  sm: {
    height: 'h-8',
    minHeight: 'min-h-8',
    padding: 'px-2',
    text: 'text-xs'
  },
  md: {
    height: 'h-9',
    minHeight: 'min-h-9',
    padding: 'px-4',
    text: 'text-sm'
  },
  lg: {
    height: 'h-10',
    minHeight: 'min-h-10',
    padding: 'px-4',
    text: 'text-base'
  },
  icon: {
    height: 'size-9',
    minHeight: 'min-h-9',
    padding: 'p-0',
    text: 'text-sm'
  }
} as const

/**
 * Get consistent height class for any component size
 */
export function getHeightClass(size: ComponentSize = 'md'): string {
  return COMPONENT_SIZE_CLASSES[size].height
}

/**
 * Get consistent min-height class for any component size
 */
export function getMinHeightClass(size: ComponentSize = 'md'): string {
  return COMPONENT_SIZE_CLASSES[size].minHeight
}

/**
 * Get consistent padding class for any component size
 */
export function getPaddingClass(size: ComponentSize = 'md'): string {
  return COMPONENT_SIZE_CLASSES[size].padding
}

/**
 * Get consistent text size class for any component size
 */
export function getTextClass(size: ComponentSize = 'md'): string {
  return COMPONENT_SIZE_CLASSES[size].text
}

/**
 * Get consistent positioning classes for icons/buttons in form controls
 * All icon containers have p-1 (4px) padding, so positioning accounts for this:
 * Formula: top = (field_height / 2) - padding - (icon_size / 2)
 * - sm (h-8/32px field, 16px icon, 4px padding): top-1 (4px)
 * - md (h-9/36px field, 16px icon, 4px padding): top-1.5 (6px)
 * - lg (h-10/40px field, 24px icon, 4px padding): top-1 (4px)
 * @returns Positioning classes (right, top)
 */
export function getIconPositionClasses(size: ComponentSize = 'md'): string {
  switch (size) {
    case 'sm':
    case 'icon':
      return 'right-1.5 top-1' // Centers 16px icon with 4px padding in 32px field
    case 'md':
      return 'right-1.5 top-1.5' // Centers 16px icon with 4px padding in 36px field
    case 'lg':
      return 'right-1.5 top-1' // Centers 24px icon with 4px padding in 40px field
    default:
      return 'right-1.5 top-1.5'
  }
}

/**
 * Get consistent positioning classes for a leading (left-side) icon in form
 * controls, e.g. TextField's type icon (search/email/etc.). Vertical
 * centering uses a transform rather than a fixed top offset so it centers
 * correctly regardless of the slot's intrinsic content size.
 * @returns Positioning classes (left, vertical-center transform)
 */
export function getLeadingIconPositionClasses(
  size: ComponentSize = 'md'
): string {
  switch (size) {
    case 'sm':
    case 'icon':
      return 'left-2 top-1/2 -translate-y-1/2'
    case 'lg':
      return 'left-3 top-1/2 -translate-y-1/2'
    default:
      return 'left-2.5 top-1/2 -translate-y-1/2'
  }
}

/**
 * Get consistent dimensions for icon containers in form controls
 * These dimensions include p-1 (4px) padding on all sides (8px total).
 * Icons use explicit size prop (lucide-react size={14}) since w-full h-full doesn't override SVG attributes.
 * Target icon sizes: sm=14px, md=16px, lg=24px
 * Container sizes: sm/md=24px (14-16px icon + padding), lg=32px (24px + padding)
 * @returns Tailwind classes for height and width of the icon container
 */
export function getIconDimensionClasses(size: ComponentSize = 'md'): string {
  switch (size) {
    case 'sm':
    case 'icon':
    case 'md':
      return 'w-6 h-6' // 24px container = 16px icon + 8px padding
    case 'lg':
      return 'w-8 h-8' // 32px container = 24px icon + 8px padding
    default:
      return 'w-6 h-6'
  }
}

/**
 * Get the icon container dimension as a single `size-*` utility rather than
 * separate `w-*`/`h-*` classes. Same pixel values as getIconDimensionClasses,
 * but use this specifically when overriding a component whose own default
 * sizing is also expressed as `size-*` (e.g. TooltipButton's `size-5`) —
 * tailwind-merge only treats classes within the same utility family
 * (`size-*` vs `size-*`) as conflicting, so a `w-6 h-6` override would not
 * replace an existing `size-5` and both would reach the stylesheet.
 */
export function getIconSizeClass(size: ComponentSize = 'md'): string {
  switch (size) {
    case 'sm':
    case 'icon':
    case 'md':
      return 'size-6' // 24px, matches getIconDimensionClasses
    case 'lg':
      return 'size-8' // 32px, matches getIconDimensionClasses
    default:
      return 'size-6'
  }
}

/**
 * Get dimensions for clear button containers
 * These dimensions include p-1 (4px) padding on all sides (8px total).
 * Clear buttons use the same sizing as regular icons for consistency.
 * Target icon sizes: sm=14px, md=16px, lg=24px
 * Container sizes: sm/md=24px (14-16px icon + padding), lg=32px (24px + padding)
 * @returns Tailwind classes for height and width of the clear button container
 */
export function getClearButtonDimensionClasses(
  size: ComponentSize = 'md'
): string {
  switch (size) {
    case 'sm':
    case 'icon':
    case 'md':
      return 'w-6 h-6' // 24px container = 16px icon + 8px padding
    case 'lg':
      return 'w-8 h-8' // 32px container = 24px icon + 8px padding
    default:
      return 'w-6 h-6'
  }
}

/**
 * Get the numeric icon size for clear buttons
 * This ensures all clear buttons use consistent icon sizing across the application
 * @param size - The component size
 * @returns Numeric pixel size for the icon (14px for sm, 16px for md, 24px for lg)
 */
export function getClearButtonIconSize(size: ComponentSize = 'md'): number {
  return getComponentSizeMetrics(size).clearButtonIconSizePx
}

/**
 * Get complete positioning and dimension classes for trailing icons in form controls
 * Combines position, dimension, and padding (p-1) for consistent icon containers
 * @returns Complete Tailwind classes string
 */
export function getIconContainerClasses(size: ComponentSize = 'md'): string {
  return `${getIconPositionClasses(size)} ${getIconDimensionClasses(size)} p-1`
}

/**
 * Get complete positioning and dimension classes for clear buttons
 * Uses smaller dimensions for md size to create a more subtle appearance
 * Includes p-1 padding for consistent behavior with other icon containers
 * @returns Complete Tailwind classes string
 */
export function getClearButtonContainerClasses(
  size: ComponentSize = 'md'
): string {
  return `${getIconPositionClasses(size)} ${getClearButtonDimensionClasses(size)} p-1`
}

/**
 * Get appropriate right padding for components with trailing absolutely-positioned icons
 * This prevents text from overlapping with chevrons or clear buttons
 * Calculation: right offset (6px from right-1.5) + container width + 1px buffer
 * - sm/md: 6px + 24px (w-6) + 1px = 31px
 * - lg: 6px + 32px (w-8) + 1px = 39px
 * @returns Tailwind padding class with exact pixel values for 1px buffer
 */
export function getTrailingIconPadding(size: ComponentSize = 'md'): string {
  return getComponentSizeMetrics(size).trailingIconPaddingClass
}

/**
 * Get positioning classes for a second trailing slot that sits immediately to
 * the left of the primary trailing slot (e.g. TextField's clear button
 * sitting just left of `endSlot`, rather than in its own default position).
 * Offset is one full slot width plus a small gap further from the edge than
 * the primary slot's `right-1.5`.
 */
export function getSecondaryTrailingIconPositionClasses(
  size: ComponentSize = 'md'
): string {
  // NOTE: these must be complete, literal Tailwind class strings (not built via
  // template-literal interpolation) — Tailwind's JIT scanner statically greps
  // source files for candidate class names and can't evaluate computed values,
  // so an interpolated `right-[${px}px]` silently generates no CSS at all.
  // Offset = primary slot's 6px edge margin + its 24px/32px width + 1px buffer.
  switch (size) {
    case 'sm':
    case 'icon':
      return 'right-[31px] top-1'
    case 'lg':
      return 'right-[39px] top-1'
    default:
      return 'right-[31px] top-1.5'
  }
}

/**
 * Get the right padding needed when TWO trailing slots are both showing at
 * once (e.g. TextField's clear button AND `endSlot`), so control text never
 * runs under either. Mirrors getTrailingIconPadding's single-slot formula,
 * doubled for the second slot's width plus its own buffer.
 */
export function getDoubleTrailingIconPadding(
  size: ComponentSize = 'md'
): string {
  // Literal strings for the same JIT-scanning reason as
  // getSecondaryTrailingIconPositionClasses above. Padding = 6px edge margin +
  // two 24px/32px slot widths + 1px buffer per slot.
  switch (size) {
    case 'sm':
    case 'icon':
    case 'md':
      return 'pr-[56px]'
    case 'lg':
      return 'pr-[72px]'
    default:
      return 'pr-[56px]'
  }
}

/**
 * Get the exact right padding value used by controls with trailing icons.
 * Use this when JS-positioned overlays need to reserve the same trailing space
 * as the Tailwind padding class returned by getTrailingIconPadding().
 */
export function getTrailingIconPaddingPixels(
  size: ComponentSize = 'md'
): number {
  const metrics = getComponentSizeMetrics(size)

  return (
    metrics.iconRightOffsetPx +
    metrics.iconContainerSizePx +
    TRAILING_ICON_BUFFER_PX
  )
}

/**
 * Insets for JS-positioned overlay content inside select-like controls.
 * This keeps overlays such as BasicPicker's tags-mode trigger aligned with the
 * same sizing metrics used by chevrons, clear buttons, and trigger padding.
 */
export function getSelectionControlOverlayInsets(size: ComponentSize = 'md'): {
  left: string
  right: string
  top: string
  bottom: string
  verticalPadding: number
} {
  const metrics = getComponentSizeMetrics(size)
  const trailingInset = getTrailingIconPaddingPixels(size)

  return {
    left: `${metrics.inlinePaddingPx}px`,
    right: `${trailingInset}px`,
    top: `${metrics.overlayTopInsetPx}px`,
    bottom: `${metrics.overlayBottomInsetPx}px`,
    verticalPadding: metrics.overlayTopInsetPx + metrics.overlayBottomInsetPx
  }
}

/**
 * Utility function to generate all size-related classes for form controls
 * Returns an object with conditional classes for easy use with cn() utility
 */
export function getSizeClasses(size: ComponentSize = 'md') {
  return {
    [getHeightClass(size)]: true,
    [getPaddingClass(size)]: true,
    [getTextClass(size)]: true
  }
}

/**
 * Special handling for input fields that need different padding when they have icons
 */
export function getInputSizeClasses(
  size: ComponentSize = 'md',
  hasIcon = false
) {
  const baseClasses = getSizeClasses(size)

  if (hasIcon) {
    // Adjust padding for icon inputs based on size
    const iconPadding = {
      'pl-7 pr-2 py-1': size === 'sm',
      'pl-8 pr-3 py-2': size === 'md',
      'pl-10 pr-4 py-3': size === 'lg',
      'pl-2 pr-2': size === 'icon'
    }

    // Remove default padding and add icon-specific padding
    const { [getPaddingClass(size)]: _, ...classesWithoutPadding } = baseClasses
    return {
      ...classesWithoutPadding,
      ...iconPadding
    }
  }

  return baseClasses
}

/**
 * Convert legacy size values to the standardized ComponentSize
 * This helps with migration from inconsistent size systems
 */
export function normalizeSize(size?: string | null): ComponentSize {
  switch (size) {
    case 'default':
      return 'md' // Button's 'default' maps to 'md'
    case 'small':
    case 'tiny':
    case 'micro':
      return 'sm'
    case 'large':
      return 'lg'
    case 'icon':
      return 'icon'
    case 'sm':
      return 'sm'
    case 'md':
      return 'md'
    case 'lg':
      return 'lg'
    default:
      return 'md' // Default to medium size
  }
}

/**
 * Convert ComponentSize back to Button's legacy size format for backwards compatibility
 * This is needed during the transition period
 */
export function toButtonSize(size: ComponentSize) {
  switch (size) {
    case 'md':
      return 'default' // Button still uses 'default' for medium
    case 'sm':
      return 'sm'
    case 'lg':
      return 'lg'
    case 'icon':
      return 'icon'
    default:
      return 'default'
  }
}

/**
 * Available component sizes array for use in Storybook controls and validation
 */
export const COMPONENT_SIZES: ComponentSize[] = ['sm', 'md', 'lg', 'icon']

/**
 * Legacy size arrays for backwards compatibility during migration
 */
export const LEGACY_BUTTON_SIZES = [
  undefined,
  'default',
  'md',
  'icon',
  'sm',
  'lg'
] as const
export const LEGACY_FORM_SIZES = ['sm', 'md', 'lg'] as const
