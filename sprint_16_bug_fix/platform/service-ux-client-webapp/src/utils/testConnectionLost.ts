import { getGlobalUserStore } from '@/src/stores/getUserStore'

/**
 * Development utility to test connection lost functionality
 * This should only be used during development and testing
 */
export const testConnectionLost = {
  isTestingMode: false,

  /**
   * Simulate connection lost state
   */
  triggerConnectionLost: () => {
    if (process.env.NODE_ENV !== 'production') {
      const userStore = getGlobalUserStore()
      if (userStore) {
        console.log('🔴 Triggering connection lost state for testing')
        testConnectionLost.isTestingMode = true
        userStore.setIsConnectionLost(true)
        console.log(
          '🔴 Connection lost state set to:',
          userStore.isConnectionLost
        )
        console.log('🔴 Testing mode enabled - auto-clear disabled')
      }
    }
  },

  /**
   * Clear connection lost state
   */
  clearConnectionLost: () => {
    if (process.env.NODE_ENV !== 'production') {
      const userStore = getGlobalUserStore()
      if (userStore) {
        testConnectionLost.isTestingMode = false
        userStore.setIsConnectionLost(false)
        console.log('🟢 Connection lost state cleared')
        console.log('🟢 Testing mode disabled')
      }
    }
  },

  /**
   * Get current connection lost state
   */
  getConnectionLostState: () => {
    if (process.env.NODE_ENV !== 'production') {
      const userStore = getGlobalUserStore()
      if (userStore) {
        console.log(
          '📊 Current connection lost state:',
          userStore.isConnectionLost
        )
        return userStore.isConnectionLost
      }
    }
    return false
  }
}

// Make it available globally for testing in development
if (process.env.NODE_ENV !== 'production') {
  ;(window as any).testConnectionLost = testConnectionLost
}
