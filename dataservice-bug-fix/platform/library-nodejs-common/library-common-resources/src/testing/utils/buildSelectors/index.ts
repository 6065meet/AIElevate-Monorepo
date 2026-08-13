import { isDefined } from '../../../utils/predicates'
import { TestSelectors } from '../..'
import { AgGridSelector } from './AgGridSelector'
import { Selector } from './Selector'

export { AgGridSelector } from './AgGridSelector'
// Re-export classes for external use
export { Selector } from './Selector'

const reversedSelectors: Record<string, string> = {}

/**
 * A raw data-testid value (e.g., "dialog--container")
 */
export type DataTestIdValue = string

/**
 * A raw data-testid-key value for dynamic identification (e.g., "org-name")
 */
export type DataTestIdKeyValue = string

/**
 * AG Grid specific attributes
 */
export type AgGridColId = string
export type AgGridRowId = string
export type AgGridRowIndex = number

/**
 * AG Grid selector types:
 * - cell: [colId, rowId] - identifies a specific cell
 * - header: ['header', colId] - identifies a column header
 * - row: ['row', rowId] - identifies a row
 */
export type AgGridSelectorType =
  | ['cell', AgGridColId, AgGridRowId]
  | ['header', AgGridColId]
  | ['row', AgGridRowId]

/**
 * A data-testid value optionally paired with a data-testid-key,
 * or an AG Grid selector.
 * Either a simple testId or a [testId, key] tuple, or an AG Grid selector.
 */
export type TestIdSelector =
  | DataTestIdValue
  | [testId: DataTestIdValue, key: DataTestIdKeyValue]
  | AgGridSelectorType

/**
 * TestIdSelector with TypeScript path parts.
 * Supports standard data-testid selectors and AG Grid selectors.
 */
export type TsPath = Array<
  | string
  | [string, string]
  | ['agGridCell', string, string]
  | ['agGridHeader', string]
  | ['agGridRow', string]
>

/**
 * Props object for extracting data-testid-key values
 */
export type PropsWithIdentifiers = {
  'aria-label'?: string
  name?: string
  id?: string
  value?: string | number | number[] | unknown
  [key: string]: unknown
}

/**
 * Retrieve all data-testid selectors from a DOM element up to the root.
 * Also detects and includes AG Grid-specific selectors (col-id, row-id).
 */
export function extractTestIdSelectorsFromDomElement(
  domElement: HTMLElement
): TestIdSelector[] {
  const selectors: TestIdSelector[] = []
  let element: HTMLElement | null = domElement
  let capturedColId: string | null = null // Track col-id from gridcell
  let capturedRowId: string | null = null // Track row-id from row
  let cellSelectorCreated = false // Track if cell selector has been created

  while (element) {
    const colId = element.getAttribute('col-id')
    const rowId = element.getAttribute('row-id')
    const role = element.getAttribute('role')

    // AG Grid cell detection - col-id is on gridcell, row-id is on row element
    if (colId && role === 'gridcell' && !capturedColId) {
      // Found a gridcell with col-id - remember it
      capturedColId = colId

      // If we already have a row-id (from a parent row), create cell selector now
      if (capturedRowId && !cellSelectorCreated) {
        selectors.unshift(['cell', capturedColId, capturedRowId])
        cellSelectorCreated = true
      }
    } else if (colId && role === 'columnheader') {
      // AG Grid column header
      selectors.unshift(['header', colId])
    } else if (rowId && role === 'row' && !capturedRowId) {
      // Found a row with row-id - remember it
      capturedRowId = rowId

      // If we already have a col-id (from a gridcell child), create cell selector now
      if (capturedColId && !cellSelectorCreated) {
        selectors.unshift(['cell', capturedColId, capturedRowId])
        cellSelectorCreated = true
      } else if (!capturedColId) {
        // No col-id captured, so this is a row-level selector
        selectors.unshift(['row', rowId])
      }
    }

    // Standard data-testid attributes
    const testId = element.getAttribute('data-testid')
    if (testId) {
      const testIdKey = element.getAttribute('data-testid-key')
      if (testIdKey) {
        selectors.unshift([testId, testIdKey])
      } else {
        selectors.unshift(testId)
      }
    }

    element = element.parentElement
  }

  return selectors
}

