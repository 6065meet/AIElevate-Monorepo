import { cva } from 'class-variance-authority'
import { ChevronRight } from 'lucide-react'
import type React from 'react'
import {
  CARD_HOVER_BORDER_CLASS_BY_VARIANT,
  type CardSurfaceStyle,
  type CardVariant,
  cardSurfaceVariants
} from '@/service-design-system/components/current/cards/Card'
import {
  Box,
  type BoxProps
} from '@/service-design-system/components/current/layout/Box'
import { Grid } from '@/service-design-system/components/current/layout/Grid'
import { Stack } from '@/service-design-system/components/current/layout/Stack'
import {
  Headline,
  type HeadlineProps
} from '@/service-design-system/components/current/typography/Headline'
import {
  type ParagraphProps,
  paragraphVariants
} from '@/service-design-system/components/current/typography/Paragraph'
import { cn } from '@/service-design-system/lib/utils'
import { ActionCardSelectors } from '@/service-design-system/selectors/components'

/**
 * Base structural classes only — the tone/surfaceStyle-driven surface color
 * classes are resolved separately via `cardSurfaceVariants` so both share a
 * single source of truth for surface styling (see Card.tsx).
 */
export const actionCardRootVariants = cva(
  'group block w-full rounded-[var(--rounded-lg,0.5rem)] border text-left transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background disabled:cursor-not-allowed disabled:opacity-60 aria-disabled:cursor-not-allowed aria-disabled:opacity-60'
)

export type ActionCardTone = 'neutral' | 'positive' | 'negative'

const ACTION_CARD_CARD_VARIANT_BY_TONE: Record<ActionCardTone, CardVariant> = {
  neutral: 'neutral',
  positive: 'success',
  negative: 'error'
}

type ActionCardTitleLevel = NonNullable<HeadlineProps['level']>
type ActionCardTitleVariant = NonNullable<HeadlineProps['variant']>
type ActionCardBodyVariant = NonNullable<ParagraphProps['variant']>
type ActionCardHeight = 'auto' | 'medium'
type ActionCardPadding = 'standard' | 'compact'

const ACTION_CARD_TITLE_DEFAULTS: {
  level: ActionCardTitleLevel
  variant: ActionCardTitleVariant
} = {
  level: 4,
  variant: 'actionCardTitle'
}

const ACTION_CARD_BODY_DEFAULTS: {
  variant: ActionCardBodyVariant
} = {
  variant: 'sub-text'
}

const ACTION_CARD_HEIGHT_CLASS_BY_VALUE: Record<ActionCardHeight, string> = {
  auto: '',
  medium: 'h-[3.5rem] overflow-hidden'
}

const ACTION_CARD_PADDING_CLASS_BY_VALUE: Record<ActionCardPadding, string> = {
  standard: 'p-[var(--spacing-double-16,1rem)]',
  compact: 'p-[var(--spacing-standard-8,0.5rem)]'
}

const ACTION_CARD_INTERACTION_PROP_KEYS = [
  'onClick',
  'onAuxClick',
  'onDoubleClick',
  'onMouseDown',
  'onMouseUp',
  'onPointerDown',
  'onPointerUp',
  'onKeyDown',
  'onKeyUp',
  'onKeyPress',
  'onTouchStart',
  'onTouchEnd'
] as const

function stripInteractionHandlers(props: Record<string, unknown>): void {
  for (const key of ACTION_CARD_INTERACTION_PROP_KEYS) {
    delete props[key]
  }
}

type ActionCardOwnProps = {
  /** Semantic tone driving the surface color. */
  tone?: ActionCardTone

  /** Controls whether the border blends into the fill (`filled`, default) or is visibly darker (`outline`). */
  surfaceStyle?: CardSurfaceStyle

  /** Optional body slot. Can include a composed title when `title` is omitted. Plain text content gets Paragraph variant defaults automatically. */
  children?: React.ReactNode

  /** Paragraph variant applied when `children` is plain text content. */
  bodyVariant?: ActionCardBodyVariant

  /** Optional built-in title slot rendered with Headline styling (defaults to `actionCardTitle`). */
  title?: React.ReactNode

  /** Optional semantic heading level for the built-in `title` slot. */
  titleLevel?: ActionCardTitleLevel

  /** Optional Headline variant for the built-in `title` slot. */
  titleVariant?: ActionCardTitleVariant

  /** Optional content rendered at the start of the card. */
  leading?: React.ReactNode

  /** Optional content rendered before the trailing indicator area. */
  beforeTrailing?: React.ReactNode

  /** Optional content rendered at the end of the card. */
  trailing?: React.ReactNode

  /** Controls whether the default chevron is shown when trailing is not provided. */
  showTrailingIndicator?: boolean

  /** Disables interaction for all render modes. */
  isDisabled?: boolean

  /** Optional fixed-height treatment for dense summary rows. */
  height?: ActionCardHeight

  /** Controls the root padding: `standard` (16px, default) or `compact` (8px) for denser layouts. */
  padding?: ActionCardPadding
}

export type ActionCardProps<C extends React.ElementType = 'button'> =
  ActionCardOwnProps & Omit<BoxProps<C>, keyof ActionCardOwnProps>

