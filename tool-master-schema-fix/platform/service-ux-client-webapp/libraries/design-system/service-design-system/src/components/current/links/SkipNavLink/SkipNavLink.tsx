import type React from 'react'
import { useSkipNavLinkTranslations } from '@/service-design-system/lib/translations'
import { cn } from '@/service-design-system/lib/utils'
import { SkipNavLinkSelectors } from '@/service-design-system/selectors/components'

const DEFAULT_LABEL = 'Skip to content'

export interface SkipNavLinkProps
  extends Omit<React.AnchorHTMLAttributes<HTMLAnchorElement>, 'href'> {
  /**
   * The id of the main-content landmark the link jumps to.
   * @default 'main-content'
   */
  targetId?: string
  /** Override the translated label */
  children?: React.ReactNode
  testId?: string
  testIdKey?: string
}

/**
 * Accessible skip-navigation link: visually hidden until keyboard-focused,
 * then shown as a fixed card with the design system's focus ring.
 *
 * Deliberately a plain anchor rather than the DS Link/react-aria Link: the
 * react-aria router integration resolves hash hrefs as client routes, which
 * breaks the in-page jump semantics a skip link needs.
 */
export const SkipNavLink = ({
  targetId = 'main-content',
  children,
  className,
  testId,
  testIdKey,
  ...props
}: SkipNavLinkProps) => {
  const { translations } = useSkipNavLinkTranslations()

  return (
    <a
      href={`#${targetId}`}
      data-testid={testId ?? SkipNavLinkSelectors.root}
      data-testid-key={testIdKey}
      className={cn(
        // Compact underlined-link treatment in the primary brand orange,
        // pinned to the very top-left so it sits above the sidebar logo
        // instead of covering it when revealed.
        'sr-only focus:not-sr-only focus:fixed focus:z-50 focus:top-1 focus:left-4 focus:px-2 focus:py-0.5 focus:bg-token-base-card',
        'rounded-md text-sm font-medium underline underline-offset-2 text-token-button-primary-primary-base',
        'outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-1 focus-visible:ring-offset-background',
        className
      )}
      {...props}
    >
      {children ?? translations.label ?? DEFAULT_LABEL}
    </a>
  )
}

SkipNavLink.displayName = 'SkipNavLink'
