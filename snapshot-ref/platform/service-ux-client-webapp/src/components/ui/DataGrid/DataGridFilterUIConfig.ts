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
}
