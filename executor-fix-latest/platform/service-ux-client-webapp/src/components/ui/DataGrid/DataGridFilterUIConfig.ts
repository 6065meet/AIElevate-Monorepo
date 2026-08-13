/**
 * UI customizations for a filter
 */

export interface DataGridFilterUIConfig {
  /**
   * Custom renderer for filter options
   * Allows rendering options with icons, formatting, etc.
   */
  renderOption?: (value: string, label: string) => React.ReactNode
}
