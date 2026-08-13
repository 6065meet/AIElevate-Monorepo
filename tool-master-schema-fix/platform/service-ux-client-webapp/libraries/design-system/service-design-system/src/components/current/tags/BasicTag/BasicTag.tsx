import { cva, type VariantProps } from 'class-variance-authority'
import { XIcon } from 'lucide-react'
import { type ReactNode, useContext } from 'react'
import {
  Button as AriaButton,
  Tag as AriaTag,
  type TagProps as AriaTagProps,
  composeRenderProps
} from 'react-aria-components'
import { ensureValue } from '@/service-design-system/lib/ensureValue'
import { isDefined } from '@/service-design-system/lib/predicates'
import { cn } from '@/service-design-system/lib/utils'
import { TagSelectors } from '@/service-design-system/selectors/components'
import { getTestIdKey } from '@/service-design-system/selectors/helpers/getTestIdKey'
import { BasicTagRenderContext } from '../BasicTagRenderContext'

// Define variants and sizes as constants to avoid duplication
export const BASIC_TAG_VARIANTS = {
  primary: [
    'bg-primary text-primary-foreground',
    /* Hover */
    'data-[hovered]:bg-primary/80'
  ],
  secondary: [
    'bg-secondary text-secondary-foreground',
    /* Hover */
    'data-[hovered]:bg-secondary/80'
  ],
  destructive: [
    'bg-destructive text-destructive-foreground',
    /* Hover */
    'data-[hovered]:bg-destructive/80'
  ],
  muted: [
    'bg-muted text-muted-foreground',
    /* Hover */
    'data-[hovered]:bg-muted/80'
  ],
  light: ['bg-tag-light text-tag-light-foreground'],
  success: ['bg-tag-green text-tag-green-foreground'],
  error: ['bg-tag-red text-tag-red-foreground'],
  yellow: ['bg-tag-yellow text-tag-yellow-foreground'],
  violet: [
    'bg-[var(--tokens-chart-violet-fill-light)] text-[var(--primitives-neutrals-80)]'
  ],
  orange: [
    'bg-[var(--tokens-chart-orange-fill-light)] text-[var(--primitives-neutrals-80)]'
  ],
  purple: [
    'bg-[var(--tokens-chart-purple-fill-light)] text-[var(--primitives-neutrals-80)]'
  ],
  blue: [
    'bg-[var(--tokens-chart-blue-fill-light)] text-[var(--primitives-neutrals-80)]'
  ],
  brand: ['bg-tag-active text-tag-active-foreground'],
  active: ['bg-tag-active text-tag-active-foreground'],
  outline: [
    'border border-tag-outline-border bg-tag-outline text-tag-outline-foreground'
  ],
  disabled: [
    'bg-tag-disabled text-tag-disabled-foreground cursor-not-allowed data-[disabled]:opacity-100'
  ]
} as const

export const BASIC_TAG_SIZES = {
  nano: ['h-nano px-standard text-[0.625rem] font-bold rounded-radius-xs'],
  micro: ['h-micro px-standard text-[0.75rem] font-bold rounded-radius-xs'],
  tiny: ['h-tiny px-standard text-[1.125rem] font-bold rounded-radius-xs'],
  small: [
    'h-tiny px-standard text-[1.5rem]  -tracking-[0.009rem] rounded-radius-xs'
  ],
  medium: [
    'h-medium px-standard text-[1.5rem]  -tracking-[0.009rem] rounded-radius-md'
  ],
  large: [
    'h-large px-standard text-[1.5rem]  -tracking-[0.009rem] rounded-radius-lg'
  ],
  'x-large': [
    'h-x-large px-standard text-[1.5rem]  -tracking-[0.009rem] rounded-radius-xl'
  ]
} as const

export const BASIC_TAG_SHAPES = {
  tag: [''],
  pill: ['rounded-radius-full px-standard']
} as const

