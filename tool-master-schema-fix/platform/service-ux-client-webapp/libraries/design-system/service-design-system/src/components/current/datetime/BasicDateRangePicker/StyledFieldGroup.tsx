import type { ComponentProps } from 'react'
import { FieldGroup } from '@/service-design-system/index'
import { COMPOSITE_CONTROL_FIELD_FOCUS_RING_CLASSES } from '@/service-design-system/lib/compositeControlFocus'
import { getPopoverOpenCompositeControlClasses } from '@/service-design-system/lib/popoverOpenControlStyles'
import { cn } from '@/service-design-system/lib/utils'
import type { DATE_RANGE_PICKER_SIZES } from './BasicDateRangePicker'

interface StyledFieldGroupProps extends ComponentProps<typeof FieldGroup> {
  subVariant?: 'primary' | 'secondary' | 'destructive'
  textVariant?: 'primary' | 'secondary' | 'destructive' | 'text'
  size?: (typeof DATE_RANGE_PICKER_SIZES)[number]
  labelId?: string
  className?: string
  children: React.ReactNode
  isHighlighted?: boolean
  isInvalid?: boolean
  isDisabled?: boolean
  /** When the control's inputs stack (narrow container), grow to fit the rows. */
  stacked?: boolean
  /** Ref to the underlying group element (used to measure overflow for stacking). */
  fieldGroupRef?: React.Ref<HTMLDivElement>
}

/**
 * A styled wrapper around FieldGroup that provides consistent styling
 * across all BasicDateRangePicker components
 */
export function StyledFieldGroup({
  subVariant,
  textVariant,
  size,
  labelId,
  className,
  children,
  isHighlighted = false,
  isInvalid = false,
  isDisabled = false,
  stacked = false,
  fieldGroupRef,
  ...props
}: StyledFieldGroupProps) {
  const fieldGroupBaseClasses = cn(
    'relative flex w-full items-center overflow-hidden rounded-md border px-0 py-0 transition-colors whitespace-nowrap',
    // The composite focus outline (COMPOSITE_CONTROL_FIELD_FOCUS_RING_CLASSES)
    // is the one indicator for this group — suppress the base FieldGroup's
    // own data-[focus-within]:ring-1, which drew a second, inner rectangle.
    'data-[focus-within]:ring-0',
    'bg-control-bg border-control-border data-[hovered]:border-control-button-hover-border data-[disabled]:border-control-disabled-border',
    'data-[disabled]:opacity-100 data-[disabled]:bg-control-disabled-bg data-[disabled]:text-control-disabled-text data-[disabled]:border-control-disabled-border',
    {
      'text-xs': size === 'sm' || size === undefined,
      'text-sm': size === 'md',
      'text-base': size === 'lg'
    },
    // Fixed row height by size (overrides the base FieldGroup's own `h-9`); when
    // the inputs stack, grow to fit them (a single row keeps the exact height).
    stacked
      ? 'h-auto min-h-9'
      : {
          'h-8': size === 'sm' || size === undefined,
          'h-9': size === 'md',
          'h-11': size === 'lg'
        }
  )
  const textColorClasses =
    'text-control-text data-[hovered]:text-control-button-hover-text data-[disabled]:text-control-disabled-text'
  const fieldGroupBorderClasses = subVariant
    ? {
        'border-primary dark:border-primary': subVariant === 'primary',
        'border-secondary dark:border-secondary': subVariant === 'secondary',
        'border-destructive dark:border-destructive':
          subVariant === 'destructive'
      }
    : undefined
  const fieldGroupTextColorClasses = subVariant
    ? {
        'text-primary dark:text-primary': subVariant === 'primary',
        'text-secondary dark:text-secondary': subVariant === 'secondary',
        'text-destructive dark:text-destructive': subVariant === 'destructive'
      }
    : undefined

  const fieldGroupHighlightClasses = {
    'border-control-highlight-border': isHighlighted
  }

  return (
    <FieldGroup
      ref={fieldGroupRef}
      aria-labelledby={labelId}
      isDisabled={isDisabled}
      isInvalid={isInvalid}
      className={cn(
        fieldGroupBaseClasses,
        textColorClasses,
        COMPOSITE_CONTROL_FIELD_FOCUS_RING_CLASSES,
        getPopoverOpenCompositeControlClasses(),
        fieldGroupBorderClasses,
        fieldGroupHighlightClasses,
        fieldGroupTextColorClasses,
        {
          'border-control-error-border': isInvalid
        },
        className
      )}
      {...props}
    >
      {children}
    </FieldGroup>
  )
}

/**
 * Hook to get the text variant classes for use in child components
 */
export function useTextVariantClasses(
  textVariant?: 'primary' | 'secondary' | 'destructive' | 'text'
) {
  return textVariant
    ? {
        'text-primary font-bold': textVariant === 'primary',
        'text-secondary font-bold': textVariant === 'secondary',
        'text-destructive font-bold': textVariant === 'destructive',
        'text-foreground font-bold': textVariant === 'text'
      }
    : undefined
}
/**
 * Hook to get the base text color classes for use in child components
 */
export function useTextColorClasses() {
  return 'text-control-text data-[disabled]:text-control-disabled-text'
}

/**
 * Hook to get the effective trigger text classes based on size, textVariant, and textColorClasses
 */
export function useEffectiveTriggerTextClasses(
  size?: (typeof DATE_RANGE_PICKER_SIZES)[number],
  textVariant?: 'primary' | 'secondary' | 'destructive' | 'text',
  triggerTextClassName?: string
) {
  const textVariantClasses = useTextVariantClasses(textVariant)
  const textColorClasses = useTextColorClasses()

  return cn(
    {
      'text-xs': size === 'sm' || size === undefined,
      'text-sm': size === 'md',
      'text-base': size === 'lg'
    },
    textColorClasses,
    textVariantClasses,
    triggerTextClassName
  )
}

export function usePlaceholderTriggerTextClasses(
  size?: (typeof DATE_RANGE_PICKER_SIZES)[number],
  triggerTextClassName?: string,
  isDisabled = false
) {
  return cn(
    {
      'text-xs': size === 'sm' || size === undefined,
      'text-sm': size === 'md',
      'text-base': size === 'lg'
    },
    isDisabled ? 'text-control-disabled-text' : 'text-muted-foreground',
    triggerTextClassName
  )
}
