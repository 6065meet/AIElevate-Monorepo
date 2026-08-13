/**
 * Represents an AG Grid-specific selector for cells, headers, or rows.
 * AG Grid uses col-id and row-id attributes instead of data-testid.
 */
export class AgGridSelector {
  type: 'cell' | 'header' | 'row'
  colId?: string
  rowId?: string
  typescriptSelectorName: string | null = null

  constructor(type: 'cell', colId: string, rowId: string)
  constructor(type: 'header', colId: string)
  constructor(type: 'row', rowId: string)
  constructor(
    type: 'cell' | 'header' | 'row',
    colIdOrRowId: string,
    rowId?: string
  ) {
    this.type = type

    if (type === 'cell') {
      this.colId = colIdOrRowId
      this.rowId = rowId
    } else if (type === 'header') {
      this.colId = colIdOrRowId
    } else if (type === 'row') {
      this.rowId = colIdOrRowId
    }
  }

  /**
   * Build the selector string for querying the DOM.
   * Examples:
   * - Cell: [row-id="org-123"][role="row"] [col-id="name"][role="gridcell"]
   * - Header: [col-id="name"][role="columnheader"]
   * - Row: [row-id="org-123"][role="row"]
   */
  buildTestIdString(): string {
    if (this.type === 'cell' && this.colId && this.rowId) {
      // Cell selector needs to reflect DOM hierarchy: row contains gridcell
      return `[row-id="${this.rowId}"][role="row"] [col-id="${this.colId}"][role="gridcell"]`
    }

    if (this.type === 'header' && this.colId) {
      return `[col-id="${this.colId}"][role="columnheader"]`
    }

    if (this.type === 'row' && this.rowId) {
      return `[row-id="${this.rowId}"][role="row"]`
    }

    return ''
  }

  /**
   * Build the TypeScript selector string.
   * This will be populated when we map col-id values to TypeScript selector paths.
   * Examples:
   * - ['agGridCell', 'TestSelectors.pages.EhrConnectionRoute.columns.name', 'org-123']
   * - ['agGridHeader', 'TestSelectors.pages.EhrConnectionRoute.columns.name']
   * - ['agGridRow', 'org-123']
   */
  buildTSString(): string | null {
    if (!this.typescriptSelectorName) {
      // Return a generic representation if no TS selector is mapped
      if (this.type === 'cell') {
        return `['agGridCell', '${this.colId}', '${this.rowId}']`
      }
      if (this.type === 'header') {
        return `['agGridHeader', '${this.colId}']`
      }
      if (this.type === 'row') {
        return `['agGridRow', '${this.rowId}']`
      }
    }

    // When we have a TS selector name mapped from col-id
    if (this.type === 'cell') {
      return `['agGridCell', ${this.typescriptSelectorName}, '${this.rowId}']`
    }
    if (this.type === 'header') {
      return `['agGridHeader', ${this.typescriptSelectorName}]`
    }
    if (this.type === 'row') {
      return `['agGridRow', '${this.rowId}']`
    }

    return null
  }

  /**
   * Set the TypeScript selector name for this AG Grid element.
   * This should be called when we have a mapping from col-id to selector path.
   */
  setTypescriptSelectorName(name: string) {
    this.typescriptSelectorName = name
  }
}
