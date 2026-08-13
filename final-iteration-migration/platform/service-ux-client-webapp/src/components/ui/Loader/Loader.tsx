import { observer } from 'mobx-react-lite'
import type { ReactNode } from 'react'
import { useEffect, useState } from 'react'
import {
  DefaultError,
  DefaultLoading
} from '@/src/components/ui/LoaderDefaults'
import type { LoaderStore } from '@/src/stores/LoaderStore'

/**
 * Props for the Loader component
 */
export interface LoaderProps {
  /**
   * One or more LoaderStore instances to monitor
   * The component will show loading state if ANY store is loading
   * The component will show error state if ANY store has an error
   */
  stores: LoaderStore | LoaderStore[]

  /**
   * Content to render when loading is complete and no errors occurred
   */
  children: ReactNode

  /**
   * Optional custom loading component to display while loading
   * If not provided, a default skeleton will be used
   */
  loadingComponent?: ReactNode

  /**
   * Optional custom error component to display when an error occurs
   * If not provided, a default error message will be shown
   * The error component can be a function that receives the error object
   */
  errorComponent?: ReactNode | ((error: Error) => ReactNode)

  /**
   * Optional handler function for loading/error states
   * This allows complete custom control over rendering based on the loader states
   * If provided, this takes precedence over loadingComponent and errorComponent
   */
  handler?: (params: {
    isLoading: boolean
    isError: boolean
    error: Error | null
    children: ReactNode
  }) => ReactNode

  /**
   * Minimum time in milliseconds to show the loading state
   * This helps prevent flicker when loading completes very quickly
   * @default 300
   */
  minLoadTime?: number

  /**
   * When true, renders children immediately but hidden (opacity: 0) while loading
   * This allows children to mount and perform initialization (e.g., AG Grid triggering data fetch)
   * The loading overlay covers the hidden content until loading completes
   * @default false
   */
  renderChildrenWhileLoading?: boolean

  /**
   * When true, forces the loader to show loading state regardless of store state
   * Useful for component-level loading states that need to override store state
   * @default false
   */
  forceLoading?: boolean

  /**
   * When true, throws errors instead of displaying them inline
   * This allows errors to bubble up to the nearest error boundary
   * @default false
   */
  throwOnError?: boolean
}

/**
 * Loader component - A reusable component for handling loading and error states
 *
 * This component abstracts away the common pattern of checking loading/error states
 * and conditionally rendering skeletons, errors, or content. It works with one or
 * multiple LoaderStore instances to provide a unified loading experience.
 *
 * @example Basic usage with a single store
 * ```tsx
 * <Loader stores={myStore.loader}>
 *   <MyContent />
 * </Loader>
 * ```
 *
 * @example With multiple stores
 * ```tsx
 * <Loader stores={[store1.loader, store2.loader]}>
 *   <MyContent />
 * </Loader>
 * ```
 *
 * @example With custom loading component
 * ```tsx
 * <Loader stores={myStore.loader} loadingComponent={<CustomSkeleton />}>
 *   <MyContent />
 * </Loader>
 * ```
 *
 * @example With custom error component
 * ```tsx
 * <Loader
 *   stores={myStore.loader}
 *   errorComponent={(error) => <CustomError error={error} />}
 * >
 *   <MyContent />
 * </Loader>
 * ```
 *
 * @example With custom handler
 * ```tsx
 * <Loader
 *   stores={myStore.loader}
 *   handler={({ isLoading, isError, error, children }) => {
 *     if (isLoading) return <Spinner />
 *     if (isError) return <ErrorPage error={error} />
 *     return children
 *   }}
 * >
 *   <MyContent />
 * </Loader>
 * ```
 *
 * @example With custom minimum load time
 * ```tsx
 * <Loader stores={myStore.loader} minLoadTime={500}>
 *   <MyContent />
 * </Loader>
 * ```
 */
export const Loader = observer(
  ({
    stores,
    children,
    loadingComponent,
    errorComponent,
    handler,
    minLoadTime = 300,
    renderChildrenWhileLoading = false,
    forceLoading = false,
    throwOnError = false
  }: LoaderProps) => {
    // Normalize stores to an array
    const storeArray = Array.isArray(stores) ? stores : [stores]

    // Aggregate loading and error states from all stores
    const isLoading = forceLoading || storeArray.some(store => store.isLoading)
    const isError = storeArray.some(store => store.isError)
    const error = storeArray.find(store => store.error)?.error ?? null

    // If throwOnError is enabled and there's an error, throw it to the error boundary
    if (throwOnError && isError && error) {
      throw error
    }

    // Track when loading started and enforce minimum load time
    const [loadStartTime, setLoadStartTime] = useState<number | null>(null)
    const [shouldShowLoading, setShouldShowLoading] = useState(isLoading)

    useEffect(() => {
      if (isLoading && loadStartTime === null) {
        // Loading just started
        setLoadStartTime(Date.now())
        setShouldShowLoading(true)
      } else if (!isLoading && loadStartTime !== null) {
        // Loading finished, check if minimum time has elapsed
        const elapsed = Date.now() - loadStartTime
        const remaining = minLoadTime - elapsed

        if (remaining > 0) {
          // Wait for the remaining time before hiding loading state
          const timer = setTimeout(() => {
            setShouldShowLoading(false)
            setLoadStartTime(null)
          }, remaining)
          return () => clearTimeout(timer)
        } else {
          // Minimum time already elapsed
          setShouldShowLoading(false)
          setLoadStartTime(null)
        }
      }
    }, [isLoading, loadStartTime, minLoadTime])

    // If a custom handler is provided, use it
    if (handler) {
      return (
        <>
          {handler({ isLoading: shouldShowLoading, isError, error, children })}
        </>
      )
    }

    // Show loading state
    if (shouldShowLoading) {
      if (renderChildrenWhileLoading) {
        // Render children hidden with loading overlay on top
        return (
          <div className="relative">
            {/* Render children immediately (hidden) to allow initialization while preventing visual/interaction interference */}
            <div className="opacity-0 pointer-events-none absolute inset-0">
              {children}
            </div>
            {loadingComponent ?? <DefaultLoading />}
          </div>
        )
      }
      return <>{loadingComponent ?? <DefaultLoading />}</>
    }

    // Show error state
    if (isError && error) {
      if (typeof errorComponent === 'function') {
        return <>{errorComponent(error)}</>
      }
      return <>{errorComponent ?? <DefaultError error={error} />}</>
    }

    // Show content when loading is complete and no errors
    return <>{children}</>
  }
)
