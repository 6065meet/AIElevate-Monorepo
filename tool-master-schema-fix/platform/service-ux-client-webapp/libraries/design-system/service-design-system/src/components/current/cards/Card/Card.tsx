import { cva, type VariantProps } from 'class-variance-authority'
import {
  Children,
  createContext,
  Fragment,
  forwardRef,
  isValidElement,
  useContext
} from 'react'
import {
  Headline,
  type HeadlineProps
} from '@/service-design-system/components/current/typography/Headline'
import {
  Card as JollyCard,
  CardContent as JollyCardContent,
  CardDescription as JollyCardDescription,
  CardFooter as JollyCardFooter,
  CardHeader as JollyCardHeader,
  CardTitle as JollyCardTitle
} from '@/service-design-system/components/ui/card'
import { spacing } from '@/service-design-system/lib'
import {
  getSemanticToneHoverBorderClasses,
  getSemanticToneSurfaceClasses
} from '@/service-design-system/lib/themeVariants'
import { cn } from '@/service-design-system/lib/utils'
import { CardSelectors } from '@/service-design-system/selectors/components'
import { getTestIdKey } from '@/service-design-system/selectors/helpers/getTestIdKey'

const CARD_NEUTRAL_SURFACE_CLASSES =
  'border-[var(--tokens-base-border)] text-[#252525] dark:text-white dark:border-white/30 bg-[var(--surface-card)] [--skeleton:var(--surface-card-skeleton)] [--skeleton-contrast:var(--surface-card-skeleton-contrast)]'

const CARD_SUCCESS_TEXT_CLASSES =
  'text-[#252525] dark:text-white [--skeleton:var(--surface-success-skeleton)] [--skeleton-contrast:var(--surface-success-skeleton-contrast)]'

const CARD_SUCCESS_SURFACE_CLASSES = cn(
  getSemanticToneSurfaceClasses('success', 'extra-light'),
  CARD_SUCCESS_TEXT_CLASSES
)

const CARD_SUCCESS_OUTLINE_SURFACE_CLASSES = cn(
  getSemanticToneSurfaceClasses('success', 'extra-light', 'outline'),
  CARD_SUCCESS_TEXT_CLASSES
)

/**
 * `surfaceStyle` is a second axis independent of `variant`: `filled` (default)
 * keeps the border and fill on the same token so the border blends in;
 * `outline` gives the same fill a visibly darker border. `neutral`/`error`
 * don't yet have a distinct outline treatment, so both styles resolve to the
 * same classes for those variants.
 */
export const cardSurfaceVariants = cva('', {
  variants: {
    variant: {
      neutral: '',
      success: '',
      error: ''
    },
    surfaceStyle: {
      filled: '',
      outline: ''
    }
  },
  compoundVariants: [
    {
      variant: 'neutral',
      surfaceStyle: 'filled',
      class: CARD_NEUTRAL_SURFACE_CLASSES
    },
    {
      variant: 'neutral',
      surfaceStyle: 'outline',
      class: CARD_NEUTRAL_SURFACE_CLASSES
    },
    {
      variant: 'success',
      surfaceStyle: 'filled',
      class: CARD_SUCCESS_SURFACE_CLASSES
    },
    {
      variant: 'success',
      surfaceStyle: 'outline',
      class: CARD_SUCCESS_OUTLINE_SURFACE_CLASSES
    },
    {
      variant: 'error',
      surfaceStyle: 'filled',
      class: CARD_NEUTRAL_SURFACE_CLASSES
    },
    {
      variant: 'error',
      surfaceStyle: 'outline',
      class: CARD_NEUTRAL_SURFACE_CLASSES
    }
  ],
  defaultVariants: {
    variant: 'neutral',
    surfaceStyle: 'filled'
  }
})

export type CardVariant = NonNullable<
  VariantProps<typeof cardSurfaceVariants>['variant']
>

export type CardSurfaceStyle = NonNullable<
  VariantProps<typeof cardSurfaceVariants>['surfaceStyle']
>

export const CARD_HOVER_BORDER_CLASS_BY_VARIANT: Record<CardVariant, string> = {
  neutral:
    'hover:border-[var(--tokens-cta-secondary-base)] dark:hover:border-white',
  success: getSemanticToneHoverBorderClasses('success', 'light'),
  error: getSemanticToneHoverBorderClasses('error', 'light')
}

