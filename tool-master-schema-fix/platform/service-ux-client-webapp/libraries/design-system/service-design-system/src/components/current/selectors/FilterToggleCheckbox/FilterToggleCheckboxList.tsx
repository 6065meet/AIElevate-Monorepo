import type React from 'react'
import { cn } from '@/service-design-system/lib/utils'
import { FilterToggleCheckboxSelectors } from '@/service-design-system/selectors/components'

export interface FilterToggleCheckboxListProps {
  /** FilterToggleCheckbox items to render */
  children: React.ReactNode
  /** Additional class name for the list container */
  className?: string
  /**
   * Override the default data-testid selector.
   * Not used in practice; defaults to `FilterToggleCheckboxSelectors.list`.
   */
  testId?: string
  /** Sets the data-testid-key attribute */
  testIdKey?: string
}

/**
 * Container for a vertical list of `FilterToggleCheckbox` items inside a
 * filter visibility popover. Provides consistent spacing between items.
 */
export const FilterToggleCheckboxList = ({
  children,
  className,
  testId,
  testIdKey
}: FilterToggleCheckboxListProps) => (
  <div
    className={cn('flex flex-col gap-2', className)}
    data-testid={testId ?? FilterToggleCheckboxSelectors.list}
    data-testid-key={testIdKey}
  >
    {children}
  </div>
)
