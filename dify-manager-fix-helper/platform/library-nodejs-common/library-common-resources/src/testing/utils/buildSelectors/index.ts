import { isDefined } from '../../../utils/predicates'
import { TestSelectors } from '../..'
import { Selector } from './Selector'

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
 * A data-testid value optionally paired with a data-testid-key.
 * Either a simple testId or a [testId, key] tuple.
 */
export type TestIdSelector =
  | DataTestIdValue
  | [testId: DataTestIdValue, key: DataTestIdKeyValue]

/**
 * TestIdSelector with TypeScript path parts.
 */
export type TsPath = Array<string | [string, string]>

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
 */
export function extractTestIdSelectorsFromDomElement(
  domElement: HTMLElement
): TestIdSelector[] {
  const selectors: TestIdSelector[] = []
  let element: HTMLElement | null = domElement

  while (element) {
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
 * If optimize option is true, reduces the selector list for maintainability.
 */
export function buildSelectorsFromTestIdSelectors(
  testIdSelectors: TestIdSelector[],
  options = {
    optimize: false
  }
): Selector[] {
  const selectors = testIdSelectors.map(testIdSelector => {
    if (Array.isArray(testIdSelector)) {
      const [testId, testIdKey] = testIdSelector
      const tsSelectorName = _searchTypescriptSelectorFromTestId(testId)
      return new Selector(testId, testIdKey, tsSelectorName)
    }

    const testId = testIdSelector
    const tsSelectorName = _searchTypescriptSelectorFromTestId(testId)
    return new Selector(testId, null, tsSelectorName)
  })

  if (options.optimize) {
    return optimizeSelectors(selectors)
  }

  return selectors
}

/**
 * Build a DOM path from Selectors.
 */
export function buildDomPath(selectors: Selector[]) {
  const testIds = selectors.map(selector => {
    return selector.buildTestIdString()
  })

  return testIds.join(' ')
}

/**
 * Build a TypeScript path from Selectors.
 */
export function buildTsPath(selectors: Selector[]): string {
  const tsSelector = selectors
    .map(selector => selector.buildTSString())
    .filter(isDefined)
    .join(', ')

  return `[${tsSelector}]`
}

/**
 * Build a Cypress selector from Selectors.
 */
export function buildCypressSelector(selectors: Selector[]): string {
  const tsPath = buildTsPath(selectors)
  return `cy.getFromSelectors(${tsPath})`
}

/**
 * Build a DOM path from a TypeScript selector path.
 */
export function buildDomPathFromTSPath(typescriptPath: TsPath): string {
  return typescriptPath
    .map(part => {
      if (Array.isArray(part)) {
        const [tsSelector, key] = part
        return `[data-testid="${tsSelector}"][data-testid-key="${key}"]`
      }

      return `[data-testid="${part}"]`
    })
    .join(' ')
}

/**
 * Optimize a list of Selectors by removing redundant entries.
 */
export function optimizeSelectors(selectors: Selector[]): Selector[] {
  if (selectors.length <= 3) {
    return selectors
  }

  const keySelectors: Selector[] = []
  let lastComponentSelector: string | null = null

  selectors.forEach((selector, index) => {
    if (!selector.typescriptSelectorName) {
      return
    }

    if (selector.testIdKey) {
      keySelectors.push(selector)
      return
    }

    // keep the latest
    if (index === selectors.length - 1) {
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
