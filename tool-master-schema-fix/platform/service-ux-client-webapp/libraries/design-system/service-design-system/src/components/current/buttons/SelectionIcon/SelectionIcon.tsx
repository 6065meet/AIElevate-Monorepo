import { ChevronDown } from 'lucide-react'
import type React from 'react'
import {
  type ComponentSize,
  getIconContainerClasses
} from '@/service-design-system/lib/componentSizes'
import { cn } from '@/service-design-system/lib/utils'

export interface SelectionIconProps {
  /** Size of the icon - affects positioning and dimensions */
  size?: ComponentSize
  /** Custom icon to display instead of the default chevron */
  icon?: React.ReactNode
  /** Additional CSS classes to apply */
  className?: string
  /** Whether the icon should be invisible (but still take up space) */
  isInvisible?: boolean
  /** Test ID for testing */
  'data-testid'?: string
  /** Test ID key for testing */
  'data-testid-key'?: string
}

// Helper to create properly sized chevron icon
// Lucide-react icons need explicit size prop (default is 24px)
// Icon sizes: sm=14px, md=16px, lg=24px
const getDefaultChevronIcon = (size: ComponentSize = 'md') => {
  let iconSize: number
  switch (size) {
    case 'sm':
    case 'icon':
      iconSize = 14
      break
    case 'lg':
      iconSize = 24
      break
    default:
      iconSize = 16
      break
  }
  return <ChevronDown aria-hidden="true" size={iconSize} />
}

/**
 * SelectionIcon Component
 *
 * A consistently positioned icon used in selection components (selects, pickers, filters).
 * Displays a chevron icon by default, but can be customized with any icon.
 * Uses absolute positioning with centralized sizing utilities.
 *
 * @example
 * ```tsx
 * // Default chevron icon
 * <SelectionIcon size="md" />
 *
 * // Custom icon
 * <SelectionIcon size="lg" icon={<Calendar size={18} />} />
 *
 * // Invisible (for placeholder positioning)
 * <SelectionIcon size="sm" isInvisible />
 * ```
 */
export function SelectionIcon({
  size = 'md',
  icon,
  className,
  isInvisible = false,
  'data-testid': testId,
  'data-testid-key': testIdKey
}: SelectionIconProps) {
  const displayIcon = icon !== undefined ? icon : getDefaultChevronIcon(size)

  return (
    <span
      className={cn(
        'absolute rounded-md flex items-center justify-center',
        getIconContainerClasses(size),
        {
          invisible: isInvisible
        },
        className
      )}
      data-testid={testId}
      data-testid-key={testIdKey}
    >
      {displayIcon}
    </span>
  )
}
