import { QueryClientProvider } from '@tanstack/react-query'
import { RouterContextProvider } from '@tanstack/react-router'
import type React from 'react'
import { type ReactNode, useMemo } from 'react'
import ContextStores from '@/src/contexts/ContextStores'
import {
  type CreateTestEnvironmentParams,
  createTestEnvironment
} from '@/src/environment/createTestEnvironment'
import { RootStore } from '@/src/stores/RootStore'

interface TestWrapperProps extends React.PropsWithChildren {
  params?: CreateTestEnvironmentParams
}

/**
 * Test wrapper component that provides all the necessary context providers.
 * Use this wrapper with React Testing Library's render function.
 *
 * Provides:
 * - Store context (ContextStores / RootStore)
 * - React Query context (QueryClientProvider)
 * - Router context backed by the TestEnvironment's spied router
 */
export function TestWrapper(props: TestWrapperProps) {
  // Memoize the root store to avoid recreating it on every render and lose state
  const rootStore = useMemo(() => {
    const environment = createTestEnvironment(props.params)
    return new RootStore(environment)
  }, [])

  return (
    <ContextStores.Provider value={rootStore}>
      <QueryClientProvider client={rootStore.environment.queryClient}>
        <RouterContextProvider router={rootStore.environment.router}>
          {props.children}
        </RouterContextProvider>
      </QueryClientProvider>
    </ContextStores.Provider>
  )
}

/**
 * Wrapper function for renderHook in React Testing Library.
 *
 * @example
 * ```tsx
 * const { result } = renderHook(() => useMyHook(), { wrapper })
 * ```
 */
export const wrapper = ({ children }: { children: ReactNode }) => (
  <TestWrapper>{children}</TestWrapper>
)
