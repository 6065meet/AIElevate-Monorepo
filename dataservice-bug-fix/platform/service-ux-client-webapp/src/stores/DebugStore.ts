import { makeObservable, toJS } from 'mobx'
import { TestSelectors } from '@/library-common-resources/testing'
import { BaseStore } from '@/src/stores/BaseStore'
import type { RootStore } from '@/src/stores/RootStore'

/**
 * Store to expose various debug tools.
 */
export class DebugStore extends BaseStore {
  constructor(rootStore: RootStore) {
    super(rootStore, null)

    makeObservable(this)
  }

  /**
   * Public Methods
   */

  /**
   * Expose QA debug tools on the window object.
   */
  exposeQaDebugTools() {
    window.TestSelectors = TestSelectors
    window.__ailevate_create_qa_report = this.createQaReport.bind(this)
    window.__ailevate_get_qa_selector = this.getQaSelector.bind(this)
    window.__ailevate_highlight_elements_with_selectors =
      this.highlightElementsWithSelectors.bind(this)
  }

  /**
   * Return Ailevate debug info for debugging purposes and QA reports.
   */
  createQaReport() {
    const { userStore } = this.stores

    return {
      browser: {
        userAgent: navigator.userAgent,
        platform: navigator.platform,
        language: navigator.language,
        viewport: {
          width: window.innerWidth,
          height: window.innerHeight
        },
        fullUrl: document.URL
      },
      config: {
        AILEVATE_CUSTOMER_NAME: this.environment.config.AILEVATE_CUSTOMER_NAME,
        AILEVATE_CUSTOMER_ENVIRONMENT:
          this.environment.config.AILEVATE_CUSTOMER_ENVIRONMENT,
        AILEVATE_CUSTOMER_BUILD_ID:
          this.environment.config.AILEVATE_CUSTOMER_BUILD_ID,
        AILEVATE_GIT_COMMIT_SHA: this.environment.config.AILEVATE_GIT_COMMIT_SHA
      },
      featureFlags: Object.assign({}, this.stores.userStore.getFeatureFlags()),
      user: {
        email: userStore.userEmail,
        roles: toJS(userStore.user?.roles ?? [])
      },
      timestamp: new Date().toISOString()
    }
  }

  /**
   * Return a QA selector path for a given DOM element.
   */
  getQaSelector(domElement: HTMLElement) {
    const testIds =
      TestSelectors.helpers.extractTestIdSelectorsFromDomElement(domElement)

    // Check if any test selectors were found
    if (testIds.length === 0) {
      this.logger.error(
        'No test selectors found for this element. Make sure the element or one of its parents has a data-testid or data-testid-key attribute.'
      )
      return {
        error: 'No test selectors found',
        message:
          'This element and its parents do not have any data-testid or data-testid-key attributes. Please add test selectors to this component.',
        element: domElement
      }
    }

    // full path
    const fullSelectors =
      TestSelectors.helpers.buildSelectorsFromTestIdSelectors(testIds)
    const fullDomPath = TestSelectors.helpers.buildDomPath(fullSelectors)
    const fullCySelect =
      TestSelectors.helpers.buildCypressSelector(fullSelectors)
    const fullDomPathTarget = fullDomPath
      ? document.querySelector(fullDomPath)
      : null

    // short path (first and last only)
    const shortSelectors =
      TestSelectors.helpers.buildSelectorsFromTestIdSelectors(testIds, {
        optimize: 'short'
      })
    const shortDomPath = TestSelectors.helpers.buildDomPath(shortSelectors)
    const shortCySelect =
      TestSelectors.helpers.buildCypressSelector(shortSelectors)
    const shortDomPathTarget = shortDomPath
      ? document.querySelector(shortDomPath)
      : null

    // medium path (with ignore patterns)
    const mediumSelectors =
      TestSelectors.helpers.buildSelectorsFromTestIdSelectors(testIds, {
        optimize: 'medium'
      })
    const mediumDomPath = TestSelectors.helpers.buildDomPath(mediumSelectors)
    const mediumCySelect =
      TestSelectors.helpers.buildCypressSelector(mediumSelectors)
    const mediumDomPathTarget = mediumDomPath
      ? document.querySelector(mediumDomPath)
      : null

    return {
      full: {
        cySelect: fullCySelect,
        domPath: fullDomPath,
        targetEl: fullDomPathTarget
      },
      short: {
        cySelect: shortCySelect,
        domPath: shortDomPath,
        targetEl: shortDomPathTarget
      },
      medium: {
        cySelect: mediumCySelect,
        domPath: mediumDomPath,
        targetEl: mediumDomPathTarget
      }
    }
  }

  /**
   * Highlight all elements having selectors (data-testid-* attributes or AG Grid attributes).
   */
  highlightElementsWithSelectors() {
    const allElements = document.querySelectorAll<HTMLElement>('*')

    allElements.forEach(el => {
      const testIds =
        TestSelectors.helpers.extractTestIdSelectorsFromDomElement(el)
      const selectors =
        TestSelectors.helpers.buildSelectorsFromTestIdSelectors(testIds)
      const domPath = TestSelectors.helpers.buildDomPath(selectors)

      // AG Grid elements - use distinct colors for different element types
      const colId = el.getAttribute('col-id')
      const role = el.getAttribute('role')

      // AG Grid gridcell - check if we can build a cell selector by looking for parent row
      if (colId && role === 'gridcell') {
        // This is a gridcell - check if it's inside a row (which it should be)
        const parentRow = el.closest('[role="row"][row-id]')
        if (parentRow) {
          // Can uniquely identify this cell - cyan outline (most specific)
          el.style.boxShadow = 'inset 0 0 0 2px cyan'
          return
        }
      }

      // AG Grid column header
      if (colId && role === 'columnheader') {
        // AG Grid column header - blue outline
        el.style.boxShadow = 'inset 0 0 0 2px blue'
        return
      }

      // AG Grid row - don't highlight rows, only cells should be highlighted
      if (role === 'row' && el.hasAttribute('row-id')) {
        // Skip highlighting rows - cells are the primary selection target
        return
      }

      // If multiple elements match the selector, there is no way to select one specific element => highlight to red
      if (domPath && document.querySelectorAll(domPath).length > 1) {
        el.style.boxShadow = 'inset 0 0 0 1px red'
        return
      }

      // Standard data-testid elements
      // if data-testid-key found, it can be targeted specifically
      if (el.hasAttribute('data-testid-key')) {
        el.style.boxShadow = 'inset 0 0 0 2px lime'
        return
      }
      // if data-testid found, should be ok
      if (el.hasAttribute('data-testid')) {
        el.style.boxShadow = 'inset 0 0 0 1px yellow'
      }
    })
  }
}
