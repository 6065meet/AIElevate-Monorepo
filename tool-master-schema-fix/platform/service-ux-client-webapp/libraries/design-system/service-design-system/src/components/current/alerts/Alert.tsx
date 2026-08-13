import { cva, type VariantProps } from 'class-variance-authority'
import { X } from 'lucide-react'
import React, { type RefObject } from 'react'
import { Button } from '@/service-design-system/components/current/buttons/Button/Button'
import { useAlertTranslations } from '@/service-design-system/lib/translations'
import { cn } from '@/service-design-system/lib/utils'
import { AlertSelectors } from '@/service-design-system/selectors/components/Alert'

const DEFAULT_DISMISS_ARIA_LABEL = 'Dismiss alert'

// Alert variants per the Figma alert boards — light 5970:60514, dark
// 5970:60519. Both modes bind the same token per variant, so one class list
// covers them. Note the fill is NOT uniform across variants: the three status
// families sit on the `{family}/bg-50` tint, while neutral/info/brand sit on
// the fuller `{family}/bg`. That asymmetry is deliberate in the comp, so it is
// spelled out per variant rather than derived.
// Borders are `{family}/border` throughout. In dark mode several families
// resolve border to the same value as their fill (warn, neutral, info, brand),
// which reads as a borderless block — that is how the dark board renders too,
// so it is matched rather than "corrected".
// Deviations from the comp (flagged to design): `primary` maps to the brand
// family, and `borderless` is kept for inline usage.
// Every filled variant is also a surface for its links: it declares
// `--link-on-surface` as the family's `{family}/text` token (per the Alert
// comp, node 6861:98679) and opts into `ailevate-tinted-surface`, so links
// inside pick up a color that survives the fill instead of the global link
// blue/red. See the `.ailevate-tinted-surface` rules in tailwind.css.
// `borderless` has no fill of its own, so it stays out of the mechanism and
// its links keep the standard link color.
const alertVariants = cva(
  'flex items-start gap-2 p-4 rounded-md border text-sm font-medium leading-[150%]',
  {
    variants: {
      variant: {
        warn: 'ailevate-tinted-surface [--link-on-surface:var(--tokens-warn-text)] bg-token-warn-bg-50 border-token-warn-border text-token-base-text',
        error:
          'ailevate-tinted-surface [--link-on-surface:var(--tokens-error-text)] bg-token-error-bg-50 border-token-error-border text-token-base-text',
        success:
          'ailevate-tinted-surface [--link-on-surface:var(--tokens-success-text)] bg-token-success-bg-50 border-token-success-border text-token-base-text',
        info: 'ailevate-tinted-surface [--link-on-surface:var(--tokens-info-text)] bg-token-info-bg border-token-info-border text-token-base-text',
        default:
          'ailevate-tinted-surface [--link-on-surface:var(--tokens-neutral-text)] bg-token-neutral-bg border-token-neutral-border text-token-base-text',
        primary:
          'ailevate-tinted-surface [--link-on-surface:var(--tokens-brand-text)] bg-token-brand-bg border-token-brand-border text-token-base-text',
        borderless: 'bg-transparent border-transparent text-token-base-text'
      }
    },
    defaultVariants: {
      variant: 'default'
    }
  }
)

// Alert Body/Description slot component
interface AlertDescriptionProps extends React.HTMLAttributes<HTMLDivElement> {
  ref?: RefObject<HTMLDivElement>
}

const AlertDescription: React.FC<AlertDescriptionProps> = ({
  className,
  ref,
  ...props
}) => (
  <div
    ref={ref}
    data-testid={AlertSelectors.description}
    className={cn('text-sm leading-relaxed [&_p]:leading-relaxed', className)}
    {...props}
  />
)
AlertDescription.displayName = 'AlertDescription'

// Alert Content wrapper for header and description
interface AlertContentProps extends React.HTMLAttributes<HTMLDivElement> {
  ref?: RefObject<HTMLDivElement>
}

const AlertContent: React.FC<AlertContentProps> = ({
  className,
  ref,
  ...props
}) => (
  <div
    ref={ref}
    data-testid={AlertSelectors.content}
    className={cn('flex-1 space-y-1', className)}
    {...props}
  />
)
AlertContent.displayName = 'AlertContent'

