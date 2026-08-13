import {
  Dialog as AriaDialog,
  type DialogProps as AriaDialogProps,
  DialogTrigger as AriaDialogTrigger,
  Popover as AriaPopover,
  type PopoverProps as AriaPopoverProps,
  composeRenderProps
} from 'react-aria-components'
import {
  getOverlayMaxWidthClass,
  type OverlaySize
} from '@/service-design-system/lib/overlaySizes'
import { cn } from '@/service-design-system/lib/utils'
import { PopoverSelectors } from '@/service-design-system/selectors/components'
import { getTestIdKey } from '@/service-design-system/selectors/helpers/getTestIdKey'

const PopoverTrigger = AriaDialogTrigger
type PopoverProps = AriaPopoverProps & {
  testId?: string
  testIdKey?: string
  /**
   * Discrete width cap for the popover. Defaults to `none` so surfaces that
   * size themselves (e.g. picker dropdowns matching their trigger width) are
   * unaffected.
   */
  size?: OverlaySize
}

const Popover = ({
  className,
  offset = 4,
  testId,
  testIdKey,
  size = 'none',
  ...props
}: PopoverProps) => (
  <AriaPopover
    data-testid={testId ?? PopoverSelectors.content}
    data-testid-key={getTestIdKey(testIdKey, props)}
    offset={offset}
    className={composeRenderProps(className, className =>
      cn(
        // Surface standardization (C4): interactive floating panels —
        // pickers, menus, selects — bind base/bg (pure white light /
        // neutral-900 dark), matching the menu bindings verified in the
        // Figma DataGrid comp (AI-14917). Informational floats (tooltips,
        // toasts) bind base/tooltip-bg; drawers get drawer-bg once it
        // reaches the token export.
        'z-50 rounded-md border bg-token-base-bg text-token-base-text shadow-md dark:shadow-[0_20px_48px_rgba(0,0,0,0.4),0_8px_20px_rgba(0,0,0,0.24)] outline-none',
        getOverlayMaxWidthClass(size),
        /* Entering */
        'data-[entering]:animate-in data-[entering]:fade-in-0 data-[entering]:zoom-in-95',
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

function PopoverDialog({ className, ...props }: AriaDialogProps) {
  return (
    // `outline-none`, NOT `outline outline-0`: cn()/tailwind-merge drops the
    // bare `outline`, leaving outline-style at the UA `:focus-visible` `auto`,
    // which paints a native focus ring. See ui/datefield.tsx for the full note.
    <AriaDialog className={cn('p-4 outline-none', className)} {...props} />
  )
}

export { Popover, PopoverTrigger, PopoverDialog }