export const ActionCard = <C extends React.ElementType = 'button'>({
  tone = 'neutral',
  children,
  bodyVariant = ACTION_CARD_BODY_DEFAULTS.variant,
  title,
  titleLevel = ACTION_CARD_TITLE_DEFAULTS.level,
  titleVariant = ACTION_CARD_TITLE_DEFAULTS.variant,
  leading,
  beforeTrailing,
  trailing,
  showTrailingIndicator = true,
  isDisabled = false,
  height = 'auto',
  padding = 'standard',
  surfaceStyle = 'filled',
  component,
  className,
  testId,
  testIdKey,
  ...props
}: ActionCardProps<C>) => {
  const requestedComponent = component ?? 'button'
  const buttonProps = props as React.ButtonHTMLAttributes<HTMLButtonElement>
  const isInteractionDisabled =
    isDisabled || (requestedComponent === 'button' && !!buttonProps.disabled)
  const renderDisabledAnchorAsSpan =
    isInteractionDisabled && requestedComponent === 'a'
  const resolvedComponent = renderDisabledAnchorAsSpan
    ? 'span'
    : requestedComponent
  const resolvedTone: ActionCardTone = tone ?? 'neutral'
  const resolvedCardVariant = ACTION_CARD_CARD_VARIANT_BY_TONE[resolvedTone]
  const resolvedBodyContent = children
  const isPlainTextBodyContent =
    typeof resolvedBodyContent === 'string' ||
    typeof resolvedBodyContent === 'number'

  const anchorProps = props as React.AnchorHTMLAttributes<HTMLAnchorElement>
  const rootProps: Record<string, unknown> = { ...props }

  if (requestedComponent === 'button') {
    rootProps.type = buttonProps.type ?? 'button'
    rootProps.disabled = isInteractionDisabled
  } else if (renderDisabledAnchorAsSpan) {
    delete rootProps.href
    delete rootProps.target
    delete rootProps.rel
    delete rootProps.download
    delete rootProps.ping
    delete rootProps.referrerPolicy
    delete rootProps.hrefLang
    delete rootProps.media
    delete rootProps.type
    stripInteractionHandlers(rootProps)
    rootProps.role = anchorProps.role ?? 'link'
    rootProps.tabIndex = -1
    rootProps['aria-disabled'] = true
  } else if (isInteractionDisabled) {
    stripInteractionHandlers(rootProps)
    rootProps['aria-disabled'] = true

    if (rootProps.tabIndex === undefined) {
      rootProps.tabIndex = -1
    }
  }

  const resolvedTrailing = showTrailingIndicator
    ? (trailing ?? (
        <ChevronRight
          aria-hidden
          className="block h-[1.25rem] w-[1.25rem] shrink-0 text-[var(--tokens-base-text)] transition-transform duration-150 ease-out group-hover:translate-x-0.5 group-hover:scale-125"
        />
      ))
    : undefined

  return (
    <Box
      component={resolvedComponent as C}
      data-tone={resolvedTone}
      data-variant={resolvedCardVariant}
      data-disabled={isInteractionDisabled ? true : undefined}
      testId={testId ?? ActionCardSelectors.container}
      testIdKey={testIdKey}
      className={cn(
        actionCardRootVariants(),
        cardSurfaceVariants({ variant: resolvedCardVariant, surfaceStyle }),
        ACTION_CARD_PADDING_CLASS_BY_VALUE[padding],
        !isInteractionDisabled &&
          CARD_HOVER_BORDER_CLASS_BY_VARIANT[resolvedCardVariant],
        ACTION_CARD_HEIGHT_CLASS_BY_VALUE[height],
        requestedComponent === 'a' && !isInteractionDisabled
          ? 'cursor-pointer no-underline'
          : requestedComponent === 'button' && !isInteractionDisabled
            ? 'cursor-pointer'
            : undefined,
        className
      )}
      {...(rootProps as BoxProps<C>)}
    >
      <Grid container wrap={false} alignItems="center" columnSpacing={2}>
        {leading !== undefined && (
          <Grid size="auto">
            <span
              data-testid={ActionCardSelectors.leading}
              data-testid-key={testIdKey}
              className="inline-flex shrink-0 items-center justify-center pl-[var(--spacing-standard-8,0.5rem)] text-[var(--tokens-base-text)]"
            >
              {leading}
            </span>
          </Grid>
        )}

        <Grid size="grow">
          <Stack spacing={0.5}>
            {title !== undefined && (
              <Headline
                level={titleLevel}
                variant={titleVariant}
                testId={ActionCardSelectors.title}
                testIdKey={testIdKey}
              >
                {title}
              </Headline>
            )}

            {resolvedBodyContent !== undefined && (
              <div
                data-testid={ActionCardSelectors.body}
                data-testid-key={testIdKey}
                className={cn(
                  'min-w-0',
                  isPlainTextBodyContent &&
                    paragraphVariants({ variant: bodyVariant })
                )}
              >
                {resolvedBodyContent}
              </div>
            )}
          </Stack>
        </Grid>

        {beforeTrailing !== undefined && (
          <Grid size="auto">
            <div
              data-testid={ActionCardSelectors.beforeTrailing}
              data-testid-key={testIdKey}
              className="inline-flex shrink-0 items-center justify-center"
            >
              {beforeTrailing}
            </div>
          </Grid>
        )}

        {resolvedTrailing !== undefined && (
          <Grid size="auto">
            <span
              data-testid={ActionCardSelectors.trailing}
              data-testid-key={testIdKey}
              className="flex shrink-0 items-center justify-center leading-none"
            >
              {resolvedTrailing}
            </span>
          </Grid>
        )}
      </Grid>
    </Box>
  )
}

ActionCard.displayName = 'ActionCard'
