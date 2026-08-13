import { cva } from 'class-variance-authority'
import type React from 'react'
import { cn } from '@/service-design-system/lib/utils'
import { MiscSelectors } from '@/service-design-system/selectors/components'

export type StyledIconVariant = 'filled' | 'outline' | 'bold'
export type StyledIconShape = 'circle' | 'square'
export type StyledIconSize = 'tiny' | 'micro' | 'small' | 'medium' | 'large'

/**
 * Canonical colors per the Figma `StyledIcon / circle` and
 * `StyledIcon / square` component sets (AI-14900). Each maps to a semantic
 * token family: status (success/error/warning/info), brand, neutral,
 * disabled, and the accents families (lagoon/teal/purple/violet).
 */
export const STYLED_ICON_COLORS = [
  'brand',
  'disabled',
  'error',
  'info',
  'lagoon',
  'neutral',
  'purple',
  'success',
  'teal',
  'violet',
  'warning'
] as const

export type StyledIconSemanticColor = (typeof STYLED_ICON_COLORS)[number]

/** Pre-AI-14900 color names, kept as aliases for existing call sites. */
export type StyledIconDeprecatedColorAlias =
  | 'orange'
  | 'green'
  | 'blue'
  | 'red'
  | 'mono'
  | 'yellow'

export type StyledIconColor =
  | StyledIconSemanticColor
  | StyledIconDeprecatedColorAlias

// Total mapping (semantic names map to themselves) so normalization needs no
// type assertions.
const STYLED_ICON_COLOR_NORMALIZATION: Record<
  StyledIconColor,
  StyledIconSemanticColor
> = {
  brand: 'brand',
  disabled: 'disabled',
  error: 'error',
  info: 'info',
  lagoon: 'lagoon',
  neutral: 'neutral',
  purple: 'purple',
  success: 'success',
  teal: 'teal',
  violet: 'violet',
  warning: 'warning',
  orange: 'brand',
  green: 'teal',
  blue: 'info',
  red: 'error',
  mono: 'neutral',
  yellow: 'warning'
}

const styledIconVariants = cva(
  'inline-flex shrink-0 items-center justify-center leading-none',
  {
    variants: {
      variant: {
        filled: 'border border-transparent',
        outline: 'border',
        bold: 'border border-transparent'
      },
      // Square uses border/radius/base-6 (6px = rounded-md) per the Figma
      // `StyledIcon / square` set; circle stays fully rounded.
      shape: {
        circle: 'rounded-full',
        square: 'rounded-md'
      },
      size: {
        micro:
          'h-[var(--height-micro-24)] w-[var(--height-micro-24)] [&_svg]:h-[0.875rem] [&_svg]:w-[0.875rem]',
        tiny: 'h-[var(--height-tiny-32)] w-[var(--height-tiny-32)] [&_svg]:h-[1rem] [&_svg]:w-[1rem]',
        small:
          'h-[var(--height-small-40)] w-[var(--height-small-40)] [&_svg]:h-[1.25rem] [&_svg]:w-[1.25rem]',
        medium:
          'h-[var(--height-medium-48)] w-[var(--height-medium-48)] [&_svg]:h-[1.5rem] [&_svg]:w-[1.5rem]',
        large:
          'h-[var(--height-large-56)] w-[var(--height-large-56)] [&_svg]:h-[1.75rem] [&_svg]:w-[1.75rem]'
      }
    },
    defaultVariants: {
      variant: 'filled',
      shape: 'circle',
      size: 'medium'
    }
  }
)

// Color classes per the Figma component bindings (AI-14900), identical for
// both shapes: filled = family bg + family icon; outline = filled + family
// border; bold = family icon as the fill with a base/bg icon (neutral bold
// uses panel/head + base/text instead). Where Figma binds a raw primitive
// (accents filled icons: {family}-500) or an archived token (bold fills for
// success/brand), the closest SEMANTIC token is used instead — flagged for
// design to rebind in Figma.
const COLOR_CLASSES_BY_VARIANT: Record<
  StyledIconVariant,
  Record<StyledIconSemanticColor, string>
