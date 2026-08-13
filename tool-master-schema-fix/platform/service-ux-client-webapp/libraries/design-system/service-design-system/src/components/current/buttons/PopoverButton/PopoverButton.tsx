import { Info } from 'lucide-react'
import type { ReactNode } from 'react'
import {
  Button,
  type ButtonProps
} from '@/service-design-system/components/current/buttons/Button/Button'
import {
  Popover,
  PopoverDialog,
  type PopoverProps,
  PopoverTrigger
} from '@/service-design-system/components/current/popovers/Popover/Popover'
import { cn } from '@/service-design-system/lib/utils'
import { PopoverButtonSelectors } from '@/service-design-system/selectors/components'

/** See TooltipButton — same minimal icon-trigger styling. */
const DEFAULT_POPOVER_BUTTON_CLASSES =
  'inline-flex size-5 shrink-0 items-center justify-center rounded-full text-muted-foreground data-[hovered]:text-foreground'

export interface PopoverButtonProps extends Omit<ButtonProps, 'children'> {
  /** Content rendered inside the popover dialog. */
  content: ReactNode
  /**
   * Visible trigger content. Defaults to a small info icon.
   *
   * The default icon is decorative (`aria-hidden`), so provide an `aria-label`
   * for the trigger. When you pass custom `children` that already contain text,
   * an `aria-label` is not required.
   */
  children?: ReactNode
  /**
   * Accessible label for the popover dialog itself. Falls back to the trigger's
   * `aria-label`. Give the dialog a name whenever its content is not
   * self-describing.
   */
  dialogAriaLabel?: string
  /** Placement of the popover relative to the trigger. */
  popoverPlacement?: PopoverProps['placement']
  /**
   * Discrete width cap for the popover (`sm | md | lg | xl | none`). Defaults to
   * `lg`. Prefer this over a `max-w-*` className.
   */
  popoverSize?: PopoverProps['size']
  /** Extra props forwarded to the Popover surface (e.g. offset, className). */
  popoverProps?: Omit<PopoverProps, 'children' | 'placement'>
  /** Additional classes for the dialog content wrapper. */
  dialogClassName?: string
  /** Controlled open state for the popover. */
  isOpen?: boolean
  /** Uncontrolled default open state for the popover. */
  defaultOpen?: boolean
  /** Called when the popover opens or closes. */
  onOpenChange?: (isOpen: boolean) => void
}

/**
 * A focusable button that opens a design-system Popover on press. Unlike
 * `TooltipButton`, a popover works on touch devices, can hold rich or
 * interactive content (links, buttons), manages focus, and dismisses on Escape
 * or outside click — at the cost of requiring an explicit press.
 *
 * Prefer `TooltipButton` for short, non-interactive supplementary text on a
 * control; prefer `PopoverButton` for longer/interactive help or when reliable
 * touch support matters.
 *
 * Defaults to a small info icon, but any `children` can be supplied.
 *
 * @example
 * <PopoverButton aria-label="About this metric" content={<MetricHelp />} />
 */
export const PopoverButton = ({
  content,
  children,
  dialogAriaLabel,
  popoverPlacement,
  popoverSize = 'lg',
  popoverProps,
  dialogClassName,
  isOpen,
  defaultOpen,
  onOpenChange,
  variant = 'unstyled',
  className,
  'aria-label': ariaLabel,
  testId = PopoverButtonSelectors.trigger,
  testIdKey,
  ...buttonProps
}: PopoverButtonProps) => {
  return (
    <PopoverTrigger
      isOpen={isOpen}
      defaultOpen={defaultOpen}
      onOpenChange={onOpenChange}
    >
      <Button
        variant={variant}
        aria-label={ariaLabel}
        testId={testId}
        testIdKey={testIdKey}
        className={cn(
          variant === 'unstyled' && DEFAULT_POPOVER_BUTTON_CLASSES,
          className
        )}
        {...buttonProps}
      >
        {children ?? <Info aria-hidden="true" className="size-4" />}
      </Button>
      <Popover
        placement={popoverPlacement}
        size={popoverSize}
        {...popoverProps}
      >
        <PopoverDialog
          aria-label={dialogAriaLabel ?? ariaLabel}
          className={cn('text-sm text-popover-foreground', dialogClassName)}
        >
          {content}
        </PopoverDialog>
      </Popover>
    </PopoverTrigger>
  )
}
