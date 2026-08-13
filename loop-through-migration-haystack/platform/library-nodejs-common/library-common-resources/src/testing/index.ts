import * as ComponentSelectors from './selectors/components'
import * as PageSelectors from './selectors/pages'
import * as WebappSelectors from './selectors/webapp'
import {
  buildCypressSelector,
  buildDomPath,
  buildDomPathFromTSPath,
  buildSelectorsFromTestIdSelectors,
  extractTestIdSelectorsFromDomElement
} from './utils/buildSelectors'
import { formatTestIdKey } from './utils/formatTestIdKey'

/**
 * Test Selectors Namespace.
 */
export namespace TestSelectors {
  /**
   * Webapp-specific selectors.
   * Selectors for components specific to service-ux-client-webapp (not in Design System).
   */
  export const webapp = WebappSelectors

  /**
   * Area selectors.
   * Not yet implemented.
   */
  export const areas = {}

  /**
   * Page selectors (Route components).
   * Selectors for *Route components in service-ux-client-webapp.
   */
  export const pages = PageSelectors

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
    extractTestIdSelectorsFromDomElement,
    formatTestIdKey: formatTestIdKey
  }
}
