import { XIcon } from 'lucide-react'
import type * as React from 'react'
import {
  getClearButtonIconSize,
  normalizeSize
} from '@/service-design-system/lib/componentSizes'
import {
  COMPOSITE_CONTROL_ACCESSORY_BUTTON_FOCUS_CLASSES,
  COMPOSITE_CONTROL_ACCESSORY_FOCUS_SCOPE
} from '@/service-design-system/lib/compositeControlFocus'
import { cn } from '@/service-design-system/lib/utils'
import { DatePickerSelectors } from '@/service-design-system/selectors/components/DatePicker'
import type { DATE_RANGE_PICKER_SIZES } from './BasicDateRangePicker'

interface ClearButtonProps {
  show: boolean
  onClear: () => void
  subVariant?: 'primary' | 'secondary' | 'destructive'
  textVariant?: 'primary' | 'secondary' | 'destructive' | 'text'
  triggerTextClassName?: string
  size?: (typeof DATE_RANGE_PICKER_SIZES)[number]
  clearButtonAriaLabel?: string
  clearButtonIcon?: React.ReactNode
  addOn?: 'left' | 'right' | 'secondary'
  bordered?: boolean
  isDisabled?: boolean
  'data-testid'?: string
  'data-testid-key'?: string
}

export function ClearButton({
  show,
  onClear,
  subVariant,
  textVariant,
  triggerTextClassName,
  size,
  clearButtonAriaLabel,
  clearButtonIcon,
  addOn,
  bordered = false,
  isDisabled = false,
  ...props
}: ClearButtonProps) {
  // Define text variant classes for use in all text and interactive elements
  const textVariantClasses = textVariant
    ? {
        'text-primary font-bold': textVariant === 'primary',
        'text-secondary font-bold': textVariant === 'secondary',
        'text-destructive font-bold': textVariant === 'destructive',
        'text-foreground font-bold': textVariant === 'text'
      }
    : undefined

  if (!show || isDisabled) {
    return null
  }

  const handlePointerDown: React.PointerEventHandler<HTMLButtonElement> = e => {
    // Prevent the DateRangePicker / FieldGroup from treating this as a trigger interaction
    e.stopPropagation()
  }
  const handleMouseDown: React.MouseEventHandler<HTMLButtonElement> = e => {
    e.stopPropagation()
  }
  const handleClick: React.MouseEventHandler<HTMLButtonElement> = e => {
    e.stopPropagation()
    if (!isDisabled) {
      onClear()
    }
  }
  // Activate on Enter/Space explicitly rather than relying on the browser's
  // synthetic click. When this button is nested inside a react-aria
  // DateRangePicker (the custom-range layout), the picker group's own keydown
  // handling calls preventDefault on Enter/Space, which suppresses the native
  // key→click the button would otherwise get — so keyboard users could focus the
  // clear button but not trigger it. Handling the key here (before it bubbles to
  // the picker) keeps the button keyboard-operable in every context, matching the
  // RAC-Button-based CalendarTriggerButton beside it.
  const handleKeyDown: React.KeyboardEventHandler<HTMLButtonElement> = e => {
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault()
      e.stopPropagation()
      if (!isDisabled) {
        onClear()
      }
    }
  }

  return (
    <button
      data-testid={
        props['data-testid'] || DatePickerSelectors.clearButton.button
      }
      data-testid-key={props['data-testid-key']}
      data-focus-scope={COMPOSITE_CONTROL_ACCESSORY_FOCUS_SCOPE}
      type="button"
      aria-label={clearButtonAriaLabel || 'Clear date range'}
      onPointerDown={handlePointerDown}
      onMouseDown={handleMouseDown}
      onClick={handleClick}
      onKeyDown={handleKeyDown}
      disabled={isDisabled}
      className={cn(
        // Base reset + sizing (mirror of ghost/icon button styling)
        'inline-flex items-center justify-center my-1 mx-0 px-0 disabled:opacity-50',
        COMPOSITE_CONTROL_ACCESSORY_BUTTON_FOCUS_CLASSES,
        // Hover / active styles to approximate ghost variant
        'hover:bg-accent hover:text-accent-foreground focus-visible:text-accent-foreground',
        {
          'text-primary': subVariant === 'primary',
          'text-secondary': subVariant === 'secondary',
          'text-destructive': subVariant === 'destructive',
          'size-5': size === 'sm' || size === undefined,
          'size-6': size === 'md',
          'size-7': size === 'lg'
        },
        addOn && {
          'h-full min-h-full w-auto': true,
          'relative px-[9px] py-2 my-0 rounded-none':
            addOn === 'left' || addOn === 'right',
          'rounded-r-md': addOn === 'right',
          'rounded-l-md': addOn === 'left',
          'rounded-none px-1.5 py-2 my-0': addOn === 'secondary'
        },
        bordered &&
          addOn && {
            'border-r border-outline': addOn === 'right',
            'border-l border-outline': addOn === 'left' || addOn === 'secondary'
          },
        textVariantClasses,
        triggerTextClassName
      )}
    >
      {clearButtonIcon || (
        <XIcon aria-hidden size={getClearButtonIconSize(normalizeSize(size))} />
      )}
      <span className="sr-only">
        {clearButtonAriaLabel || 'Clear date range'}
      </span>
    </button>
  )
}