// Extract keys as arrays for use in stories
export const ALL_BASIC_TAG_VARIANTS = Object.keys(BASIC_TAG_VARIANTS) as Array<
  keyof typeof BASIC_TAG_VARIANTS
>
export const ALL_BASIC_TAG_SIZES = Object.keys(BASIC_TAG_SIZES) as Array<
  keyof typeof BASIC_TAG_SIZES
>
export const ALL_BASIC_TAG_SHAPES = Object.keys(BASIC_TAG_SHAPES) as Array<
  keyof typeof BASIC_TAG_SHAPES
>

// Type exports for better type safety
export type BasicTagSemanticVariant = keyof typeof BASIC_TAG_VARIANTS
export type BasicTagDeprecatedVariantAlias = 'green' | 'red'
export type BasicTagVariant =
  | BasicTagSemanticVariant
  | BasicTagDeprecatedVariantAlias
export type BasicTagSize = keyof typeof BASIC_TAG_SIZES
export type BasicTagShape = keyof typeof BASIC_TAG_SHAPES

const BASIC_TAG_DEPRECATED_VARIANT_ALIASES: Record<
  BasicTagDeprecatedVariantAlias,
  BasicTagSemanticVariant
> = {
  green: 'success',
  red: 'error'
}

const BASIC_TAG_OUTLINED_VARIANT_CLASSES: Record<
  BasicTagSemanticVariant,
  string
> = {
  primary:
    'border-primary bg-primary/10 text-primary data-[hovered]:bg-primary/20',
  secondary:
    'border-secondary bg-secondary/20 text-secondary data-[hovered]:bg-secondary/30',
  destructive:
    'border-destructive/30 bg-destructive/5 text-destructive data-[hovered]:bg-destructive/10',
  muted:
    'border-muted-foreground/30 bg-muted text-muted-foreground data-[hovered]:bg-muted',
  light:
    'border-tag-light-foreground/30 bg-tag-light text-tag-light-foreground data-[hovered]:bg-tag-light',
  success:
    'border-[var(--tokens-success-base)] bg-[var(--tokens-success-extra-light)] text-[var(--tokens-success-base)] data-[hovered]:bg-[var(--tokens-success-light)]',
  error:
    'border-[var(--tokens-error-base)] bg-[var(--tokens-error-extra-light)] text-[var(--tokens-error-base)] data-[hovered]:bg-[var(--tokens-error-light)]',
  yellow:
    'border-[var(--tokens-warn-base)] bg-[var(--tokens-warn-light)] text-tag-yellow-foreground data-[hovered]:bg-[var(--tokens-warn-light)]',
  violet:
    'border-[var(--tokens-chart-violet-line)] bg-[var(--tokens-chart-violet-fill-light)] text-[var(--tokens-chart-violet-line)] data-[hovered]:bg-[var(--tokens-chart-violet-fill-light)]',
  orange:
    'border-[var(--tokens-chart-orange-line)] bg-[var(--tokens-chart-orange-fill-light)] text-[var(--tokens-chart-orange-line)] data-[hovered]:bg-[var(--tokens-chart-orange-fill-light)]',
  purple:
    'border-[var(--tokens-chart-purple-line)] bg-[var(--tokens-chart-purple-fill-light)] text-[var(--tokens-chart-purple-line)] data-[hovered]:bg-[var(--tokens-chart-purple-fill-light)]',
  blue: 'border-[var(--tokens-chart-blue-line)] bg-[var(--tokens-chart-blue-fill-light)] text-[var(--tokens-chart-blue-line)] data-[hovered]:bg-[var(--tokens-chart-blue-fill-light)]',
  brand:
    'border-tag-active-foreground/30 bg-tag-active/20 text-tag-active-foreground data-[hovered]:bg-tag-active/30',
  active:
    'border-tag-active-foreground/30 bg-tag-active/20 text-tag-active-foreground data-[hovered]:bg-tag-active/30',
  outline:
    'border border-tag-outline-border bg-tag-outline text-tag-outline-foreground data-[hovered]:bg-tag-outline',
  disabled:
    'border-current bg-tag-disabled text-tag-disabled-foreground data-[hovered]:bg-tag-disabled'
}

