/**
 * Discrete width tiers for overlay surfaces (Tooltip, Popover). Using a named
 * `size` instead of ad-hoc `max-w-*`/`style` overrides keeps overlay widths
 * consistent across the app.
 *
 * `none` applies no width cap (the surface grows to fit its content — the legacy
 * behavior, e.g. picker dropdowns that size themselves to their trigger).
 */
export type OverlaySize = 'none' | 'sm' | 'md' | 'lg' | 'xl'

// Standard Tailwind max-width utilities (not arbitrary values) so the rule is
// reliably present in every consumer's generated CSS — these classes are used
// broadly across the app, whereas an arbitrary `max-w-[…]` unique to this file
// can be missed by incremental content scanning.
const OVERLAY_MAX_WIDTH_CLASSES: Record<OverlaySize, string> = {
  none: '',
  sm: 'max-w-xs', // 20rem / 320px
  md: 'max-w-sm', // 24rem / 384px
  lg: 'max-w-md', // 28rem / 448px
  xl: 'max-w-lg' // 32rem / 512px
}

/**
 * Returns the `max-width` utility class for a given overlay size. Content wraps
 * once it exceeds the cap; below it, the surface stays as narrow as its content.
 */
export function getOverlayMaxWidthClass(size: OverlaySize = 'none'): string {
  return OVERLAY_MAX_WIDTH_CLASSES[size]
}
