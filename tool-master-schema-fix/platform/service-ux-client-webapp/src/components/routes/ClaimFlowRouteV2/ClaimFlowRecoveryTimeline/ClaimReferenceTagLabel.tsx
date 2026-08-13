import {
  BasicTag,
  BasicTagGroup,
  type BasicTagVariant,
  Link,
  Tooltip,
  TooltipTrigger
} from '@/service-design-system'
import {
  CLAIM_TAG_CHAR_WIDTH,
  CLAIM_TAG_HEIGHT,
  CLAIM_TAG_HORIZONTAL_PADDING,
  CLAIM_TAG_LANE_HEIGHT,
  CLAIM_TAG_MAX_WIDTH,
  CLAIM_TAG_TOP_GAP
} from './recoveryTimelineConstants'

interface ClaimReferenceTagLabelProps {
  viewBox?: { x: number; y: number; width: number; height: number }
  claimId: string
  displayId: string
  href: string
  variant: BasicTagVariant
  ariaLabel: string
  tooltipContent: React.ReactNode
  // Rendered chart width (px). When provided, the tag is clamped within the
  // chart so the right-most claim is never clipped at the edge.
  chartWidth?: number
  // Stacking row for this tag (0 = nearest the chart). Tags that would overlap
  // horizontally are pushed onto higher rows so they no longer collide.
  lane?: number
  // Whether this claim is currently active (hovered via the tag or its line).
  // Drives the shared tooltip's open state.
  hovered?: boolean
  // Reports hover/focus of the tag link so the line highlight and dots can sync.
  onHoverChange?: (claimId: string | null) => void
}

/**
 * Label rendered at the top of a Recharts vertical ReferenceLine. Renders a
 * design-system `BasicTag` inside an SVG `<foreignObject>`.
 */
export function ClaimReferenceTagLabel({
  viewBox,
  claimId,
  displayId,
  href,
  variant,
  ariaLabel,
  tooltipContent,
  chartWidth,
  lane = 0,
  hovered = false,
  onHoverChange
}: ClaimReferenceTagLabelProps) {
  if (!viewBox) return null

  // Estimated tag width, used only for positioning (foreignObject sizing,
  // centering on the reference line, and lane-overlap detection). Being a few px
  // off here is harmless. It must NOT drive truncation: the per-tag estimate has
  // no safety margin and is sensitive to the rendering environment (font not yet
  // loaded, OS font fallback, browser zoom), which caused short claim ids to
  // truncate in some browsers but not others.
  const width = Math.min(
    displayId.length * CLAIM_TAG_CHAR_WIDTH + CLAIM_TAG_HORIZONTAL_PADDING,
    CLAIM_TAG_MAX_WIDTH
  )

  // Center the tag on the reference line, then clamp it inside the chart bounds
  // so the right-most (or left-most) tag is never clipped at the edge.
  const centeredX = viewBox.x - width / 2
  const tagX =
    chartWidth && chartWidth > 0
      ? Math.max(0, Math.min(centeredX, chartWidth - width))
      : centeredX
  const tagY =
    viewBox.y -
    CLAIM_TAG_HEIGHT -
    CLAIM_TAG_TOP_GAP -
    lane * CLAIM_TAG_LANE_HEIGHT

  return (
    <foreignObject
      data-recovery-claim-tag={claimId}
      x={tagX}
      y={tagY}
      width={width}
      height={CLAIM_TAG_HEIGHT}
      style={{ overflow: 'visible' }}
    >
      {/* The wrapper reports hover/focus of the whole tag so the matching claim
          line highlight and active dots stay in sync; the tooltip itself opens
          via the controlled isOpen (driven by the tag or the line). */}
      {/* biome-ignore lint/a11y/noStaticElementInteractions: presentational wrapper that only observes hover/focus to sync the line highlight; the Link inside is the interactive control */}
      <span
        className="inline-flex"
        onMouseEnter={() => onHoverChange?.(claimId)}
        onMouseLeave={() => onHoverChange?.(null)}
        onFocus={() => onHoverChange?.(claimId)}
        onBlur={() => onHoverChange?.(null)}
      >
        <TooltipTrigger
          isOpen={hovered}
          onOpenChange={open => {
            if (!open) onHoverChange?.(null)
          }}
        >
          <Link href={href} aria-label={ariaLabel} variant="unstyled">
            <BasicTagGroup
              items={[{ id: displayId }]}
              aria-label={ariaLabel}
              isInteractive={false}
            >
              {() => (
                <BasicTag
                  variant={variant}
                  size="nano"
                  shape="tag"
                  // Truncate only at the real maximum, never at the per-tag
                  // estimate above. This lets the tag size to its content and
                  // ellipsize only when the id genuinely exceeds the cap, so
                  // normal-length ids render fully regardless of environment.
                  maxWidth={CLAIM_TAG_MAX_WIDTH}
                  textValue={displayId}
                >
                  {displayId}
                </BasicTag>
              )}
            </BasicTagGroup>
          </Link>
          <Tooltip>{tooltipContent}</Tooltip>
        </TooltipTrigger>
      </span>
    </foreignObject>
  )
}
