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
    // full path
    const testIds =
      TestSelectors.helpers.extractTestIdSelectorsFromDomElement(domElement)
    const fullSelectors =
      TestSelectors.helpers.buildSelectorsFromTestIdSelectors(testIds)
    const fullDomPath = TestSelectors.helpers.buildDomPath(fullSelectors)
    const fullCySelect =
      TestSelectors.helpers.buildCypressSelector(fullSelectors)
    const fullDomPathTarget = document.querySelector(fullDomPath)

    // full path
    const shorterSelectors =
      TestSelectors.helpers.buildSelectorsFromTestIdSelectors(testIds, {
        optimize: true
      })
    const shorterDomPath = TestSelectors.helpers.buildDomPath(shorterSelectors)
    const shorterCySelect =
      TestSelectors.helpers.buildCypressSelector(shorterSelectors)
    const shorterDomPathTarget = document.querySelector(shorterDomPath)

    return {
      short: {
        cySelect: shorterCySelect,
        domPath: shorterDomPath,
        targetEl: shorterDomPathTarget
      },
      full: {
        cySelect: fullCySelect,
        domPath: fullDomPath,
        targetEl: fullDomPathTarget
      }
    }
  }

  /**
   * Highlight all elements having selectors (data-testid-* attributes).
   */
  highlightElementsWithSelectors() {
    const allElements = document.querySelectorAll<HTMLElement>('*')

    allElements.forEach(el => {
      const testIds =
        TestSelectors.helpers.extractTestIdSelectorsFromDomElement(el)
      const selectors =
        TestSelectors.helpers.buildSelectorsFromTestIdSelectors(testIds)
      const domPath = TestSelectors.helpers.buildDomPath(selectors)

      // If multiple elements match the selector, there is no way to select one specific element => highlight to red
      if (domPath && document.querySelectorAll(domPath).length > 1) {
        el.style.outline = '1px solid red'
        return
      }
      // if data-testid found, should be ok
      if (el.hasAttribute('data-testid')) {
        el.style.outline = '1px solid yellow'
      }
      // if data-testid-key found, it can be target specifically
      if (el.hasAttribute('data-testid-key')) {
        el.style.outline = '2px solid lime'
      }
    })
  }
}
