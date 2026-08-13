import { CalendarIcon } from 'lucide-react'
import { Button } from '@/service-design-system/index'
import { normalizeSize } from '@/service-design-system/lib/componentSizes'
import {
  COMPOSITE_CONTROL_ACCESSORY_ARIA_BUTTON_FOCUS_CLASSES,
  COMPOSITE_CONTROL_ACCESSORY_FOCUS_SCOPE
} from '@/service-design-system/lib/compositeControlFocus'
import { cn } from '@/service-design-system/lib/utils'
import { DatePickerSelectors } from '@/service-design-system/selectors/components/DatePicker'
import type { DATE_RANGE_PICKER_SIZES } from './BasicDateRangePicker'

interface CalendarTriggerButtonProps {
  subVariant?: 'primary' | 'secondary' | 'destructive'
  textVariant?: 'primary' | 'secondary' | 'destructive' | 'text'
  triggerTextClassName?: string
  size?: (typeof DATE_RANGE_PICKER_SIZES)[number]
  buttonAriaLabel: string
  buttonIcon?: React.ReactNode
  addOn?: 'left' | 'right'
  isDisabled?: boolean
  testId?: string
  testIdKey?: string
}

export function CalendarTriggerButton({
  subVariant,
  textVariant,
  triggerTextClassName,
  size,
  buttonAriaLabel,
  buttonIcon,
  addOn,
  isDisabled = false,
  testId,
  testIdKey
}: CalendarTriggerButtonProps) {
  // Define text variant classes for use in all text and interactive elements
  const textVariantClasses = textVariant
    ? {
        'text-primary font-bold': textVariant === 'primary',
        'text-secondary font-bold': textVariant === 'secondary',
        'text-destructive font-bold': textVariant === 'destructive',
        'text-foreground font-bold': textVariant === 'text'
      }
    : undefined

  return (
    <Button
      testId={testId || DatePickerSelectors.calendarTriggerButton.button}
      testIdKey={testIdKey}
      data-focus-scope={COMPOSITE_CONTROL_ACCESSORY_FOCUS_SCOPE}
      variant="ghost"
      size={size === 'lg' ? 'lg' : size === 'sm' ? 'sm' : 'icon'}
      slot="trigger"
      isDisabled={isDisabled}
      className={cn(
        'calendar-trigger mx-0 my-1 p-1 px-[9px] data-[focus-visible]:ring-offset-0',
        COMPOSITE_CONTROL_ACCESSORY_ARIA_BUTTON_FOCUS_CLASSES,
        {
          'text-primary': subVariant === 'primary',
          'text-secondary': subVariant === 'secondary',
          'text-destructive': subVariant === 'destructive',
          'size-5': size === 'sm' || size === undefined,
          'size-6': size === 'md',
          'size-7': size === 'lg'
        },
        // Add-on styling
        addOn && {
          'h-full min-h-full w-auto': true,
          'relative border-l border-outline py-2 my-0 rounded-none':
            addOn === 'right',
          'relative border-r border-outline py-2 my-0 rounded-none':
            addOn === 'left',
          'rounded-r-md hover:bg-accent focus-visible:bg-accent':
            addOn === 'right',
          'rounded-l-md hover:bg-accent focus-visible:bg-accent':
            addOn === 'left'
        },
        textVariantClasses,
        triggerTextClassName
      )}
      aria-label={buttonAriaLabel}
      iconBefore={
        buttonIcon || (
          <CalendarIcon
            aria-hidden
            size={(() => {
              // Standardized icon sizes: sm=14px, md=16px, lg=24px (matching clear button)
              const normalizedSize = normalizeSize(size)
              if (normalizedSize === 'lg') return 24
              if (normalizedSize === 'sm') return 14
              return 16
            })()}
          />
        )
      }
    />
  )
}
