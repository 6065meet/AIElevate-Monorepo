import { ClaimFlowRouteSelectors } from '@/library-common-resources/testing/selectors/webapp'
import { BasicCheckbox } from '@/service-design-system'

interface FilterToggleCheckboxProps {
  /**
   * Whether this filter is currently visible
   */
  isSelected: boolean
  /**
   * Callback when checkbox state changes
   */
  onChange: (isSelected: boolean) => void
  /**
   * Translation key for the checkbox label
   */
  label: string
  /**
   * Optional unique test key for the checkbox
   */
  testKey?: string
}

export const FilterToggleCheckbox = ({
  isSelected,
  onChange,
  label,
  testKey
}: FilterToggleCheckboxProps) => {
  return (
    <BasicCheckbox
      isSelected={isSelected}
      onChange={onChange}
      data-testid={ClaimFlowRouteSelectors.filterToggle}
      data-testid-key={testKey || label.toLowerCase().replace(/\s+/g, '-')}
    >
      {label}
    </BasicCheckbox>
  )
}