export interface AlertProps
  extends React.HTMLAttributes<HTMLDivElement>,
    VariantProps<typeof alertVariants> {
  ref?: RefObject<HTMLDivElement>
  /** Convenient prop for adding an icon without using composition */
  icon?: React.ReactNode
  /** Convenient prop for adding a header without using composition */
  header?: React.ReactNode
  /** Whether to render a standardized dismiss button */
  isDismissable?: boolean
  /** Called when the dismiss button is pressed */
  onDismiss?: () => void
  /** Accessible name for the dismiss button */
  dismissAriaLabel?: string
  /** Override the default dismiss button data-testid selector */
  dismissButtonTestId?: string
  /** Set the dismiss button data-testid-key attribute */
  dismissButtonTestIdKey?: string
  /** Override the default data-testid selector */
  testId?: string
  /** Set the data-testid-key attribute */
  testIdKey?: string
}

const Alert: React.FC<AlertProps> = ({
  className,
  variant,
  ref,
  children,
  icon,
  header,
  isDismissable = false,
  onDismiss,
  dismissAriaLabel,
  dismissButtonTestId,
  dismissButtonTestIdKey,
  testId,
  testIdKey,
  ...props
}) => {
  const { translations } = useAlertTranslations()

  // Check if children contain AlertContent component
  const hasAlertContent = React.Children.toArray(children).some(
    child => React.isValidElement(child) && child.type === AlertContent
  )

  // Handle convenient props vs composition
  const shouldUseConvenientProps = (icon || header) && !hasAlertContent

  let content: React.ReactNode

  if (shouldUseConvenientProps) {
    // Use convenient props approach
    content = (
      <>
        {icon && <AlertIcon>{icon}</AlertIcon>}
        <AlertContent>
          {header && <AlertHeader>{header}</AlertHeader>}
          <AlertDescription>{children}</AlertDescription>
        </AlertContent>
      </>
    )
  } else if (hasAlertContent) {
    // Use composition approach with AlertContent
    content = (
      <>
        {icon && <AlertIcon>{icon}</AlertIcon>}
        {children}
      </>
    )
  } else {
    // Default case - wrap children in AlertDescription
    content = (
      <>
        {icon && <AlertIcon>{icon}</AlertIcon>}
        <AlertDescription>{children}</AlertDescription>
      </>
    )
  }

  const resolvedDismissAriaLabel =
    dismissAriaLabel ??
    translations.dismissAriaLabel ??
    DEFAULT_DISMISS_ARIA_LABEL

  const dismissButton = isDismissable ? (
    <Button
      variant="ghost"
      size="icon"
      onPress={onDismiss}
      aria-label={resolvedDismissAriaLabel}
      testId={dismissButtonTestId ?? AlertSelectors.dismissButton}
      testIdKey={dismissButtonTestIdKey}
      className="h-6 w-6 min-h-6 shrink-0 p-0"
      iconBefore={<X size={20} aria-hidden="true" />}
    >
      {resolvedDismissAriaLabel}
    </Button>
  ) : null

  return (
    <div
      ref={ref}
      role="alert"
      data-testid={testId ?? AlertSelectors.container}
      data-testid-key={testIdKey}
      data-variant={variant}
      className={cn(alertVariants({ variant }), className)}
      {...props}
    >
      {isDismissable ? (
        <div className="flex min-w-0 flex-1 items-start gap-2">{content}</div>
      ) : (
        content
      )}
      {dismissButton}
    </div>
  )
}
Alert.displayName = 'Alert'

// Alert Icon/Tag slot component
interface AlertIconProps extends React.HTMLAttributes<HTMLDivElement> {
  ref?: RefObject<HTMLDivElement>
}

const AlertIcon: React.FC<AlertIconProps> = ({ className, ref, ...props }) => (
  <div
    ref={ref}
    data-testid={AlertSelectors.icon}
    className={cn('flex-shrink-0 mt-0.5', className)}
    {...props}
  />
)
AlertIcon.displayName = 'AlertIcon'

// Alert Header slot component
interface AlertHeaderProps extends React.HTMLAttributes<HTMLHeadingElement> {
  ref?: RefObject<HTMLHeadingElement>
}

const AlertHeader: React.FC<AlertHeaderProps> = ({
  className,
  ref,
  ...props
}) => (
  <div
    ref={ref}
    data-testid={AlertSelectors.header}
    className={cn('font-bold', className)}
    {...props}
  />
)
AlertHeader.displayName = 'AlertHeader'

export { Alert, AlertContent, AlertDescription, AlertHeader, AlertIcon }
