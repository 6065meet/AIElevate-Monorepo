import { Info } from 'lucide-react'
import type { ReactNode } from 'react'
import {
  Button,
  type ButtonProps
} from '@/service-design-system/components/current/buttons/Button/Button'
import {
  Tooltip,
  type TooltipProps,
  TooltipTrigger,
  type TooltipTriggerProps
} from '@/service-design-system/components/current/tooltips/Tooltip/Tooltip'
import { cn } from '@/service-design-system/lib/utils'
import { TooltipButtonSelectors } from '@/service-design-system/selectors/components'

/**
 * Default styling for the icon-only trigger. Kept minimal so the button reads as
 * an inline affordance (like the muted info icons throughout the app) while
 * preserving the focus ring inherited from the `unstyled` Button variant.
 */
const DEFAULT_TOOLTIP_BUTTON_CLASSES =
  'inline-flex size-5 shrink-0 items-center justify-center rounded-full cursor-help text-muted-foreground data-[hovered]:text-foreground'

export interface TooltipButtonProps extends Omit<ButtonProps, 'children'> {
  /** Content shown in the tooltip on hover and keyboard focus. */
  tooltip: ReactNode
  /**
   * Visible trigger content. Defaults to a small info icon.
   *
   * The default icon is decorative (`aria-hidden`), so the button needs an
   * accessible name: pass `aria-label`, or a string `tooltip` (used as the
   * fallback name). When you pass custom `children` that already contain text,
   * an `aria-label` is not required.
   */
  children?: ReactNode
  /** Delay in ms before the tooltip opens on hover. Defaults to 300. */
  tooltipDelay?: number
  /** Delay in ms before the tooltip closes after blur/leave. */
  tooltipCloseDelay?: number
  /** Placement of the tooltip relative to the trigger. */
  tooltipPlacement?: TooltipProps['placement']
  /**
   * Discrete width cap for the tooltip (`sm | md | lg | xl | none`). Defaults to
   * the Tooltip's own default (`md`). Prefer this over a `max-w-*` className.
   */
  tooltipSize?: TooltipProps['size']
  /**
   * Disables ONLY the tooltip; the button itself stays interactive. Useful when
   * the trigger must remain in the layout but the hint is momentarily
   * irrelevant.
   */
  isTooltipDisabled?: boolean
  /** Extra props forwarded to the underlying TooltipTrigger. */
  tooltipTriggerProps?: Omit<
    TooltipTriggerProps,
    'children' | 'delay' | 'closeDelay' | 'isDisabled'
  >
  /** Extra props forwarded to the Tooltip surface (e.g. offset, className). */
  tooltipProps?: Omit<TooltipProps, 'children' | 'placement'>
}

/**
 * A focusable button paired with a design-system Tooltip. The tooltip is
 * announced to screen readers (via `aria-describedby`) and shown on both mouse
 * hover and keyboard focus, making it accessible where a hover-only or a
 * disabled-button tooltip is not.
 *
 * Defaults to a small info icon, but any `children` can be supplied. For richer
 * or interactive help content, or for reliable touch support, prefer
 * `PopoverButton` (a tooltip cannot hold interactive content and does not open
 * on tap).
 *
 * @example
 * <TooltipButton tooltip="Only admins can edit this" />
 *
 * @example
 * <TooltipButton tooltip={<>See the <a href="/docs">docs</a></>} aria-label="Help">
 *   <HelpCircle className="size-4" />
 * </TooltipButton>
 */
export const TooltipButton = ({
  tooltip,
  children,
  tooltipDelay = 300,
  tooltipCloseDelay,
  tooltipPlacement,
  tooltipSize,
  isTooltipDisabled,
  tooltipTriggerProps,
  tooltipProps,
  variant = 'unstyled',
  className,
  'aria-label': ariaLabel,
  testId = TooltipButtonSelectors.trigger,
  testIdKey,
  ...buttonProps
}: TooltipButtonProps) => {
  const resolvedAriaLabel =
    ariaLabel ?? (typeof tooltip === 'string' ? tooltip : undefined)

  return (
    <TooltipTrigger
      delay={tooltipDelay}
      closeDelay={tooltipCloseDelay}
      isDisabled={isTooltipDisabled}
      {...tooltipTriggerProps}
    >
      <Button
        variant={variant}
        aria-label={resolvedAriaLabel}
        testId={testId}
        testIdKey={testIdKey}
        className={cn(
          variant === 'unstyled' && DEFAULT_TOOLTIP_BUTTON_CLASSES,
          className
        )}
        {...buttonProps}
      >
        {children ?? <Info aria-hidden="true" className="size-4" />}
      </Button>
      <Tooltip
        placement={tooltipPlacement}
        size={tooltipSize}
        {...tooltipProps}
      >
        {tooltip}
      </Tooltip>
    </TooltipTrigger>
  )
}
