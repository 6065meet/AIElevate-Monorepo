import type { UseQueryResult } from '@tanstack/react-query'
import type { ReactNode } from 'react'
import { useEffect, useState } from 'react'
import { DefaultError, DefaultLoading } from '@/service-design-system'
import { useIsAdmin } from '@/src/hooks/useIsAdmin'

/**
 * Props for the QueryLoader component
 */
export interface QueryLoaderProps<TData = unknown, TError = Error> {
  /**
   * One or more React Query result objects to monitor
   * The component will show loading state if ANY query is loading/pending
   * The component will show error state if ANY query has an error
   */
  queries: UseQueryResult<TData, TError> | UseQueryResult<TData, TError>[]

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
  errorComponent?: ReactNode | ((error: TError) => ReactNode)

  /**
   * Optional handler function for loading/error states
   * This allows complete custom control over rendering based on the query states
   * If provided, this takes precedence over loadingComponent and errorComponent
   */
  handler?: (params: {
    isLoading: boolean
    isError: boolean
    error: TError | null
    children: ReactNode
  }) => ReactNode

  /**
   * Minimum time in milliseconds to show the loading state
   * This helps prevent flicker when loading completes very quickly
   * @default 300
   */
  minLoadTime?: number

  /**
   * Whether to throw errors instead of displaying them
   * Useful when you want errors to be caught by error boundaries
   * @default false
   */
  throwErrors?: boolean
}

/**
 * QueryLoader component - A reusable component for handling React Query loading and error states
 *
 * This component abstracts away the common pattern of checking loading/error states
 * and conditionally rendering skeletons, errors, or content. It works with one or
 * multiple React Query result objects to provide a unified loading experience.
 *
 * @example Basic usage with a single query
 * ```tsx
 * const query = useGetUserQuery()
 *
 * <QueryLoader queries={query}>
 *   <UserProfile user={query.data} />
 * </QueryLoader>
 * ```
 *
 * @example With multiple queries
 * ```tsx
 * const userQuery = useGetUserQuery()
 * const settingsQuery = useGetSettingsQuery()
 *
 * <QueryLoader queries={[userQuery, settingsQuery]}>
 *   <UserProfile user={userQuery.data} settings={settingsQuery.data} />
 * </QueryLoader>
 * ```
 *
 * @example With custom loading component
 * ```tsx
 * <QueryLoader queries={query} loadingComponent={<CustomSkeleton />}>
 *   <MyContent />
 * </QueryLoader>
 * ```
 *
 * @example With custom error component
 * ```tsx
 * <QueryLoader
 *   queries={query}
 *   errorComponent={(error) => <CustomError error={error} />}
 * >
 *   <MyContent />
 * </QueryLoader>
 * ```
 *
 * @example With custom handler
 * ```tsx
 * <QueryLoader
 *   queries={query}
 *   handler={({ isLoading, isError, error, children }) => {
 *     if (isLoading) return <LoadingSpinner />
 *     if (isError) return <ErrorPage error={error} />
 *     return children
 *   }}
 * >
 *   <MyContent />
 * </QueryLoader>
 * ```
 *
 * @example With error boundary (throw errors)
 * ```tsx
 * <ErrorBoundary>
 *   <QueryLoader queries={query} throwErrors>
 *     <MyContent />
 *   </QueryLoader>
 * </ErrorBoundary>
 * ```
 *
 * @example With custom minimum load time
 * ```tsx
 * <QueryLoader queries={query} minLoadTime={500}>
 *   <MyContent />
 * </QueryLoader>
 * ```
 */
export function QueryLoader<TData = unknown, TError = Error>({
  queries,
  children,
  loadingComponent,
  errorComponent,
  handler,
  minLoadTime = 300,
  throwErrors = false
}: QueryLoaderProps<TData, TError>) {
  // Technical error details are only shown to admins
  const isAdmin = useIsAdmin()

  // Normalize queries to an array
  const queryArray = Array.isArray(queries) ? queries : [queries]

  // Aggregate loading and error states from all queries
  // React Query uses isPending for initial loading and isLoading for any loading state
  const isLoading = queryArray.some(query => query.isLoading || query.isPending)
  const isError = queryArray.some(query => query.isError)
  const error = queryArray.find(query => query.error)?.error ?? null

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

  // If throwErrors is enabled and there's an error, throw it to be caught by error boundary
  if (throwErrors && isError && error) {
    throw error
  }

  // If a custom handler is provided, use it
  if (handler) {
    return (
      <>{handler({ isLoading: shouldShowLoading, isError, error, children })}</>
    )
  }

  // Show loading state
  if (shouldShowLoading) {
    return <>{loadingComponent ?? <DefaultLoading />}</>
  }

  // Show error state
  if (isError && error) {
    if (typeof errorComponent === 'function') {
      return <>{errorComponent(error)}</>
    }
    // TError is generic, so narrow to the Error instance DefaultError expects
    const displayError =
      error instanceof Error ? error : new Error(String(error))

    return (
      <>
        {errorComponent ?? (
          <DefaultError error={displayError} showDetails={isAdmin} />
        )}
      </>
    )
  }

  // Show content when loading is complete and no errors
  return <>{children}</>
}
