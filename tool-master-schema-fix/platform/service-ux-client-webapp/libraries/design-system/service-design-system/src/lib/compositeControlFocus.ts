export const COMPOSITE_CONTROL_ACCESSORY_FOCUS_SCOPE = 'accessory'

/**
 * Composite controls use a large wrapper focus indicator for the primary field.
 * When an accessory button receives keyboard focus, suppress the wrapper
 * indicator so only the focused accessory shows one.
 *
 * Implemented with a real CSS `outline` rather than a Tailwind `ring`
 * (box-shadow). These fields live inside drawer/dialog sheets that slide in via
 * `transform`, so the subtree sits on its own GPU compositing layer; on
 * Windows/Linux hardware compositing, adding/removing a box-shadow ring on
 * focus/blur leaves stale paint ("ghost lines") behind. Outlines are not
 * affected by that repaint bug and follow border-radius in all current
 * browsers. Keep this as `outline-*`; do not revert to `ring-*`.
 *
 * `outline-none` is the base on purpose: Tailwind defines it as
 * `outline: 2px solid transparent; outline-offset: 2px` — i.e. it supplies the
 * solid style/width/offset — and `outline-ring` then overrides only the color
 * (its declaration is emitted last, so it wins). Bare `outline` (just
 * `outline-style: solid`) is NOT reliably present in the build, so don't use it.
 *
 * Spatial footprint is identical to the old `ring-2 ring-offset-2`, so existing
 * focus-ring bleed accommodations (e.g. DrawerContent's `-mx-1`) still apply.
 */
export const COMPOSITE_CONTROL_FIELD_FOCUS_RING_CLASSES =
  'data-[focus-within]:outline-none data-[focus-within]:outline-2 data-[focus-within]:outline-offset-2 data-[focus-within]:outline-ring [&:has([data-focus-scope=accessory]:focus-visible)]:outline-0'

/**
 * Accessory controls render an inset focus indicator so it remains visible
 * inside overflow-hidden field groups.
 */
// Accessory buttons intentionally bleed ~2px past the field group's clip
// box (their intrinsic height exceeds the group's content box and the
// overflow-hidden group crops them flush). Any edge-hugging indicator
// (inset ring included) loses its top/bottom lines to that crop, so the
// indicator is an outline pulled INSIDE the box with a negative offset —
// it renders fully within the visible area on all four sides. The Button
// base's own offset ring is zeroed alongside.
export const COMPOSITE_CONTROL_ACCESSORY_BUTTON_FOCUS_CLASSES =
  'focus-visible:outline-none focus-visible:outline-2 focus-visible:-outline-offset-4 focus-visible:outline-ring focus-visible:bg-accent data-[focus-visible]:ring-0 data-[focus-visible]:ring-offset-0'

export const COMPOSITE_CONTROL_ACCESSORY_ARIA_BUTTON_FOCUS_CLASSES =
  'data-[focus-visible]:outline-none data-[focus-visible]:outline-2 data-[focus-visible]:-outline-offset-4 data-[focus-visible]:outline-ring data-[focus-visible]:bg-accent data-[focus-visible]:ring-0 data-[focus-visible]:ring-offset-0'
