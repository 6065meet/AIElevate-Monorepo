import type { ReactNode } from 'react'
import { createPortal } from 'react-dom'
import { cn } from '@/service-design-system/lib/utils'
import { FieldSelectors } from '@/service-design-system/selectors/components'

export type LabelPosition =
  | 'top-left'
  | 'top-center'
  | 'top-right'
  | 'bottom-left'
  | 'bottom-center'
  | 'bottom-right'
  | 'inline-before'
  | 'inline-after'

export type LabelSize = 'sm' | 'md' | 'lg' | undefined

export interface PositionableLabelProps {
  /** The label content to display */
  label?: ReactNode
  /** Position of the label relative to the control */
  position?: LabelPosition
  /** Size of the label - affects text size (sm: text-xs, md: text-sm, lg: text-base, undefined: text-xs) */
  size?: LabelSize
  /** ID for the label element */
  labelId?: string
  /** Override the default data-testid selector for the label */
  testId?: string
  /** Set the data-testid-key attribute for the label */
  testIdKey?: string
  /** Function to call when the label is clicked - typically used to focus the associated control */
  onLabelClick?: () => void
  /** Additional className for the label element */
  labelClassName?: string
  /** Additional className for the label container */
  containerClassName?: string
  /** The HTML 'for' attribute to associate the label with a form control */
  htmlFor?: string
  /** Whether this is for a read-only field - renders as span instead of label */
  isReadOnly?: boolean
  /** Optional portal target for rendering the label container outside its parent tree */
  labelPortalTarget?: Element | null
}

/**
 * Hook to get the size-based text classes for labels
 * Follows the same pattern as StyledFieldGroup's useEffectiveTriggerTextClasses
 */
export function useLabelSizeClasses(size?: LabelSize) {
  return {
    'text-xs': size === 'sm' || size === undefined,
    'text-sm': size === 'md',
    'text-base': size === 'lg'
  }
}

/**
 * Converts Button size values to LabelSize values
 * Button uses: 'default' | 'sm' | 'lg' | 'icon' | undefined
 * PositionableLabel uses: 'sm' | 'md' | 'lg' | undefined
 */
export function convertButtonSizeToLabelSize(
  buttonSize?: string | null
): LabelSize {
  switch (buttonSize) {
    case 'sm':
      return 'sm'
    case 'default':
    case 'md': // Support 'md' for components like BasicDateRangePicker
      return 'md'
    case 'lg':
      return 'lg'
    case 'icon':
      return 'sm' // Icon buttons are typically small, so use sm for labels
    default:
      return 'md' // Default to medium size for consistency with other form controls
  }
}

/**
 * A reusable label component that can be positioned around or inline with an associated form control.
 * Supports multiple label positions (top, bottom, inline) and size-based typography, and can be wired to
 * a control via the `htmlFor` attribute and click handler for accessibility and usability.
 *
 * When `isReadOnly` is true, the label is rendered as a span with paragraph-style text instead of a
 * `<label>` element, to better reflect that the associated field is not editable while still displaying
 * descriptive text.
 */
export function PositionableLabel({
  label,
  position = 'top-left',
  size,
  labelId,
  testId,
  testIdKey,
  onLabelClick,
  labelClassName,
  containerClassName,
  htmlFor,
  isReadOnly = false,
  labelPortalTarget
}: PositionableLabelProps) {
  const sizeClasses = useLabelSizeClasses(size)

  // When read-only, use paragraph-like styling (text-sm, text-muted-foreground)
  // Otherwise use label styling
  const className = isReadOnly
    ? cn('text-sm text-muted-foreground', labelClassName)
    : cn(
        'text-label cursor-default font-medium leading-none data-[disabled]:cursor-not-allowed data-[disabled]:opacity-70 group-data-[invalid]:text-destructive',
        sizeClasses,
        labelClassName
      )

  const labelElement =
    htmlFor && !isReadOnly ? (
      <label
        id={labelId}
        htmlFor={htmlFor}
        className={className}
        data-testid={testId || FieldSelectors.label}
        data-testid-key={testIdKey}
        onClick={onLabelClick}
      >
        {label}
      </label>
    ) : (
      /* biome-ignore lint/a11y/noStaticElementInteractions: the onClick is not required for keyboard use, it is just a way of mimicking native label */
      <span
        id={labelId}
        className={className}
        data-testid={testId || FieldSelectors.label}
        data-testid-key={testIdKey}
        onClick={onLabelClick}
      >
        {label}
      </span>
    )

  // Determine positioning classes based on position
  const getPositionClasses = () => {
    switch (position) {
      case 'top-left':
        return 'flex justify-start'
      case 'top-center':
        return 'flex justify-center'
      case 'top-right':
        return 'flex justify-end'
      case 'bottom-left':
        return 'flex justify-start'
      case 'bottom-center':
        return 'flex justify-center'
      case 'bottom-right':
        return 'flex justify-end'
      case 'inline-before':
      case 'inline-after':
        return 'flex items-center'
      default:
        return 'flex justify-start'
    }
  }

  if (!label) return null

  const labelContainer = (
    <div className={cn(getPositionClasses(), containerClassName)}>
      {labelElement}
    </div>
  )

  if (labelPortalTarget) {
    return createPortal(labelContainer, labelPortalTarget)
  }

  return labelContainer
}

/**
 * Hook to determine when and where to render the label based on its position
 */
export function useLabelPlacement(position: LabelPosition = 'top-left') {
  return {
    shouldRenderBefore:
      position.startsWith('top-') || position === 'inline-before',
    shouldRenderAfter:
      position.startsWith('bottom-') || position === 'inline-after',
    isInline: position === 'inline-before' || position === 'inline-after',
    isVertical: position.startsWith('top-') || position.startsWith('bottom-')
  }
}

/**
 * Utility function to get the container classes for components that use PositionableLabel
 */
export function getLabelContainerClasses(
  position: LabelPosition = 'top-left',
  additionalClasses?: string
) {
  const isInline = position === 'inline-before' || position === 'inline-after'
  const isVertical =
    position.startsWith('top-') || position.startsWith('bottom-')

  return cn(
    'gap-2',
    {
      // Inline: label beside the control, but allowed to WRAP so that when the row
      // is too narrow the label drops onto its own line (above for inline-before,
      // below for inline-after) instead of forcing the control to overflow.
      'flex flex-wrap items-center': isInline,
      // Handle vertical positioning
      'flex flex-col': isVertical
    },
    additionalClasses
  )
}