type CardHeadingLevel = NonNullable<HeadlineProps['level']>
type CardHeadingVariant = NonNullable<HeadlineProps['variant']>
type CardContentTopPadding = 'auto' | 'always' | 'none'
type CardHeaderBottomSpacing = number | string
type CardLayout = 'default' | 'column'
type CardContentOverflowY = 'visible' | 'auto' | 'hidden'

const CardLayoutContext = createContext<{ hasHeader: boolean } | null>(null)

export interface CardProps
  extends React.ComponentPropsWithoutRef<typeof JollyCard> {
  /**
   * Optional built-in heading slot rendered in a default `CardHeader`.
   */
  heading?: React.ReactNode

  /**
   * Optional semantic heading level for the built-in `heading` slot.
   */
  headingLevel?: CardHeadingLevel

  /**
   * Optional Headline variant for the built-in `heading` slot.
   * @default 'cardTitle'
   */
  headingVariant?: CardHeadingVariant

  /**
   * Optional spacing under the built-in header.
   */
  headerBottomSpacing?: CardHeaderBottomSpacing

  /**
   * Visual surface variant for the card container.
   */
  variant?: CardVariant

  /**
   * Controls whether the surface border blends into the fill (`filled`,
   * default) or is visibly darker than the fill (`outline`).
   */
  surfaceStyle?: CardSurfaceStyle

  /**
   * Renders the card with a border and drop shadow.
   * @default false
   */
  bordered?: boolean

  /**
   * Forces card width to fill its parent.
   */
  fullWidth?: boolean

  /**
   * Forces card height to fill its parent.
   */
  fullHeight?: boolean

  /**
   * Controls the internal card layout direction.
   */
  layout?: CardLayout

  testId?: string
  testIdKey?: string
}

export interface CardHeaderProps
  extends React.ComponentPropsWithoutRef<typeof JollyCardHeader> {
  /**
   * Optional spacing under the header.
   */
  bottomSpacing?: CardHeaderBottomSpacing
}

export interface CardTitleProps
  extends Omit<
    React.ComponentPropsWithoutRef<typeof JollyCardTitle>,
    'children'
  > {
  /**
   * Icon component or React node to display to the left of the card title.
   * Pass an icon component or any React node.
   * If the icon is decorative, ensure it is marked as such for accessibility (e.g., aria-hidden).
   * If the icon conveys meaning, provide appropriate alt text or aria-label.
   */
  iconLeft?: React.ReactNode
  /**
   * Icon component or React node to display to the right of the card title.
   * Pass an icon component or any React node.
   * If the icon is decorative, ensure it is marked as such for accessibility (e.g., aria-hidden).
   * If the icon conveys meaning, provide appropriate alt text or aria-label.
   */
  iconRight?: React.ReactNode
  children?: React.ReactNode
}

export interface CardDescriptionProps
  extends React.ComponentPropsWithoutRef<typeof JollyCardDescription> {}

export interface CardContentProps
  extends React.ComponentPropsWithoutRef<typeof JollyCardContent> {
  /**
   * Controls whether top padding is applied to the content area.
   * `auto` keeps the existing compact spacing when the card has a direct header.
   */
  topPadding?: CardContentTopPadding

  /**
   * Allows the content area to grow within flex-based card layouts.
   */
  grow?: boolean

  /**
   * Controls vertical overflow for the content area.
   */
  overflowY?: CardContentOverflowY
}

export interface CardFooterProps
  extends React.ComponentPropsWithoutRef<typeof JollyCardFooter> {}

function hasCardHeaderChild(children: React.ReactNode): boolean {
  return Children.toArray(children).some(child => {
    if (!isValidElement(child)) {
      return false
    }

    if (child.type === CardHeader) {
      return true
    }

    if (child.type === Fragment) {
      return hasCardHeaderChild(
        (child.props as { children?: React.ReactNode }).children
      )
    }

    return false
  })
}

function toSpacingCssValue(value: CardHeaderBottomSpacing): string {
  if (typeof value === 'number') {
    return spacing(value)
  }

  return value
}

export const CardHeader = ({
  className,
  children,
  bottomSpacing,
  style,
  ...props
}: CardHeaderProps) => {
  return (
    <JollyCardHeader
      data-testid={CardSelectors.header}
      className={cn('ailevate-card-header p-4', className)}
      style={
        bottomSpacing === undefined
          ? style
          : { ...style, paddingBottom: toSpacingCssValue(bottomSpacing) }
      }
      {...props}
    >
      {children}
    </JollyCardHeader>
  )
}

