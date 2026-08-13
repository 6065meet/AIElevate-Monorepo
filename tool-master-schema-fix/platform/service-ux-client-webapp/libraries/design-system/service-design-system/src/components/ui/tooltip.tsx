import type { ComponentProps } from 'react'
import {
  Tooltip as AriaTooltip,
  type TooltipProps as AriaTooltipProps,
  TooltipTrigger as AriaTooltipTrigger,
  composeRenderProps
} from 'react-aria-components'
import {
  getOverlayMaxWidthClass,
  type OverlaySize
} from '@/service-design-system/lib/overlaySizes'
import { cn } from '@/service-design-system/lib/utils'
import { TooltipSelectors } from '@/service-design-system/selectors/components'

const TooltipTrigger = AriaTooltipTrigger

/**
 * The tooltip's visual surface, shared by the react-aria Tooltip and by
 * TooltipSurface so externally-positioned tooltips look identical.
 * `whitespace-normal` + a `size` width cap let long content wrap instead of
 * stretching the tooltip across the viewport.
 */
const tooltipSurfaceClassName =
  'z-50 overflow-hidden rounded-md border bg-token-base-tooltip-bg px-3 py-1.5 text-sm text-token-base-text shadow-md whitespace-normal'

type TooltipProps = AriaTooltipProps & {
  /** Discrete width cap for the tooltip. Defaults to `md`. */
  size?: OverlaySize
}

const Tooltip = ({
  className,
  offset = 4,
  size = 'md',
  ...props
}: TooltipProps) => (
  <AriaTooltip
    data-testid={TooltipSelectors.content}
    offset={offset}
    className={composeRenderProps(className, className =>
      cn(
        tooltipSurfaceClassName,
        getOverlayMaxWidthClass(size),
        'animate-in fade-in-0',
        /* Entering */
        'data-[entering]:zoom-in-95',
        /* Exiting */
        'data-[exiting]:animate-out data-[exiting]:fade-out-0 data-[exiting]:zoom-out-95',
        /* Placement */
        'data-[placement=bottom]:slide-in-from-top-2 data-[placement=left]:slide-in-from-right-2 data-[placement=right]:slide-in-from-left-2 data-[placement=top]:slide-in-from-bottom-2',
        className
      )
    )}
    {...props}
  />
)

type TooltipSurfaceProps = ComponentProps<'div'> & {
  /** Discrete width cap for the surface. Defaults to `none` (no cap). */
  size?: OverlaySize
}

/**
 * A statically rendered element with the design-system tooltip styling, for
 * hosts that position their own tooltip popups (e.g. a data-grid's custom
 * tooltip component) but should look identical to the react-aria Tooltip.
 */
const TooltipSurface = ({
  className,
  size = 'none',
  ...props
}: TooltipSurfaceProps) => (
  <div
    data-testid={TooltipSelectors.content}
    className={cn(tooltipSurfaceClassName, getOverlayMaxWidthClass(size), className)}
    {...props}
  />
)

export { Tooltip, TooltipSurface, TooltipTrigger }
