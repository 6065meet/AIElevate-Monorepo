import {
  BasicTag,
  BasicTagGroup,
  type BasicTagVariant,
  Tooltip,
  TooltipTrigger
} from '@/service-design-system'
import {
  H_REF_TAG_APPROX_WIDTH,
  H_REF_TAG_HEIGHT,
  H_REF_TAG_LEFT_OFFSET,
  H_REF_TAG_VERTICAL_GAP
} from './recoveryTimelineConstants'

interface HorizontalRefLineTagLabelProps {
  viewBox?: { x: number; y: number; width: number; height: number }
  label: string
  variant: BasicTagVariant
  below?: boolean
  tooltipContent?: React.ReactNode
}

/**
 * BasicTag label rendered on a horizontal Recharts ReferenceLine.
 * Left-aligned in the plot area, floating above (or below) the line.
 */
export function HorizontalRefLineTagLabel({
  viewBox,
  label,
  variant,
  below = false,
  tooltipContent
}: HorizontalRefLineTagLabelProps) {
  if (!viewBox) return null

  const tagX = viewBox.x + H_REF_TAG_LEFT_OFFSET

  // Position the foreignObject so its edge nearest the line is exactly
  // H_REF_TAG_VERTICAL_GAP away, then pin the tag to that near edge (bottom when
  // above the line, top when below). This keeps the visual gap between the tag
  // and its line identical above and below, independent of the tag's rendered
  // height (which is not exactly H_REF_TAG_HEIGHT). The tag overflows away from
  // the line if it is taller than the foreignObject.
  const tagY = below
    ? viewBox.y + H_REF_TAG_VERTICAL_GAP
    : viewBox.y - H_REF_TAG_HEIGHT - H_REF_TAG_VERTICAL_GAP

  return (
    <foreignObject
      x={tagX}
      y={tagY}
      width={H_REF_TAG_APPROX_WIDTH}
      height={H_REF_TAG_HEIGHT}
      style={{ overflow: 'visible' }}
    >
      <div className="relative" style={{ height: H_REF_TAG_HEIGHT }}>
        <div
          className="absolute left-0 inline-flex"
          style={below ? { top: 0 } : { bottom: 0 }}
        >
          <BasicTagGroup
            items={[{ id: label }]}
            aria-label={label}
            className="inline-flex"
          >
            {() =>
              tooltipContent != null ? (
                <TooltipTrigger delay={0} closeDelay={0}>
                  <BasicTag
                    variant={variant}
                    size="nano"
                    shape="tag"
                    isInteractive
                    textValue={label}
                  >
                    {label}
                  </BasicTag>
                  <Tooltip className="p-3">{tooltipContent}</Tooltip>
                </TooltipTrigger>
              ) : (
                <BasicTag
                  variant={variant}
                  size="nano"
                  shape="tag"
                  isInteractive
                  textValue={label}
                >
                  {label}
                </BasicTag>
              )
            }
          </BasicTagGroup>
        </div>
      </div>
    </foreignObject>
  )
}
