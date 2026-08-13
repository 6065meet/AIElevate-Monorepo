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
}
