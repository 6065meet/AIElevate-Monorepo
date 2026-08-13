import type { BasicPickerProps } from '@/service-design-system'

/**
 * UI customizations for a filter
 */

export interface DataGridFilterUIConfig {
  /**
   * Custom renderer for filter options
   * Allows rendering options with icons, formatting, etc.
   */
  renderOption?: (value: string, label: string) => React.ReactNode

  /**
   * Custom renderer for active filter label
   * Used to display the selected value in the filter button
   * Returns a string that will be shown when the filter is active
   */
  renderLabel?: (value: string, label: string) => string

  /**
   * Custom renderer for selected items in the BasicPicker trigger.
   * Useful when the trigger should show richer content than the default text or tags.
   */
  renderTriggerLabel?: (params: {
    selectedIds: string[]
    selectedItems: Array<Record<string, unknown>>
    placeholderText: string
  }) => React.ReactNode

  /**
   * Built-in BasicPicker text display mode for the trigger label.
   * When omitted, DataGrid continues to use its translated active-filter summary label.
   */
  triggerTextMode?: BasicPickerProps<Record<string, unknown>>['triggerTextMode']

  /**
   * Built-in BasicPicker trigger label mode.
   * When omitted, DataGrid may choose a layout-specific default.
   */
  triggerLabelMode?: BasicPickerProps<
    Record<string, unknown>
  >['triggerLabelMode']

  /**
   * Shape to use for BasicPicker tags when the trigger label mode renders tags.
   */
  tagShape?: BasicPickerProps<Record<string, unknown>>['tagShape']

  /**
   * Resolves the variant for each selected BasicPicker tag when tags mode is active.
   */
  getTagVariant?: BasicPickerProps<Record<string, unknown>>['getTagVariant']

  /**
   * Controls when BasicPicker filters commit user-driven selection changes.
   * Defaults to 'immediate', which is debounced in BasicPicker so rapid selection changes can collapse into one grid refresh.
   */
  onChangeBehavior?: BasicPickerProps<
    Record<string, unknown>
  >['onChangeBehavior']

  /**
   * Debounce delay in milliseconds for `onChangeBehavior="immediate"`.
   * When omitted, BasicPicker uses its built-in default.
   */
  immediateChangeDebounceMs?: BasicPickerProps<
    Record<string, unknown>
  >['immediateChangeDebounceMs']

  /**
   * Custom formatter for numeric filter values
   * Used to format numeric values for display (e.g., add currency symbols, decimals)
   * Only applicable to numeric filters
   */
  valueFormatter?: (value: string) => string

  /**
   * Maximum width for the trigger label in BasicPicker filters
   * Sets the maxWidth CSS property on the trigger label to prevent it from becoming too wide
   * Can be a string (e.g., '200px', '20em') or undefined for no constraint
   */
  triggerLabelMaxWidth?: string

  /**
   * Width for the BasicPicker popover/dropdown.
   * When provided, overrides the default behavior of matching the trigger button width.
   * Can be a CSS width value (e.g., '400px', '20rem', 'fit-content') or 'auto'.
   */
  popoverWidth?: string

  /**
   * Additional className passed to BasicPicker.
   * Useful for layout-specific sizing, such as forcing a popover-row trigger to fill the available width.
   */
  className?: BasicPickerProps<Record<string, unknown>>['className']
}