/**
 * Build Selector instances from TestIdSelectors.
 * If optimize option is provided, reduces the selector list for maintainability.
 * - 'short': Keep only first and last selectors
 * - 'medium': Keep first, last, and apply ignore patterns for in-between selectors
 * - true (deprecated): Same as 'medium'
 */
export function buildSelectorsFromTestIdSelectors(
  testIdSelectors: TestIdSelector[],
  options: {
    optimize?: boolean | 'short' | 'medium'
  } = {
    optimize: false
  }
): Array<Selector | AgGridSelector> {
  const selectors = testIdSelectors.map(testIdSelector => {
    if (Array.isArray(testIdSelector)) {
      // Check if it's an AG Grid selector
      const [first, second, third] = testIdSelector

      if (
        first === 'cell' &&
        typeof second === 'string' &&
        typeof third === 'string'
      ) {
        const agGridSelector = new AgGridSelector('cell', second, third)
        const tsSelectorName = _findTypeScriptSelectorForColId(second)
        if (tsSelectorName) {
          agGridSelector.setTypescriptSelectorName(tsSelectorName)
        }
        return agGridSelector
      }
      if (first === 'header' && typeof second === 'string') {
        const agGridSelector = new AgGridSelector('header', second)
        const tsSelectorName = _findTypeScriptSelectorForColId(second)
        if (tsSelectorName) {
          agGridSelector.setTypescriptSelectorName(tsSelectorName)
        }
        return agGridSelector
      }
      if (first === 'row' && typeof second === 'string') {
        return new AgGridSelector('row', second)
      }

      // Standard [testId, testIdKey] tuple
      const testId = first as string
      const testIdKey = second as string
      const tsSelectorName = _searchTypescriptSelectorFromTestId(testId)
      return new Selector(testId, testIdKey, tsSelectorName)
    }

    const testId = testIdSelector
    const tsSelectorName = _searchTypescriptSelectorFromTestId(testId)
    return new Selector(testId, null, tsSelectorName)
  })

  if (options.optimize) {
    const mode = options.optimize === true ? 'medium' : options.optimize
    return optimizeSelectors(selectors, mode)
  }

  return selectors
}

/**
 * Build a DOM path from Selectors (including AG Grid selectors).
 */
export function buildDomPath(selectors: Array<Selector | AgGridSelector>) {
  const testIds = selectors.map(selector => {
    return selector.buildTestIdString()
  })

  return testIds.join(' ')
}

/**
 * Build a TypeScript path from Selectors (including AG Grid selectors).
 */
export function buildTsPath(
  selectors: Array<Selector | AgGridSelector>
): string {
  const tsSelector = selectors
    .map(selector => selector.buildTSString())
    .filter(isDefined)
    .join(', ')

  return `[${tsSelector}]`
}

/**
 * Build a Cypress selector from Selectors (including AG Grid selectors).
 */
export function buildCypressSelector(
  selectors: Array<Selector | AgGridSelector>
): string {
  const tsPath = buildTsPath(selectors)
  return `cy.getFromSelectors(${tsPath})`
}

/**
 * Build a DOM path from a TypeScript selector path.
 * Handles both standard data-testid selectors and AG Grid selectors.
 */
export function buildDomPathFromTSPath(typescriptPath: TsPath): string {
  return typescriptPath
    .map(part => {
      if (Array.isArray(part)) {
        const [first, second, third] = part

        // AG Grid cell selector: ['agGridCell', colId, rowId]
        if (first === 'agGridCell' && second && third) {
          return `[row-id="${third}"][role="row"] [col-id="${second}"][role="gridcell"]`
        }

        // AG Grid header selector: ['agGridHeader', colId]
        if (first === 'agGridHeader' && second) {
          return `[col-id="${second}"][role="columnheader"]`
        }

        // AG Grid row selector: ['agGridRow', rowId]
        if (first === 'agGridRow' && second) {
          return `[row-id="${second}"][role="row"]`
        }

        // Standard [testId, key] tuple
        const [tsSelector, key] = part
        return `[data-testid="${tsSelector}"][data-testid-key="${key}"]`
      }

      return `[data-testid="${part}"]`
    })
    .join(' ')
}

