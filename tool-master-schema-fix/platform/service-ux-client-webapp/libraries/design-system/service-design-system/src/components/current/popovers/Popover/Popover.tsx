import type React from 'react'
import {
  Popover,
  PopoverDialog,
  PopoverTrigger
} from '@/service-design-system/components/ui/popover'
import { cn } from '@/service-design-system/lib/utils'

interface PopoverProps extends React.ComponentPropsWithoutRef<typeof Popover> {}

export interface ScrollablePopoverProps extends PopoverProps {
  /**
   * Optional extra className(s) applied to the inner scrollable div.
   * Use this to set a fixed cap (e.g. `max-h-[400px]`) when you do not want
   * the popover to grow to the full viewport-constrained height.
   */
  scrollClassName?: string
  /** The content to render inside the scrollable area. */
  children?: React.ReactNode
}

/**
 * A Popover that correctly constrains its height to the available viewport
 * space and makes its content independently scrollable with consistent
 * padding on all sides.
 *
 * Use this whenever you need a height-constrained, scrollable popover
 * instead of manually composing `Popover` + `PopoverDialog` with
 * `overflow-hidden`, `flex-col`, and `min-h-0` class combinations.
 */
export const ScrollablePopover = ({
  className,
  scrollClassName,
  children,
  ...props
}: ScrollablePopoverProps) => (
  <Popover
    className={cn('overflow-hidden flex flex-col', className)}
    {...props}
  >
    <PopoverDialog className="flex-1 min-h-0 p-0 overflow-hidden flex flex-col">
      <div className={cn('overflow-y-auto p-4', scrollClassName)}>
        {children}
      </div>
    </PopoverDialog>
  </Popover>
)

export type { PopoverProps }
export { Popover, PopoverDialog, PopoverTrigger }
