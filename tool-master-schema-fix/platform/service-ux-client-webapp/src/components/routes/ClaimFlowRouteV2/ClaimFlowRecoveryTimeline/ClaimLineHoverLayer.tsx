import {
  CLAIM_LINE_HIGHLIGHT_FILL,
  CLAIM_LINE_HIGHLIGHT_WIDTH,
  CLAIM_LINE_HIT_WIDTH
} from './recoveryTimelineConstants'

interface ClaimLineHoverLayerProps {
  viewBox?: { x: number; y: number; width: number; height: number }
  claimId: string
  hovered: boolean
  onHoverChange: (claimId: string | null) => void
  onActivate: () => void
}

/**
 * Renders the claim's vertical reference line together with a wide transparent
 * hit area and a semi-transparent highlight band. Hovering (or activating) the
 * hit area is reported up so the matching claim tag, tooltip and active dots can
 * react. Rendered as the label of a stroke-less ReferenceLine so it receives the
 * line's viewBox (x = line position, y/height = plot bounds).
 */
export function ClaimLineHoverLayer({
  viewBox,
  claimId,
  hovered,
  onHoverChange,
  onActivate
}: ClaimLineHoverLayerProps) {
  if (!viewBox) return null

  const top = viewBox.y
  const height = viewBox.height
  const highlightX = viewBox.x - CLAIM_LINE_HIGHLIGHT_WIDTH / 2
  const hitX = viewBox.x - CLAIM_LINE_HIT_WIDTH / 2

  return (
    <g>
      {hovered ? (
        <rect
          x={highlightX}
          y={top}
          width={CLAIM_LINE_HIGHLIGHT_WIDTH}
          height={height}
          fill={CLAIM_LINE_HIGHLIGHT_FILL}
          pointerEvents="none"
        />
      ) : null}

      <line
        x1={viewBox.x}
        x2={viewBox.x}
        y1={top}
        y2={top + height}
        stroke="var(--tokens-base-border)"
        strokeWidth={1}
        pointerEvents="none"
      />

      {/* biome-ignore lint/a11y/noAriaHiddenOnFocusable: decorative mouse-only hit area; the claim tag link is the keyboard/AT-accessible control for this claim */}
      <rect
        x={hitX}
        y={top}
        width={CLAIM_LINE_HIT_WIDTH}
        height={height}
        fill="transparent"
        style={{ cursor: 'pointer' }}
        aria-hidden="true"
        onMouseEnter={() => onHoverChange(claimId)}
        onMouseLeave={() => onHoverChange(null)}
        onClick={onActivate}
      />
    </g>
  )
}
