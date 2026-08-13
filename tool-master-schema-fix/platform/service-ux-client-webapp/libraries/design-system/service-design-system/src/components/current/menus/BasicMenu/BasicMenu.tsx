import type { VariantProps } from 'class-variance-authority'
import { MoreVerticalIcon } from 'lucide-react'
import type { ReactNode } from 'react'
import type {
  MenuProps as AriaMenuProps,
  MenuTriggerProps as AriaMenuTriggerProps
} from 'react-aria-components'
import type { buttonVariants } from '@/service-design-system/components/ui/button'
import {
  Button,
  type ButtonSubVariantType,
  Tooltip,
  type TooltipProps,
  TooltipTrigger,
  type TooltipTriggerProps
} from '@/service-design-system/index'
import { MenuSelectors } from '@/service-design-system/selectors/components'
import { Menu, MenuPopover, MenuTrigger } from '../Menu'

export interface BasicMenuProps<T>
  extends Omit<AriaMenuProps<T>, 'autoFocus'>,
    VariantProps<typeof buttonVariants>,
    Omit<AriaMenuTriggerProps, 'children'> {
  label?: React.ReactNode
  icon?: React.ReactNode // alias for iconBefore
  iconBefore?: React.ReactNode // alias for icon
  iconAfter?: React.ReactNode
  ariaLabel?: string
  isDisabled?: boolean
  buttonClassName?: string
  /**
   * Override the default data-testid selector for button, popover, and menu
   */
  testId?: string
  /**
   * Key identifier for data-testid-key attribute on button, popover, and menu
   */
  testIdKey?: string
  tooltip?: {
    trigger?: Omit<TooltipTriggerProps, 'children'>
    settings?: TooltipProps
    content: ReactNode
  }
  subVariant?: ButtonSubVariantType
  menuTriggerProps?: Omit<AriaMenuTriggerProps, 'children'>
}

export function BasicMenu<T extends object>({
  label,
  ariaLabel = 'Menu',
  children,
  variant = 'outline',
  subVariant,
  size,
  icon = <MoreVerticalIcon />,
  iconBefore,
  iconAfter,
  isDisabled,
  buttonClassName,
  testId,
  testIdKey,
  tooltip = {
    content: 'More...',
    trigger: {
      isDisabled: true
    }
  },
  menuTriggerProps,
  ...props
}: BasicMenuProps<T>) {
  const computedSize =
    size || ((iconBefore || icon) && !label ? 'icon' : undefined)
  // Prefer iconBefore if provided, otherwise use icon
  const iconToUse = iconBefore !== undefined ? iconBefore : icon

  return (
    <MenuTrigger {...menuTriggerProps}>
      <TooltipTrigger {...tooltip?.trigger}>
        <Button
          testId={testId || MenuSelectors.basic.trigger}
          testIdKey={testIdKey}
          variant={variant}
          size={computedSize}
          aria-label={ariaLabel}
          iconBefore={iconToUse}
          iconAfter={iconAfter}
          subVariant={subVariant}
          isDisabled={isDisabled}
          className={buttonClassName}
        >
          {label}
        </Button>
        <Tooltip {...tooltip?.settings}>{tooltip?.content}</Tooltip>
      </TooltipTrigger>
      <MenuPopover
        testId={testId || MenuSelectors.basic.popover}
        testIdKey={testIdKey}
        className="min-w-[--trigger-width]"
      >
        <Menu
          testId={testId || MenuSelectors.basic.container}
          testIdKey={testIdKey}
          {...props}
        >
          {children}
        </Menu>
      </MenuPopover>
    </MenuTrigger>
  )
}
