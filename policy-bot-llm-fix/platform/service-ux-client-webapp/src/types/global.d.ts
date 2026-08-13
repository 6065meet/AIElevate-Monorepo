import type { RootStore } from './stores/RootStore'

declare global {
  interface Window {
    __ROOT_STORE: RootStore

    // QA debug functions
    TestSelectors: unknown
    __ailevate_create_qa_report: () => void
    __ailevate_get_qa_selector: (domElement: HTMLElement) => unknown
    __ailevate_highlight_elements_with_selectors: () => void
  }
}
