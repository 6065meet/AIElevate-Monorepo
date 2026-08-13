import { BasicCheckbox } from '@/service-design-system/components/current/form/checkboxes/BasicCheckbox'
import { cn } from '@/service-design-system/lib/utils'
import { FilterToggleCheckboxSelectors } from '@/service-design-system/selectors/components'

export interface FilterToggleCheckboxProps {
  /** Whether this filter is currently selected/visible */
  isSelected: boolean
  /** Callback when checkbox state changes */
  onChange: (isSelected: boolean) => void
  /** Label text for the checkbox */
  label: string
  /** Additional class name for the component */
  className?: string
  /**
   * Override the default data-testid selector.
   * Not used in practice; defaults to `FilterToggleCheckboxSelectors.checkbox`.
   */
  testId?: string
  /** Sets the data-testid-key attribute. Defaults to a kebab-cased version of the label. */
  testIdKey?: string
}

/**
 * A checkbox used to toggle the visibility of a filter in a filter bar.
 * Intended to be used inside a `FilterToggleCheckboxList`.
 */
export const FilterToggleCheckbox = ({
  isSelected,
  onChange,
  label,
  className,
  testId,
  testIdKey
}: FilterToggleCheckboxProps) => (
  <BasicCheckbox
    className={cn(className)}
    isSelected={isSelected}
    onChange={onChange}
    testId={testId ?? FilterToggleCheckboxSelectors.checkbox}
    testIdKey={testIdKey || label.toLowerCase().replace(/\s+/g, '-')}
  >
    {label}
  </BasicCheckbox>
)
