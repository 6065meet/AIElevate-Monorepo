import type { RootStore } from '@/src-onboarding/stores/RootStore'

declare global {
  interface Window {
    __ROOT_STORE?: RootStore
  }
}
