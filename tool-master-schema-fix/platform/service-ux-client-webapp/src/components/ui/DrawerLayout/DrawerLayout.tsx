/**
 * DrawerLayout primitives
 *
 * These components encode the padding/margin conventions for drawers that live
 * inside the design-system DialogContent (side="right"), which applies `p-6` to
 * its container. Each primitive either bleeds out of that padding or re-applies
 * it in a controlled way so individual sections own their own spacing.
 *
 * Usage:
 *
 *   <DrawerContainer>
 *     <DrawerSectionHeader actions={<Button …>Close</Button>}>
 *       <Heading>Title</Heading>
 *     </DrawerSectionHeader>
 *     <DrawerContent>…form fields…</DrawerContent>
 *     <DrawerFooter>…buttons…</DrawerFooter>
 *   </DrawerContainer>
 *
 * Note: requires the `Drawer` component to pass `!p-0` to the panel wrapper
 * (which it does via its `className` prop) so that `h-full` equals the full
 * panel height and no negative-margin compensation is needed.
 */

import type { HTMLAttributes, ReactNode } from 'react'
import { Button } from '@/service-design-system'
import { StandardIcon } from '@/src/components/ui/StandardIcon'
import { useTypedI18n } from '@/src/hooks/useTypedI18n'
import { cn } from '@/src/libs/utils'

interface DrawerContainerProps extends HTMLAttributes<HTMLDivElement> {
  children: ReactNode
}

/**
 * Root container for a drawer content tree.
 *
 * The `Drawer` component zeroes all padding on the panel (`!p-0`), so `h-full`
 * resolves to the full panel height with no adjustments needed. This component
 * simply establishes the flex column that fills that space.
 */
export function DrawerContainer({
  children,
  className,
  ...rest
}: DrawerContainerProps) {
  return (
    <div className={cn('flex flex-col h-full', className)} {...rest}>
      {children}
    </div>
  )
}

interface DrawerSectionHeaderProps extends HTMLAttributes<HTMLDivElement> {
  /**
   * Primary content (title, description, etc.) rendered on the left.
   */
  children: ReactNode
  /**
   * Slot for right-aligned actions (close button, kebab menu, etc.).
   * Rendered in a flex row, shrink-0.
   */
  actions?: ReactNode
}

/**
 * Header band with a flush left edge and a ghost-button-aligned right edge.
 *
 * The `pr-[0.59375rem]` (9.5 px) matches the internal padding of an icon-size
 * ghost button so the button's icon sits visually flush with the panel edge
 * without adding an extra outer gap.
 *
 * Use this when the header contains both text content and an actions strip
 * (close button, actions menu, etc.).
 */
export function DrawerSectionHeader({
  children,
  actions,
  className,
  ...rest
}: DrawerSectionHeaderProps) {
  return (
    <div
      className={cn(
        'flex items-start gap-2',
        'pl-4 pt-4 pr-[0.59375rem] pb-4',
        'border-b flex-shrink-0',
        className
      )}
      {...rest}
    >
      <div className="flex-1 min-w-0">{children}</div>
      {actions && (
        <div className="flex items-center gap-1 flex-shrink-0">{actions}</div>
      )}
    </div>
  )
}

interface DrawerCloseBarProps extends HTMLAttributes<HTMLDivElement> {
  /**
   * Typically a single close Button, rendered right-aligned.
   */
  children: ReactNode
}

/**
 * Minimal top bar used when the header is just a close button with no text.
 *
 * Uniform `p-[0.59375rem]` keeps the ghost icon button flush on all sides.
 */
export function DrawerCloseBar({
  children,
  className,
  ...rest
}: DrawerCloseBarProps) {
  return (
    <div
      className={cn(
        'flex justify-end p-[0.59375rem] border-b border-token-base-border flex-shrink-0',
        className
      )}
      {...rest}
    >
      {children}
    </div>
  )
}

interface DrawerContentProps extends HTMLAttributes<HTMLDivElement> {
  children: ReactNode
}

/**
 * Scrollable content area.
 *
 * Applies `px-6` to match the surrounding sheet padding while using a
 * 1 px outward bleed (`-mx-px`) so focus rings on child inputs are not
 * clipped by the overflow container.
 */
export function DrawerContent({
  children,
  className,
  ...rest
}: DrawerContentProps) {
  return (
    <div
      className={cn(
        // min-h-0 is required so this flex-1 child can shrink below its
        // content's natural height, allowing overflow-auto to actually scroll
        // instead of the element expanding past the allocated flex space.
        'flex-1 min-h-0 screen:overflow-auto',
        // 4 px outward bleed + compensating inner padding keeps the visual
        // inset at 1.5rem (24 px) while giving focus rings room to render.
        'px-[calc(1.5rem-0.25rem)] -mx-1',
        className
      )}
      {...rest}
    >
      {children}
    </div>
  )
}

interface DrawerFooterProps extends HTMLAttributes<HTMLDivElement> {
  children: ReactNode
}

interface DrawerCloseButtonProps {
  onPress: () => void
  isDisabled?: boolean
  /** Optional test ID passed through to the inner Button */
  testIdKey?: string
}

/**
 * Standardized close button for drawer headers and close bars.
 *
 * Renders a ghost icon-size button with the correct close icon (size 20) and
 * the shared "close" aria-label from i18n. Pass only the props that vary
 * between usages: `onPress` and optionally `isDisabled`.
 */
export function DrawerCloseButton({
  onPress,
  isDisabled,
  testIdKey
}: DrawerCloseButtonProps) {
  const { t } = useTypedI18n()
  return (
    <Button
      variant="ghost"
      size="icon"
      iconAfter={<StandardIcon type="close" size={20} />}
      onPress={onPress}
      isDisabled={isDisabled}
      aria-label={t('common.labels.close')}
      testIdKey={testIdKey}
    />
  )
}

/**
 * Footer band with standard horizontal and vertical padding, sitting flush
 * with the panel edges.
 */
export function DrawerFooter({
  children,
  className,
  ...rest
}: DrawerFooterProps) {
  return (
    <div
      className={cn(
        'border-t border-token-base-border px-6 py-4 flex-shrink-0',
        className
      )}
      {...rest}
    >
      {children}
    </div>
  )
}