> = {
  filled: {
    brand: 'bg-token-brand-bg text-token-brand-icon',
    disabled: 'bg-token-panel-bg text-token-disabled-disabled-text-icon',
    error: 'bg-token-error-bg text-token-error-icon',
    info: 'bg-token-info-bg text-token-info-icon',
    lagoon: 'bg-token-accents-lagoon-bg text-token-accents-lagoon-icon',
    neutral: 'bg-token-panel-bg text-token-base-text',
    purple: 'bg-token-accents-purple-bg text-token-accents-purple-icon',
    success: 'bg-token-success-bg text-token-success-icon',
    teal: 'bg-token-accents-teal-bg text-token-accents-teal-icon',
    violet: 'bg-token-accents-violet-bg text-token-accents-violet-icon',
    warning: 'bg-token-warn-bg-50 text-token-warn-icon'
  },
  outline: {
    brand: 'bg-token-brand-bg text-token-brand-icon border-token-brand-border',
    disabled:
      'bg-token-panel-bg text-token-disabled-disabled-text-icon border-token-disabled-disabled-border',
    error: 'bg-token-error-bg text-token-error-icon border-token-error-border',
    info: 'bg-token-info-bg text-token-info-icon border-token-info-border',
    lagoon:
      'bg-token-accents-lagoon-bg text-token-accents-lagoon-icon border-token-accents-lagoon-border',
    neutral: 'bg-token-panel-bg text-token-base-text border-token-base-border',
    purple:
      'bg-token-accents-purple-bg text-token-accents-purple-icon border-token-accents-purple-border',
    success:
      'bg-token-success-bg text-token-success-icon border-token-success-border',
    teal: 'bg-token-accents-teal-bg text-token-accents-teal-icon border-token-accents-teal-border',
    violet:
      'bg-token-accents-violet-bg text-token-accents-violet-icon border-token-accents-violet-border',
    warning: 'bg-token-warn-bg-50 text-token-warn-icon border-token-warn-border'
  },
  bold: {
    brand: 'bg-token-brand-icon text-token-base-bg',
    disabled: 'bg-token-disabled-disabled-text-icon text-token-base-bg',
    error: 'bg-token-error-icon text-token-base-bg',
    info: 'bg-token-info-icon text-token-base-bg',
    lagoon: 'bg-token-accents-lagoon-icon text-token-base-bg',
    neutral: 'bg-token-panel-head text-token-base-text',
    purple: 'bg-token-accents-purple-icon text-token-base-bg',
    success: 'bg-token-success-icon text-token-base-bg',
    teal: 'bg-token-accents-teal-icon text-token-base-bg',
    violet: 'bg-token-accents-violet-icon text-token-base-bg',
    warning: 'bg-token-warn-icon text-token-base-bg'
  }
}

export interface StyledIconProps
  extends Omit<React.HTMLAttributes<HTMLSpanElement>, 'color' | 'children'> {
  variant?: StyledIconVariant
  shape?: StyledIconShape
  size?: StyledIconSize
  color?: StyledIconColor
  children: React.ReactNode
  testId?: string
  testIdKey?: string
}

function StyledIcon({
  variant = 'filled',
  shape = 'circle',
  size = 'medium',
  color = 'neutral',
  className,
  children,
  testId,
  testIdKey,
  ...props
}: StyledIconProps) {
  const resolvedVariant: StyledIconVariant = variant ?? 'filled'
  const resolvedShape: StyledIconShape = shape ?? 'circle'
  const resolvedSize: StyledIconSize = size ?? 'medium'
  const resolvedColor = STYLED_ICON_COLOR_NORMALIZATION[color ?? 'neutral']

  return (
    <span
      data-testid={testId ?? MiscSelectors.styledIcon.container}
      data-testid-key={testIdKey}
      data-variant={resolvedVariant}
      data-shape={resolvedShape}
      data-size={resolvedSize}
      data-color={resolvedColor}
      className={cn(
        styledIconVariants({
          variant: resolvedVariant,
          shape: resolvedShape,
          size: resolvedSize
        }),
        COLOR_CLASSES_BY_VARIANT[resolvedVariant][resolvedColor],
        className
      )}
      {...props}
    >
      <span
        data-testid={MiscSelectors.styledIcon.icon}
        data-testid-key={testIdKey}
        className="inline-flex items-center justify-center"
        aria-hidden
      >
        {children}
      </span>
    </span>
  )
}

export { StyledIcon, styledIconVariants }