/**
 * Optimize a list of Selectors by removing redundant entries.
 * - 'short': Keep first, last, and apply short ignore patterns for in-between selectors
 * - 'medium': Keep first, last, apply medium ignore patterns, and component-based filtering
 * Note: AG Grid selectors are always preserved as they provide unique identification
 */
export function optimizeSelectors(
  selectors: Array<Selector | AgGridSelector>,
  mode: 'short' | 'medium' = 'medium'
): Array<Selector | AgGridSelector> {
  if (selectors.length <= 3) {
    return selectors
  }

  // Patterns for selectors to ignore when in-between first and last
  const shortIgnorePatterns = [/^dialog--/]
  const mediumIgnorePatterns = [/^dialog--content$/]

  const keySelectors: Array<Selector | AgGridSelector> = []
  let lastComponentSelector: string | null = null

  selectors.forEach((selector, index) => {
    // Always keep AG Grid selectors as they provide unique identification
    if (selector instanceof AgGridSelector) {
      keySelectors.push(selector)
      return
    }

    if (!selector.typescriptSelectorName) {
      return
    }

    // keep the first and last
    if (index === 0 || index === selectors.length - 1) {
      keySelectors.push(selector)
      return
    }

    // Check if this is an in-between selector that should be ignored based on mode
    const ignorePatterns =
      mode === 'short' ? shortIgnorePatterns : mediumIgnorePatterns
    if (ignorePatterns.some(pattern => pattern.test(selector.testId))) {
      return
    }

    if (selector.testIdKey) {
      keySelectors.push(selector)
      return
    }

    const [, , componentName] = selector.typescriptSelectorName.split('.')

    if (
      lastComponentSelector === null ||
      componentName !== lastComponentSelector
    ) {
      lastComponentSelector = componentName
      keySelectors.push(selector)
    }
  })

  return keySelectors
}

/**
 * PRIVATE
 */

/**
 * Find TypeScript path for a data-testid value.
 */
function _findTypeScriptSelectorForDataTestId(
  dataTestId: DataTestIdValue
): string | null {
  if (!Object.keys(reversedSelectors).length) {
    function traverse(selectors: [string, unknown][], prefix: string) {
      selectors.forEach(([ns, value]) => {
        if (value && typeof value === 'object') {
          traverse(Object.entries(value), `${prefix}.${ns}`)
        }

        if (typeof value === 'string') {
          reversedSelectors[value] = `${prefix}.${ns}`
        }
      })
    }

    traverse(Object.entries(TestSelectors), 'TestSelectors')
  }

  return reversedSelectors[dataTestId] ?? null
}

/**
 * Search for the TypeScript selector path for a given TestIdSelector.
 */
function _searchTypescriptSelectorFromTestId(
  testIdSelector: TestIdSelector
): string | null {
  return Array.isArray(testIdSelector)
    ? _findTypeScriptSelectorForDataTestId(testIdSelector[0])
    : _findTypeScriptSelectorForDataTestId(testIdSelector)
}

/**
 * Find TypeScript selector path for an AG Grid col-id value.
 * Searches through TestSelectors for column definitions that match the col-id.
 */
function _findTypeScriptSelectorForColId(colId: string): string | null {
  if (!Object.keys(reversedSelectors).length) {
    // Ensure reversedSelectors is populated
    _findTypeScriptSelectorForDataTestId('')
  }

  // Search for the col-id in the reversed selectors
  // Column IDs are typically stored in a 'columns' object within page selectors
  return reversedSelectors[colId] ?? null
}
