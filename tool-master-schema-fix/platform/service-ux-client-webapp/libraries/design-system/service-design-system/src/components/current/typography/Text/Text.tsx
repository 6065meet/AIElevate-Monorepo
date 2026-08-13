import { cva, type VariantProps } from 'class-variance-authority'
import type React from 'react'
import { cn } from '@/service-design-system/lib/utils'
import { TypographySelectors } from '@/service-design-system/selectors/components'
import { getTestIdKey } from '@/service-design-system/selectors/helpers/getTestIdKey'

export const TEXT_DEFAULTS = {
  component: 'span',
  variant: 'normal'
} as const

// Scale (size/weight/line-height) and color are kept in separate maps so the
// `tone` prop can swap the color without fighting the variant's color class
// in CSS: when a tone is set, the variant contributes only its scale classes
// and the tone contributes the color, so no two color utilities ever coexist.
const TEXT_SCALE_CLASSES = {
  normal:
    '[font-size:var(--font-size-xxs)] font-normal [line-height:var(--font-line-height-xs)]',
  strong:
    '[font-size:var(--font-size-xs)] font-bold [line-height:var(--font-line-height-xs)]',
  error:
    '[font-size:var(--font-size-xs)] font-bold [line-height:var(--font-line-height-xs)]',
  success:
    '[font-size:var(--font-size-xs)] font-bold [line-height:var(--font-line-height-xs)]',
  body: '[font-size:var(--font-size-sm)] [line-height:var(--font-line-height-sm)]',
  'sub-text':
    '[font-size:var(--font-size-xs)] [line-height:var(--font-line-height-xs)]',
  caption:
    '[font-size:var(--font-size-xxs)] [line-height:var(--font-line-height-xs)]',
  // Inherits size/weight/color from the surrounding context; combine with
  // `tone` for semantic coloring inside table cells, custom-scaled values,
  // etc., where the fixed variant scales don't apply.
  inherit: ''
} as const

const TEXT_VARIANT_COLOR_CLASSES = {
  normal: 'text-[var(--tokens-nav-head)]',
  strong: 'text-[var(--tokens-base-text)]',
  // error/text and success/text per the Claim Flow Figma bindings
  // (AI-14917): mode-aware text tiers (lighter in dark mode) instead
  // of the legacy fixed base colors.
  error: 'text-[var(--tokens-error-text)]',
  success: 'text-[var(--tokens-success-text)]',
  body: '',
  'sub-text': '',
  caption: '',
  inherit: ''
} as const

export const TEXT_TONE_CLASSES = {
  error: 'text-[var(--tokens-error-text)]',
  success: 'text-[var(--tokens-success-text)]',
  warn: 'text-[var(--tokens-warn-text)]',
  muted: 'text-[var(--tokens-base-text-50)]',
  // De-emphasised text that must stay readable — the neutral token (#676369),
  // ~5.9:1 on white (WCAG AA). Use this, not the lighter disabled token, to dim
  // still-interactive/informative content. Pairs a value's own scale with the
  // muted colour, e.g. `variant="success" tone="neutral"` for an expired row's
  // amount.
  neutral: 'text-[var(--tokens-neutral-text)]'
} as const

export type TextTone = keyof typeof TEXT_TONE_CLASSES

export const textVariants = cva(
  '[font-family:var(--font-family-body)] [font-style:normal]',
  {
    variants: {
      variant: {
        normal: `${TEXT_VARIANT_COLOR_CLASSES.normal} ${TEXT_SCALE_CLASSES.normal}`,
        strong: `${TEXT_VARIANT_COLOR_CLASSES.strong} ${TEXT_SCALE_CLASSES.strong}`,
        error: `${TEXT_VARIANT_COLOR_CLASSES.error} ${TEXT_SCALE_CLASSES.error}`,
        success: `${TEXT_VARIANT_COLOR_CLASSES.success} ${TEXT_SCALE_CLASSES.success}`,
        body: TEXT_SCALE_CLASSES.body,
        'sub-text': TEXT_SCALE_CLASSES['sub-text'],
        caption: TEXT_SCALE_CLASSES.caption,
        inherit: TEXT_SCALE_CLASSES.inherit
      }
    },
    defaultVariants: {
      variant: TEXT_DEFAULTS.variant
    }
  }
)

export type TextVariant = NonNullable<
  VariantProps<typeof textVariants>['variant']
>
export type TextSemanticVariant = Extract<
  TextVariant,
  'normal' | 'strong' | 'error' | 'success'
>

type TextOwnProps<C extends React.ElementType> = VariantProps<
  typeof textVariants
> & {
  children: React.ReactNode
  component?: C
  /**
   * Semantic color override. Replaces the variant's color while keeping its
   * scale, so e.g. `variant="inherit" tone="success"` colors a value without
   * imposing the fixed error/success size and weight.
   */
  tone?: TextTone
  testId?: string
  testIdKey?: string
}

export type TextProps<C extends React.ElementType = 'span'> = TextOwnProps<C> &
  Omit<React.ComponentPropsWithoutRef<C>, keyof TextOwnProps<C>>

export const Text = <C extends React.ElementType = 'span'>({
  component,
  variant = TEXT_DEFAULTS.variant,
  tone,
  children,
  className,
  testId,
  testIdKey,
  ...props
}: TextProps<C>) => {
  const Component = (component ?? TEXT_DEFAULTS.component) as React.ElementType
  const resolvedVariant = variant ?? TEXT_DEFAULTS.variant

  const variantClassName = tone
    ? cn(
        '[font-family:var(--font-family-body)] [font-style:normal]',
        TEXT_SCALE_CLASSES[resolvedVariant],
        TEXT_TONE_CLASSES[tone]
      )
    : textVariants({ variant: resolvedVariant })

  return (
    <Component
      data-testid={testId ?? TypographySelectors.text.root}
      data-testid-key={getTestIdKey(testIdKey, props)}
      className={cn(variantClassName, className)}
      {...props}
    >
      {children}
    </Component>
  )
}

Text.displayName = 'Text'
