import { BasicCheckbox } from '@ailevate/design-system'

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
}

export const FilterToggleCheckbox = ({
  isSelected,
  onChange,
  label
}: FilterToggleCheckboxProps) => {
  return (
    <BasicCheckbox isSelected={isSelected} onChange={onChange}>
      {label}
    </BasicCheckbox>
  )
}
