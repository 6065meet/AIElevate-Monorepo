/**
 * Serializable filter state for localStorage persistence
 * @template TSortableColumnId - Union type of sortable column IDs (default: string)
 * @template TFilterKey - Union type of filter keys (default: string)
 */
export interface FilterState<
  TSortableColumnId extends string = string,
  TFilterKey extends string = string
> {
  visibleFilters: Record<TFilterKey, boolean>
  selectedFilters: Record<TFilterKey, string[]>
  sortModel?: {
    colId: TSortableColumnId
    sort: 'asc' | 'desc'
  }
}