function normalizeBasicTagVariant(
  variant: BasicTagVariant
): BasicTagSemanticVariant {
  if (variant === 'green' || variant === 'red') {
    return BASIC_TAG_DEPRECATED_VARIANT_ALIASES[variant]
  }

  return variant
}

// Default values grouped into a well-named structure
export const BASIC_TAG_DEFAULTS = {
  variant: ensureValue<BasicTagSemanticVariant>('primary'),
  size: ensureValue<BasicTagSize>('micro'),
  shape: ensureValue<BasicTagShape>('tag'),
  maxWidth: '20em' as const
} as const

// Individual constants for internal use (keeping for backward compatibility)
const DEFAULT_VARIANT: BasicTagSemanticVariant = BASIC_TAG_DEFAULTS.variant
const DEFAULT_SIZE: BasicTagSize = BASIC_TAG_DEFAULTS.size
const DEFAULT_SHAPE: BasicTagShape = BASIC_TAG_DEFAULTS.shape
const DEFAULT_MAXWIDTH: string = BASIC_TAG_DEFAULTS.maxWidth
const basicTagVariants = cva(
  [
    /* Base styles */
    'inline-flex items-center gap-2 border px-quarter-standard py-0 font-semibold transition-colors not-italic leading-none',
    /* border */
    'border-transparent',
    /* Focus — inset CSS outline, not an outset box-shadow ring. Tags often
       render inside overflow-clipped containers (e.g. BasicPicker's tags
       area, which is overflow-y-auto), where an outset ring is clipped to a
       sliver beside the tag instead of surrounding it. `-outline-offset-2`
       draws the indicator just inside the tag so it fully surrounds it and is
       never clipped. Only when the tag itself is keyboard-focused, not child
       elements. Keep inset; do not revert to `ring-*`/`ring-offset-*`. */
    'data-[focused]:outline-none data-[focus-visible]:outline-none data-[focus-visible]:outline-2 data-[focus-visible]:-outline-offset-2 data-[focus-visible]:outline-ring',
    /* Disabled */
    'data-[disabled]:cursor-not-allowed data-[disabled]:opacity-50',
    /* Hover: add a drop shadow */
    'data-[hovered]:shadow-sm data-[hovered]:shadow-gray-300'
  ],
  {
    variants: {
      variant: BASIC_TAG_VARIANTS,
      size: BASIC_TAG_SIZES,
      shape: BASIC_TAG_SHAPES
    },
    defaultVariants: {
      variant: DEFAULT_VARIANT,
      size: DEFAULT_SIZE,
      shape: DEFAULT_SHAPE
    }
  }
)

export interface BasicTagProps
  extends AriaTagProps,
    Omit<VariantProps<typeof basicTagVariants>, 'variant' | 'size' | 'shape'> {
  variant?: BasicTagVariant
  size?: BasicTagSize
  shape?: BasicTagShape
  isOutlined?: boolean
  isInteractive?: boolean
  leading?: ReactNode
  trailing?: ReactNode
  maxWidth?: string | number | null
  testId?: string
  testIdKey?: string
}

function renderBasicTagContent({
  children,
  leading,
  trailing,
  maxWidth,
  allowsRemoving,
  isDisabled
}: {
  children: ReactNode
  leading?: ReactNode
  trailing?: ReactNode
  maxWidth: string | number | null
  allowsRemoving: boolean
  isDisabled?: boolean
}) {
  return (
    <>
      {leading && (
        <span
          data-testid={TagSelectors.leading}
          className="inline-flex shrink-0 items-center"
        >
          {leading}
        </span>
      )}

      <span
        data-testid={TagSelectors.label}
        className={cn(maxWidth && 'truncate min-w-0 flex-1')}
      >
        {children}
      </span>

      {trailing && (
        <span
          data-testid={TagSelectors.trailing}
          className="inline-flex shrink-0 items-center"
        >
          {trailing}
        </span>
      )}

      {allowsRemoving && !isDisabled && (
        <AriaButton
          data-testid={TagSelectors.removeButton}
          slot="remove"
          className={cn(
            'rounded-radius-sm opacity-70 ring-offset-background transition-opacity flex-shrink-0',
            'data-[hovered]:opacity-100 data-[hovered]:transform data-[hovered]:scale-125',
            'focus-visible:outline-none',
            'focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2',
            'focus-visible:ring-offset-background'
          )}
        >
          <XIcon aria-hidden className="size-[1em]" />
        </AriaButton>
      )}
    </>
  )
}

