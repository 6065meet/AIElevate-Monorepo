import { X } from 'lucide-react'
import type React from 'react'
import {
  type ComponentSize,
  getClearButtonContainerClasses,
  getClearButtonIconSize
} from '@/service-design-system/lib/componentSizes'
import {
  COMPOSITE_CONTROL_ACCESSORY_BUTTON_FOCUS_CLASSES,
  COMPOSITE_CONTROL_ACCESSORY_FOCUS_SCOPE
} from '@/service-design-system/lib/compositeControlFocus'
import { cn } from '@/service-design-system/lib/utils'

export interface ClearButtonProps {
  /** Handler called when the clear button is clicked */
  onClear: () => void
  /** Size of the button - affects icon size and positioning */
  size?: ComponentSize
  /** Custom icon to display instead of the default X */
  icon?: React.ReactNode
  /** Additional CSS classes to apply */
  className?: string
  /** Aria label for accessibility */
  'aria-label'?: string
  /** Whether the button should be hidden from screen readers */
  'aria-hidden'?: boolean
  /** Tab index for keyboard navigation */
  tabIndex?: number
  /** Whether the button should be disabled */
  isDisabled?: boolean
  /** Test ID for testing */
  'data-testid'?: string
  /** Test ID key for testing */
  'data-testid-key'?: string
  /** Whether to show the button on group hover (default: false) */
  showOnGroupHover?: boolean
  /** Whether to show the button on group focus (default: false) */
  showOnGroupFocus?: boolean
  /** Additional positioning classes - allows override of default positioning */
  positionClasses?: string
}

// Helper to create properly sized clear button icon
// Uses shared getClearButtonIconSize for consistency across all clear buttons
const getClearButtonIcon = (size: ComponentSize = 'md') => {
  return <X size={getClearButtonIconSize(size)} />
}

// Helper to get clear button positioning and sizing classes
// Container includes position, dimensions, and p-1 padding
const getClearButtonClasses = (size: ComponentSize = 'md') => {
  return getClearButtonContainerClasses(size)
}

// Base classes for the clear button with visibility behavior
// Note: p-1 padding is included in getClearButtonContainerClasses
const getBaseClasses = (showOnGroupHover = false, showOnGroupFocus = false) => {
  const baseClasses =
    'absolute rounded-md z-10 min-w-0 transition-opacity flex items-center justify-center hover:bg-accent'

  if (showOnGroupHover || showOnGroupFocus) {
    const visibilityClasses = []
    if (showOnGroupHover) {
      visibilityClasses.push('group-hover:opacity-100', 'group-hover:visible')
    }
    if (showOnGroupFocus) {
      visibilityClasses.push(
        'group-focus-within:opacity-100',
        'group-focus-within:visible'
      )
    }

    return cn(baseClasses, 'opacity-0 invisible', visibilityClasses)
  }

  return baseClasses
}

export function ClearButton({
  onClear,
  size = 'md',
  icon,
  className,
  'aria-label': ariaLabel = 'Clear',
  'aria-hidden': ariaHidden,
  tabIndex = -1,
  isDisabled = false,
  'data-testid': testId,
  'data-testid-key': testIdKey,
  showOnGroupHover = false,
  showOnGroupFocus = false,
  positionClasses,
  ...props
}: ClearButtonProps) {
  const buttonIcon = icon !== undefined ? icon : getClearButtonIcon(size)
  const positioningClasses = positionClasses || getClearButtonClasses(size)
  const baseClasses = getBaseClasses(showOnGroupHover, showOnGroupFocus)

  return (
    <button
      type="button"
      onClick={onClear}
      disabled={isDisabled}
      tabIndex={tabIndex}
      aria-label={ariaLabel}
      aria-hidden={ariaHidden}
      data-focus-scope={COMPOSITE_CONTROL_ACCESSORY_FOCUS_SCOPE}
      data-testid={testId}
      data-testid-key={testIdKey}
      className={cn(
        baseClasses,
        positioningClasses,
        COMPOSITE_CONTROL_ACCESSORY_BUTTON_FOCUS_CLASSES,
        {
          'cursor-not-allowed opacity-50': isDisabled
        },
        className
      )}
      {...props}
    >
      {buttonIcon}
    </button>
  )
}

export { getClearButtonClasses, getClearButtonIcon }
