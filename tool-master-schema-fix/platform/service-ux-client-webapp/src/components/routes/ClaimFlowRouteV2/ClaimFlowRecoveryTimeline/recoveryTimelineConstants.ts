import type { BasicTagVariant } from '@/service-design-system'

export const CHART_HEIGHT = 240
export const CHART_TOP_MARGIN = 32
export const CHART_LEFT_MARGIN = 0
export const CHART_RIGHT_MARGIN = 0
export const CHART_X_AXIS_PADDING_LEFT = 20
export const CHART_Y_AXIS_WIDTH = 40

export const AGGREGATE_SERIES_KEY = '__aggregate__'
export const AGGREGATE_GRADIENT_ID = 'recovery-timeline-aggregate-gradient'

/**
 * Controls the visual stacking order of series in the chart and the matching
 * top-to-bottom display order in the BasicPicker and tooltip.
 *
 * 'desc' - largest series at the top of the visual stack (and top of lists).
 *          reverseStackOrder is set on <AreaChart> so declaration order
 *          (descending) becomes visual top-to-bottom descending.
 * 'asc'  - largest series at the base of the visual stack (conventional).
 *          reverseStackOrder is NOT set; tooltip and picker are reversed.
 *
 * Change this one constant to flip the order everywhere simultaneously.
 */
export const SERIES_STACK_ORDER: 'asc' | 'desc' = 'desc'

// Claim-tag layout. The tag itself is a `BasicTag size="nano"` rendered inside
// an SVG <foreignObject> so Recharts can position it; the foreignObject sizes
// must be large enough for the tag's content.
export const CLAIM_TAG_HEIGHT = 18
// Clearance between the tag and the claim line it labels. The nano tag renders a
// few px taller than CLAIM_TAG_HEIGHT, so this gap keeps the vertical line
// starting clearly below the tag instead of cutting through it.
export const CLAIM_TAG_TOP_GAP = 12
export const CLAIM_TAG_CHAR_WIDTH = 6.5
// Approx horizontal chrome of the nano BasicTag (px-standard 8px + 1px border
// per side ≈ 18px) plus a small buffer, so the estimated width below fits the
// rendered tag in more environments. Used for positioning only, not truncation.
export const CLAIM_TAG_HORIZONTAL_PADDING = 20

// Maximum rendered width (px) of a claim tag. Longer claim numbers are
// truncated with an ellipsis inside the tag; the full number stays available
// in the hover tooltip. Bounding the width keeps tags from overflowing the edge.
// Sized to fit ~4 more characters than the previous 140px so normal-length
// claim ids (with our standard suffixes) render without truncation by default.
export const CLAIM_TAG_MAX_WIDTH = 140 + 4 * CLAIM_TAG_CHAR_WIDTH

// Vertical step between stacked rows of claim tags. When two tags would overlap
// horizontally, the later one is pushed up by one CLAIM_TAG_LANE_HEIGHT so they
// no longer collide. The chart's top margin grows to fit the extra rows.
export const CLAIM_TAG_LANE_HEIGHT = 22
// Minimum horizontal spacing (px) two claim tags must keep before they are
// considered overlapping and pushed onto separate rows.
export const CLAIM_TAG_LANE_MIN_GAP = 4

// Claim-line hover affordance. A wider transparent hit area makes the thin claim
// line easy to hover; while hovered (or while the tag is hovered/focused) a
// semi-transparent highlight band is drawn over the line. Matches Figma:
// 0.25rem band, rgba(253, 231, 211, 0.25).
export const CLAIM_LINE_HIT_WIDTH = 16
export const CLAIM_LINE_HIGHLIGHT_WIDTH = 4
export const CLAIM_LINE_HIGHLIGHT_FILL = 'rgba(253, 231, 211, 0.25)'

// Horizontal reference-line tag layout. Tags are left-aligned 4 px from the
// Y-axis line (matching the Figma spec). The foreignObject is sized generously
// so the tag text is never clipped; overflow:visible handles the rest.
export const H_REF_TAG_HEIGHT = 20
export const H_REF_TAG_APPROX_WIDTH = 160
export const H_REF_TAG_LEFT_OFFSET = 4

// Shared dotted style for the allowed and recovered guide lines. Both lines use
// the same square-dot shape and spacing (a dash length equal to the stroke
// width gives square dots with the default butt linecap) and differ only in
// color, so they read as a matched pair.
export const H_REF_LINE_STROKE_WIDTH = 2
export const H_REF_LINE_DASHARRAY = '2 3'
// Gap between a horizontal reference-line tag and its line. The tag is pinned to
// its near edge (see HorizontalRefLineTagLabel) so this gap is identical for the
// allowed tag (above its line) and the recovered tag (below its line).
export const H_REF_TAG_VERTICAL_GAP = 3

// Vertical band (px) the recovered tag occupies below its line (its gap plus its
// height). When the recovered line sits this close to the chart floor, the tag
// would drop into the X-axis date labels. We then reserve this band below the
// axis and push the date labels down by the same amount so they clear the tag.
export const H_REF_TAG_FLOOR_BAND = H_REF_TAG_VERTICAL_GAP + H_REF_TAG_HEIGHT

// Approximate vertical space (px) Recharts reserves for the X axis (its line plus
// the date labels). Used only to estimate the plotted height when deciding
// whether the recovered guide is close enough to the floor to need the band.
export const X_AXIS_RESERVED_HEIGHT = 30

/**
 * Pastel BasicTag variants. The recovery timeline tags rotate through this
 * palette via a stable per-id hash so the same claim always renders with the
 * same color.
 */
export const CLAIM_TAG_PALETTE_VARIANTS: readonly BasicTagVariant[] = [
  'violet',
  'orange',
  'blue',
  'purple',
  'green',
  'yellow'
] as const

export const TRANS_BASE = 'routes.claimFlow.2.recoveryTimeline' as const
