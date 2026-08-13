import { cva, type VariantProps } from 'class-variance-authority'
import type React from 'react'
import { cn } from '@/service-design-system/lib/utils'
import { TypographySelectors } from '@/service-design-system/selectors/components'
import { Text, type TextVariant } from '../Text'

export const PARAGRAPH_DEFAULTS = {
  component: 'p',
  variant: 'caption',
  tone: 'default',
  weight: 'normal',
  emphasis: 'normal',
  align: 'left',
  lineHeight: 'default'
} as const

export type ParagraphVariant = Extract<
  TextVariant,
  'body' | 'sub-text' | 'caption'
>

const paragraphVariants = cva('', {
  variants: {
    variant: {
      body: '[font-size:var(--font-size-sm)] [line-height:var(--font-line-height-sm)]',
      'sub-text':
        '[font-size:var(--font-size-xs)] [line-height:var(--font-line-height-xs)]',
      caption:
        '[font-size:var(--font-size-xxs)] [line-height:var(--font-line-height-xs)]'
    },
    tone: {
      default: '[color:var(--tokens-nav-text-sub)]',
      muted: '[color:var(--tokens-base-text-50)]',
      foreground: '[color:var(--tokens-base-text)]',
      error: '[color:var(--tokens-error-text)]',
      subtle: '[color:var(--neutral-neutral-500)]'
    },
    weight: {
      normal: 'font-normal',
      medium: 'font-medium'
    },
    emphasis: {
      normal: 'not-italic',
      italic: 'italic'
    },
    align: {
      left: 'text-left',
      center: 'text-center',
      right: 'text-right'
    },
    lineHeight: {
      default: '',
      compact: 'leading-[150%]',
      tight: 'leading-4'
    },
    grow: {
      true: 'flex-1'
    },
    truncate: {
      true: 'truncate'
    },
    noWrap: {
      true: 'whitespace-nowrap'
    },
    clampLines: {
      2: 'overflow-hidden text-ellipsis [display:-webkit-box] [-webkit-box-orient:vertical] [-webkit-line-clamp:2]',
      3: 'overflow-hidden text-ellipsis [display:-webkit-box] [-webkit-box-orient:vertical] [-webkit-line-clamp:3]'
    }
  },
  defaultVariants: {
    variant: PARAGRAPH_DEFAULTS.variant,
    tone: PARAGRAPH_DEFAULTS.tone,
    weight: PARAGRAPH_DEFAULTS.weight,
    emphasis: PARAGRAPH_DEFAULTS.emphasis,
    align: PARAGRAPH_DEFAULTS.align,
    lineHeight: PARAGRAPH_DEFAULTS.lineHeight
  }
})

type ParagraphOwnProps<C extends React.ElementType> = VariantProps<
  typeof paragraphVariants
> & {
  children: React.ReactNode
  /** Root element override. */
  component?: C
  /** Paragraph text variant. */
  variant?: ParagraphVariant
  /** Override the default data-testid selector */
  testId?: string
  /** Set the data-testid-key attribute */
  testIdKey?: string
}

export type ParagraphProps<C extends React.ElementType = 'p'> =
  ParagraphOwnProps<C> &
    Omit<React.ComponentPropsWithoutRef<C>, keyof ParagraphOwnProps<C>>

export const Paragraph = <C extends React.ElementType = 'p'>({
  component,
  variant = PARAGRAPH_DEFAULTS.variant,
  tone = PARAGRAPH_DEFAULTS.tone,
  weight = PARAGRAPH_DEFAULTS.weight,
  emphasis = PARAGRAPH_DEFAULTS.emphasis,
  align = PARAGRAPH_DEFAULTS.align,
  lineHeight = PARAGRAPH_DEFAULTS.lineHeight,
  grow,
  truncate,
  noWrap,
  clampLines,
  children,
  className,
  testId,
  testIdKey,
  ...props
}: ParagraphProps<C>) => {
  const Component = (component ??
    PARAGRAPH_DEFAULTS.component) as React.ElementType
  const shouldClamp = clampLines !== undefined

  return (
    <Text
      component={Component}
      variant={variant}
      testId={testId ?? TypographySelectors.paragraph.root}
      testIdKey={testIdKey}
      className={cn(
        paragraphVariants({
          variant,
          tone,
          weight,
          emphasis,
          align,
          lineHeight,
          grow,
          truncate: shouldClamp ? false : truncate,
          noWrap: shouldClamp ? false : noWrap,
          clampLines
        }),
        className
      )}
      {...props}
    >
      {children}
    </Text>
  )
}

export { paragraphVariants }

Paragraph.displayName = 'Paragraph'
