import type { RootStore } from './stores/RootStore'

declare global {
  interface Window {
    ROOT_STORE: RootStore
  }
}
