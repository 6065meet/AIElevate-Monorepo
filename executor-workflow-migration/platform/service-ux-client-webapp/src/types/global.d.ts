import type { RootStore } from './stores/RootStore'

declare global {
  interface Window {
    ROOT_STORE: RootStore
    // Expose infos for QA and debugging purposes
    __ailevate_create_qa_report: () => void
  }
}
