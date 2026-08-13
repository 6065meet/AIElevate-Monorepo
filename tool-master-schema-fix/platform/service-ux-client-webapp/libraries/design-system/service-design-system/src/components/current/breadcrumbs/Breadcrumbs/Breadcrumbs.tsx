import { ChevronRight, MoreHorizontal } from 'lucide-react'
import type React from 'react'
import {
  Breadcrumb as AriaBreadcrumb,
  type BreadcrumbProps as AriaBreadcrumbProps,
  Breadcrumbs as AriaBreadcrumbs,
  type BreadcrumbsProps as AriaBreadcrumbsProps,
  Link as AriaLink,
  type LinkProps as AriaLinkProps,
  composeRenderProps
} from 'react-aria-components'
import { cn } from '@/service-design-system/lib/utils'
import { BreadcrumbsSelectors } from '@/service-design-system/selectors/components/Breadcrumbs'

export interface BreadcrumbItemProps extends AriaBreadcrumbProps {}

export const BreadcrumbItem = ({
  className,
  ...props
}: BreadcrumbItemProps) => (
  <AriaBreadcrumb
    data-testid={BreadcrumbsSelectors.item}
    className={cn(
      'inline-flex items-center gap-1.5 sm:gap-2.5',
      '[&:last-child_a]:font-bold [&:last-child_span]:font-bold',
      className
    )}
    {...props}
  />
)
BreadcrumbItem.displayName = 'BreadcrumbItem'

export interface BreadcrumbLinkProps extends AriaLinkProps {
  'data-testid-key'?: string
}

export const BreadcrumbLink = ({
  className,
  'data-testid-key': dataTestIdKey,
  ...props
}: BreadcrumbLinkProps) => (
  <AriaLink
    data-testid={BreadcrumbsSelectors.link}
    data-testid-key={dataTestIdKey}
    className={composeRenderProps(className, className =>
      cn(
        'inline-flex items-center justify-center whitespace-nowrap rounded-md text-[1rem] font-normal transition-colors leading-[150%]',
        /* Hover */
        'data-[hovered]:text-foreground',
        /* Disabled */
        'data-[disabled]:pointer-events-none data-[disabled]:opacity-50',
        /* Current */
        'data-[current]:pointer-events-auto data-[current]:opacity-100',
        /* Focus Visible */
        'data-[focus-visible]:outline-none data-[focus-visible]:ring-1 data-[focus-visible]:ring-ring',
        /* Resets */
        'focus-visible:outline-none',
        className
      )
    )}
    {...props}
  />
)
BreadcrumbLink.displayName = 'BreadcrumbLink'

export interface BreadcrumbsProps<T> extends AriaBreadcrumbsProps<T> {
  testId?: string
  testIdKey?: string
}

export const Breadcrumbs = <T extends object>({
  className,
  testId,
  testIdKey,
  ...props
}: BreadcrumbsProps<T>) => (
  <AriaBreadcrumbs
    data-testid={testId ?? BreadcrumbsSelectors.container}
    data-testid-key={testIdKey}
    className={cn(
      'flex flex-wrap items-center gap-1.5 break-words text-[1rem] text-muted-foreground sm:gap-2.5',
      className
    )}
    {...props}
  />
)
Breadcrumbs.displayName = 'Breadcrumbs'

export interface BreadcrumbPageProps extends Omit<AriaLinkProps, 'href'> {
  'data-testid-key'?: string
}

export const BreadcrumbPage = ({
  className,
  'data-testid-key': dataTestIdKey,
  ...props
}: BreadcrumbPageProps) => (
  <AriaLink
    data-testid={BreadcrumbsSelectors.page}
    data-testid-key={dataTestIdKey}
    // A page crumb without a press handler is static text — without this,
    // react-aria still renders it focusable (role="link" tabindex="0"),
    // which put a keyboard stop (and, before the ring fix, a native blue
    // outline) on the non-navigable "Configuration" crumb.
    isDisabled={props.isDisabled ?? props.onPress === undefined}
    className={composeRenderProps(className, className =>
      cn(
        'font-normal text-foreground rounded-md',
        /* A BreadcrumbPage with a press handler is focusable (react-aria
           renders it role="link" tabindex="0") — give it the same ring as
           BreadcrumbLink instead of the native blue outline. */
        'data-[focus-visible]:outline-none data-[focus-visible]:ring-1 data-[focus-visible]:ring-ring',
        'focus-visible:outline-none',
        className
      )
    )}
    {...props}
  />
)
BreadcrumbPage.displayName = 'BreadcrumbPage'

export interface BreadcrumbSeparatorProps
  extends React.ComponentProps<'span'> {}

export const BreadcrumbSeparator = ({
  children,
  className,
  ...props
}: BreadcrumbSeparatorProps) => (
  <span
    data-testid={BreadcrumbsSelectors.separator}
    role="presentation"
    aria-hidden="true"
    className={cn('[&>svg]:size-3.5', className)}
    {...props}
  >
    {children || <ChevronRight />}
  </span>
)
BreadcrumbSeparator.displayName = 'BreadcrumbSeparator'

export interface BreadcrumbEllipsisProps extends React.ComponentProps<'span'> {}

export const BreadcrumbEllipsis = ({
  className,
  ...props
}: BreadcrumbEllipsisProps) => (
  <span
    data-testid={BreadcrumbsSelectors.ellipsis}
    role="presentation"
    aria-hidden="true"
    className={cn('flex size-9 items-center justify-center', className)}
    {...props}
  >
    <MoreHorizontal className="size-4" />
    <span className="sr-only">More</span>
  </span>
)
BreadcrumbEllipsis.displayName = 'BreadcrumbEllipsis'
