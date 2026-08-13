// Global UserStore instance access for use in non-React contexts
// This is specifically needed for RestService error handling

import type { UserStore } from './UserStore'

let globalUserStore: UserStore | null = null

export function setGlobalUserStore(userStore: UserStore): void {
  globalUserStore = userStore
}

export function getGlobalUserStore(): UserStore | null {
  return globalUserStore
}
