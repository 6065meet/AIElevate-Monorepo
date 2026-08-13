import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import type { ReactNode } from 'react'
import ContextStores from '@/src/contexts/ContextStores'
import { createTestEnvironment } from '@/src/environment/createTestEnvironment'
import { RootStore } from '@/src/stores/RootStore'

/**
 * Creates a test wrapper that provides both QueryClient and Stores context
 * for testing components and hooks that need access to the application state
 */
export function createTestWrapper() {
  const queryClient = new QueryClient({
    defaultOptions: {
      queries: {
        retry: false
      },
      mutations: {
        retry: false
      }
    }
  })

  const TestWrapper = ({ children }: { children: ReactNode }) => {
    const environment = createTestEnvironment()
    const rootStore = new RootStore(environment)
    return (
      <ContextStores.Provider value={rootStore}>
        <QueryClientProvider client={queryClient}>
          {children}
        </QueryClientProvider>
      </ContextStores.Provider>
    )
  }

  return { TestWrapper, queryClient }
}
