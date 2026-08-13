import type { VariantProps } from 'class-variance-authority'
import { Check, ChevronRight, Circle } from 'lucide-react'
import {
  Header as AriaHeader,
  Keyboard as AriaKeyboard,
  Menu as AriaMenu,
  MenuItem as AriaMenuItem,
  type MenuItemProps as AriaMenuItemProps,
  type MenuProps as AriaMenuProps,
  MenuTrigger as AriaMenuTrigger,
  type MenuTriggerProps as AriaMenuTriggerProps,
  Separator as AriaSeparator,
  type SeparatorProps as AriaSeparatorProps,
  SubmenuTrigger as AriaSubmenuTrigger,
  composeRenderProps,
  type PopoverProps
} from 'react-aria-components'
import { cn } from '@/service-design-system/lib/utils'
import { MenuSelectors } from '@/service-design-system/selectors/components'
import { Button, type buttonVariants } from './button'
import { ListBoxCollection, ListBoxSection } from './list-box'
import { SelectPopover } from './select'

const MenuTrigger = AriaMenuTrigger

const MenuSubTrigger = AriaSubmenuTrigger

const MenuSection = ListBoxSection

const MenuCollection = ListBoxCollection

interface MenuPopoverProps extends PopoverProps {
  testId?: string
  testIdKey?: string
}

function MenuPopover({ className, testId, testIdKey, ...props }: MenuPopoverProps) {
  return (
    <SelectPopover
      className={composeRenderProps(className, className =>
        cn('w-auto', className)
      )}
      data-testid={testId || MenuSelectors.popover}
      data-testid-key={testIdKey}
      {...props}
    />
  )
}

interface MenuProps<T> extends AriaMenuProps<T> {
  testId?: string
  testIdKey?: string
  autoFocus?: boolean | 'first' | 'last'
}

const Menu = <T extends object>({ className, testId, testIdKey, autoFocus, ...props }: MenuProps<T>) => (
  <AriaMenu
    data-testid={testId || MenuSelectors.container}
    data-testid-key={testIdKey || props.id || props['aria-label']}
    className={cn(
      // `outline-none`, NOT `outline outline-0`: cn()/tailwind-merge drops the
      // bare `outline`, leaving the UA `:focus-visible` `outline:auto` to paint
      // a native focus ring. See ui/datefield.tsx for the full note.
      'max-h-[inherit] overflow-auto rounded-md p-1 outline-none [clip-path:inset(0_0_0_0_round_calc(var(--radius)-2px))]',
      className
    )}
    autoFocus={autoFocus}
    {...props}
  />
)

const MenuItem = ({ children, className, ...props }: AriaMenuItemProps) => (
  <AriaMenuItem
    data-testid={MenuSelectors.item}
    data-testid-key={props.id}
    textValue={
      props.textValue || (typeof children === 'string' ? children : undefined)
    }
    className={composeRenderProps(className, className =>
      cn(
        'relative flex cursor-default select-none items-center gap-2 rounded-sm px-2 py-1.5 text-sm outline-none transition-colors',
        /* Disabled */
        'data-[disabled]:pointer-events-none data-[disabled]:opacity-50',
        /* Focused/hovered items bind nav/active-bg per the row-menu dropdown
           in the Claim Flow v2 Figma (AI-14902 screenshot): pale orange in
           light mode, navy in dark mode — not the old grey accent. */
        'data-[focused]:bg-token-nav-active-bg data-[focused]:text-token-base-text',
        /* Selection Mode */
        'data-[selection-mode]:pl-8',
        className
      )
    )}
    {...props}
  >
    {composeRenderProps(children, (children, renderProps) => (
      <>
        <span className="absolute left-2 flex size-4 items-center justify-center">
          {renderProps.isSelected && (
            <>
              {renderProps.selectionMode === 'single' && (
                <Circle className="size-2 fill-current" />
              )}
              {renderProps.selectionMode === 'multiple' && (
                <Check className="size-4" />
              )}
            </>
          )}
        </span>

        {children}

        {renderProps.hasSubmenu && <ChevronRight className="ml-auto size-4" />}
      </>
    ))}
  </AriaMenuItem>
)

interface MenuHeaderProps extends React.ComponentProps<typeof AriaHeader> {
  inset?: boolean
  separator?: boolean
}

const MenuHeader = ({
  className,
  inset,
  separator = true,
  ...props
}: MenuHeaderProps) => (
  <AriaHeader
    className={cn(
      'px-3 py-1.5 text-sm font-semibold',
      inset && 'pl-8',
      separator && '-mx-1 mb-1 border-b border-b-border pb-2.5',
      className
    )}
    {...props}
  />
)

const MenuSeparator = ({ className, ...props }: AriaSeparatorProps) => (
  <AriaSeparator
    className={cn('-mx-1 my-1 h-px bg-muted', className)}
    {...props}
  />
)

const MenuKeyboard = ({
  className,
  ...props
}: React.ComponentProps<typeof AriaKeyboard>) => {
  return (
    <AriaKeyboard
      className={cn('ml-auto text-xs tracking-widest opacity-60', className)}
      {...props}
    />
  )
}

interface JollyMenuProps<T>
  extends AriaMenuProps<T>,
    VariantProps<typeof buttonVariants>,
    Omit<AriaMenuTriggerProps, 'children'> {
  label?: string
}

function JollyMenu<T extends object>({
  label,
  children,
  variant,
  size,
  ...props
}: JollyMenuProps<T>) {
  return (
    <MenuTrigger {...props}>
      <Button variant={variant} size={size}>
        {label}
      </Button>
      <MenuPopover className="min-w-[--trigger-width]">
        <Menu {...props}>{children}</Menu>
      </MenuPopover>
    </MenuTrigger>
  )
}

export {
  MenuTrigger,
  Menu,
  MenuPopover,
  MenuItem,
  MenuHeader,
  MenuSeparator,
  MenuKeyboard,
  MenuSection,
  MenuSubTrigger,
  MenuCollection,
  JollyMenu
}
export type { MenuHeaderProps, JollyMenuProps }