export const CardTitle = ({
  className,
  children,
  iconLeft,
  iconRight,
  ...props
}: CardTitleProps) => {
  return (
    <JollyCardTitle
      data-testid={CardSelectors.title}
      className={cn('ailevate-card-title', className)}
      {...props}
    >
      <span className="inline-flex gap-2 items-center">
        {iconLeft}
        {children}
        {iconRight}
      </span>
    </JollyCardTitle>
  )
}

export const CardDescription = ({
  className,
  children,
  ...props
}: CardDescriptionProps) => {
  return (
    <JollyCardDescription
      data-testid={CardSelectors.description}
      className={cn('ailevate-card-description', className)}
      {...props}
    >
      {children}
    </JollyCardDescription>
  )
}

export const CardContent = ({
  className,
  children,
  topPadding = 'auto',
  grow = false,
  overflowY = 'visible',
  style,
  ...props
}: CardContentProps) => {
  const cardLayoutContext = useContext(CardLayoutContext)
  const shouldIncludeTopPadding =
    topPadding === 'always' ||
    (topPadding === 'auto' && !cardLayoutContext?.hasHeader)
  const shouldWrapContent = overflowY !== 'visible'

  return (
    <JollyCardContent
      data-testid={CardSelectors.content}
      className={cn(
        'ailevate-card-content p-4',
        !shouldIncludeTopPadding && 'pt-0',
        grow && 'flex-1 min-h-0',
        shouldWrapContent && 'flex min-h-0 flex-col',
        className
      )}
      style={style}
      {...props}
    >
      {shouldWrapContent ? (
        <div
          className={cn(
            'ailevate-card-content-body box-border min-h-0 p-2 -m-2',
            (grow || shouldWrapContent) && 'flex-1',
            overflowY === 'auto' && 'overflow-y-auto',
            overflowY === 'hidden' && 'overflow-y-hidden'
          )}
        >
          {children}
        </div>
      ) : (
        children
      )}
    </JollyCardContent>
  )
}

export const CardFooter = ({
  className,
  children,
  ...props
}: CardFooterProps) => {
  return (
    <JollyCardFooter
      data-testid={CardSelectors.footer}
      className={cn('ailevate-card-footer p-4', className)}
      {...props}
    >
      {children}
    </JollyCardFooter>
  )
}

export const Card = forwardRef<HTMLDivElement, CardProps>(function Card(
  {
    className,
    children,
    heading,
    headingLevel,
    headingVariant,
    headerBottomSpacing,
    variant = 'neutral',
    surfaceStyle = 'filled',
    bordered = false,
    fullWidth = false,
    fullHeight = false,
    layout = 'default',
    testId,
    testIdKey,
    ...props
  },
  ref
) {
  const resolvedVariant = variant ?? 'neutral'
  const resolvedHeadingVariant = headingVariant ?? 'cardTitle'
  const hasHeader =
    (heading !== undefined && heading !== null) || hasCardHeaderChild(children)

  return (
    <CardLayoutContext.Provider value={{ hasHeader }}>
      <JollyCard
        ref={ref}
        data-testid={testId ?? CardSelectors.container}
        data-testid-key={getTestIdKey(testIdKey, props)}
        data-surface={resolvedVariant === 'success' ? 'success' : 'card'}
        data-variant={resolvedVariant}
        className={cn(
          'ailevate-card rounded-lg',
          cardSurfaceVariants({ variant: resolvedVariant, surfaceStyle }),
          !bordered && 'border-0 shadow-none',
          fullWidth && 'w-full',
          fullHeight && 'h-full',
          layout === 'column' && 'flex min-h-0 flex-col',
          className
        )}
        {...props}
      >
        {heading !== undefined && heading !== null && (
          <CardHeader bottomSpacing={headerBottomSpacing}>
            <Headline
              testId={CardSelectors.title}
              testIdKey={testIdKey}
              variant={resolvedHeadingVariant}
              {...(headingLevel !== undefined ? { level: headingLevel } : {})}
            >
              {heading}
            </Headline>
          </CardHeader>
        )}
        {children}
      </JollyCard>
    </CardLayoutContext.Provider>
  )
})

Card.displayName = 'Card'
