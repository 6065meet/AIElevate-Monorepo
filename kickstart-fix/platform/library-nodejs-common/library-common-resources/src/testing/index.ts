import * as ComponentSelectors from './selectors/components'
import {
  buildCypressSelector,
  buildDomPath,
  buildDomPathFromTSPath,
  buildSelectorsFromTestIdSelectors,
  extractTestIdSelectorsFromDomElement
} from './utils/buildSelectors'

/**
 * Test Selectors Namespace.
 */
export namespace TestSelectors {
  /**
   * Page selectors.
   * Not yet implemented.
   */
  export const pages = {}

  /**
   * Area selectors.
   * Not yet implemented.
   */
  export const areas = {}

  /**
   * Component selectors (Design System).
   */
  export const components = ComponentSelectors

  /**
   * Helpers.
   */
  export const helpers = {
    buildCypressSelector,
    buildDomPath,
    buildDomPathFromTSPath,
    buildSelectorsFromTestIdSelectors,
    extractTestIdSelectorsFromDomElement
  }
}