function BasicTag({
  children,
  className,
  variant = DEFAULT_VARIANT,
  size = DEFAULT_SIZE,
  shape = DEFAULT_SHAPE,
  isOutlined = false,
  isInteractive: isInteractiveProp,
  leading,
  trailing,
  maxWidth = DEFAULT_MAXWIDTH,
  id,
  textValue: providedTextValue,
  isDisabled: isDisabledProp,
  testId,
  testIdKey,
  ...props
}: BasicTagProps) {
  const basicTagRenderContext = useContext(BasicTagRenderContext)
  const resolvedIsInteractive =
    isInteractiveProp ?? basicTagRenderContext?.isInteractive ?? true
  const resolvedIsDisabled = isDisabledProp ?? basicTagRenderContext?.isDisabled
  const resolvedTextValue =
    providedTextValue ?? (typeof children === 'string' ? children : undefined)
  const resolvedId = isDefined(id) ? String(id) : undefined
  const resolvedStaticChildren =
    typeof children === 'function' ? (resolvedTextValue ?? null) : children
  const resolvedVariant = normalizeBasicTagVariant(variant)
  const resolvedTestIdKey = getTestIdKey(testIdKey, {
    ...props,
    id: resolvedId
  })

  // Convert maxWidth to CSS value
  const maxWidthStyle = isDefined(maxWidth)
    ? typeof maxWidth === 'number'
      ? `${maxWidth}px`
      : maxWidth
    : undefined

  const resolvedClassName = cn(
    basicTagVariants({
      variant: resolvedVariant,
      size,
      shape
    }),
    isOutlined && BASIC_TAG_OUTLINED_VARIANT_CLASSES[resolvedVariant],
    maxWidth && 'min-w-0',
    className
  )

  if (!resolvedIsInteractive) {
    return (
      <span
        data-testid={testId ?? TagSelectors.container}
        data-testid-key={resolvedTestIdKey}
        data-shape={shape}
        data-variant={resolvedVariant}
        data-size={size}
        data-disabled={resolvedIsDisabled || undefined}
        id={resolvedId}
        aria-disabled={resolvedIsDisabled || undefined}
        style={{ maxWidth: maxWidthStyle }}
        className={resolvedClassName}
      >
        {renderBasicTagContent({
          children: resolvedStaticChildren,
          leading,
          trailing,
          maxWidth,
          allowsRemoving: false,
          isDisabled: resolvedIsDisabled
        })}
      </span>
    )
  }

  return (
    <AriaTag
      data-testid={testId ?? TagSelectors.container}
      data-testid-key={resolvedTestIdKey}
      textValue={resolvedTextValue}
      data-shape={shape}
      data-variant={resolvedVariant}
      data-size={size}
      id={resolvedId}
      isDisabled={resolvedIsDisabled}
      style={{ maxWidth: maxWidthStyle }}
      className={composeRenderProps(className, currentClassName =>
        cn(resolvedClassName, currentClassName)
      )}
      {...props}
    >
      {composeRenderProps(children, (children, renderProps) =>
        renderBasicTagContent({
          children,
          leading,
          trailing,
          maxWidth,
          allowsRemoving: renderProps.allowsRemoving,
          isDisabled: resolvedIsDisabled
        })
      )}
    </AriaTag>
  )
}

export { BasicTag, basicTagVariants }
