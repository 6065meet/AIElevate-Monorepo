/**
 * Context information passed to filter language callbacks
 */
export interface FilterLanguageContext {
  /** Number of items (selected count, total count, etc.) */
  count: number
  /** Label of the first selected item (for active filter display) */
  firstLabel?: string
}

/**
 * Callback function type for filter language labels
 * Receives context with count and optionally firstLabel
 */
export type FilterLanguageCallback = (context: FilterLanguageContext) => string

/**
 * Language for a single filter
 *
 * All properties accept either:
 * - Pre-translated strings for simple labels
 * - Callback functions for labels that need interpolation/pluralization
 */
export interface FilterLanguage {
  /** Placeholder text for the filter input */
  placeholder: string | FilterLanguageCallback
  /** Label showing how many items are selected (e.g., "3 selected") */
  selectedCountLabel: string | FilterLanguageCallback
  /** Label showing total count of available items (e.g., "15 items") - uses pluralization */
  totalCountLabel: string | FilterLanguageCallback
  /** Label for active filter display (e.g., "2 payers", "Item A") - uses pluralization */
  activeFilterLabel: string | FilterLanguageCallback
}
