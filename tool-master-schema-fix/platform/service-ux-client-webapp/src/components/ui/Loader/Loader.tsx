import { observer } from 'mobx-react-lite'
import type { ReactNode } from 'react'
import { useEffect, useState } from 'react'
import { DefaultError, DefaultLoading } from '@/service-design-system'
import PageNotFound from '@/src/components/ui/PageNotFound'
import {
  EmbeddedNotFoundError,
  type NotFoundPageOptions
} from '@/src/errors/EmbeddedNotFoundError'
import { useIsAdmin } from '@/src/hooks/useIsAdmin'
import { isNotFoundError } from '@/src/libs/helpers/isNotFoundError'
import type { LoaderStore } from '@/src/stores/LoaderStore'

/**
 * Parameters passed to a render-prop children function.
 */
export interface LoaderRenderProps {
  isLoading: boolean
  isError: boolean
  error: Error | null
}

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
   * Content to render. Accepts either:
   * - A `ReactNode` — rendered as-is once loading is complete and no errors occur.
   * - A render-prop function `(params: LoaderRenderProps) => ReactNode` — called on every
   *   render and given full control over what is displayed in all states.
   *
   * The render-prop form is the preferred approach when you need to react to `isLoading`,
   * `isError`, or `error` inline (e.g. swapping a button icon while loading).
   */
  children?: ReactNode | ((params: LoaderRenderProps) => ReactNode)

  /**
   * Optional custom loading component to display while loading
   * If not provided, a default skeleton will be used.
   * Ignored when `children` is a render-prop function.
   */
  loadingComponent?: ReactNode

  /**
   * Optional custom error component to display when an error occurs
   * If not provided, a default error message will be shown.
   * Can be a function that receives the error object.
   * Ignored when `children` is a render-prop function.
   */
  errorComponent?: ReactNode | ((error: Error) => ReactNode)

  /**
   * Minimum time in milliseconds to show the loading state
   * This helps prevent flicker when loading completes very quickly
   * @default 300
   */
  minLoadTime?: number

  /**
   * When true, renders children immediately but hidden (opacity: 0) while loading
   * This allows children to mount and perform initialization (e.g., AG Grid triggering data fetch)
   * The loading overlay covers the hidden content until loading completes.
   * Ignored when `children` is a render-prop function.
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

  /**
   * When true, handles not-found errors with the route-scoped missing-record UI
   * instead of showing the standard inline error alert.
   * @default false
   */
  ignore404?: boolean

  /**
   * When true, `ignore404` preserves the previous behavior and rethrows the
   * not-found error instead of rendering the embedded missing-record UI.
   * @default false
   */
  ignore404ShouldRethrowError?: boolean

  /**
   * Optional copy and button behavior for route-scoped not-found states.
   * Used when `ignore404` is enabled and the error represents a missing record.
   */
  notFoundPageOptions?: NotFoundPageOptions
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
 * @example With render-prop children (full control over all states)
 * ```tsx
 * <Loader stores={myStore.loader}>
 *   {({ isLoading, isError, error }) => {
 *     if (isLoading) return <LoadingSpinner />
 *     if (isError) return <ErrorPage error={error} />
 *     return <MyContent />
 *   }}
 * </Loader>
 * ```
 *
 * @example Swapping a button icon while loading
 * ```tsx
 * <Loader stores={myStore.saveLoader}>
 *   {({ isLoading }) => (
 *     <Button iconBefore={isLoading ? <LoadingSpinner /> : <SaveIcon />} onClick={onSave}>
 *       {isLoading ? 'Saving…' : 'Save'}
 *     </Button>
 *   )}
 * </Loader>
 * ```
 */
export const Loader = observer(
  ({
    stores,
    children,
    loadingComponent,
    errorComponent,
    minLoadTime = 300,
    renderChildrenWhileLoading = false,
    forceLoading = false,
    throwOnError = false,
    ignore404 = false,
    ignore404ShouldRethrowError = false,
    notFoundPageOptions
  }: LoaderProps) => {
    // Technical error details are only shown to admins
    const isAdmin = useIsAdmin()

    // Normalize stores to an array
    const storeArray = Array.isArray(stores) ? stores : [stores]

    // Aggregate loading and error states from all stores
    const isLoading = forceLoading || storeArray.some(store => store.isLoading)
    const isError = storeArray.some(store => store.isError)
    const error = storeArray.find(store => store.error)?.error ?? null
    const isNotFoundLoaderError =
      ignore404 && isError && !!error && isNotFoundError(error)
    const resolvedNotFoundPageOptions =
      error instanceof EmbeddedNotFoundError
        ? (error.pageOptions ?? notFoundPageOptions)
        : notFoundPageOptions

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

    if (isError && error) {
      // Always bubble errors when explicitly requested.
      if (throwOnError) {
        throw error
      }

      if (isNotFoundLoaderError) {
        if (ignore404ShouldRethrowError) {
          if (error instanceof EmbeddedNotFoundError) {
            throw error
          }

          throw new EmbeddedNotFoundError(error, notFoundPageOptions)
        }

        return (
          <PageNotFound
            embedded
            title={resolvedNotFoundPageOptions?.title}
            subtitle={resolvedNotFoundPageOptions?.description}
            buttonText={resolvedNotFoundPageOptions?.buttonText}
            buttonBehavior={resolvedNotFoundPageOptions?.buttonBehavior}
            documentTitle={resolvedNotFoundPageOptions?.documentTitle}
          />
        )
      }
    }

    // Render-prop children: full control, called on every render
    if (typeof children === 'function') {
      return <>{children({ isLoading: shouldShowLoading, isError, error })}</>
    }

    // Children that stay mounted across the loading -> loaded transition.
    // The wrapper structure must be IDENTICAL in both states: an earlier
    // version returned bare `{children}` once loading finished, which changed
    // the element tree shape and made React unmount and remount the whole
    // subtree at reveal — AG Grid re-initialized from scratch, repainting the
    // default column layout and then reflowing to the saved one (a visible
    // ~0.2 layout shift on grid routes, plus double grid-init work). Only the
    // classNames toggle: while loading the children sit invisible
    // (visibility: hidden, which layout-shift tracking ignores — opacity-0 is
    // still tracked) behind the loading component; once loaded the wrappers
    // become display:contents and vanish from layout.
    if (renderChildrenWhileLoading && !(isError && error)) {
      return (
        <div className={shouldShowLoading ? 'relative' : 'contents'}>
          <div
            className={
              shouldShowLoading
                ? 'invisible pointer-events-none absolute inset-0'
                : 'contents'
            }
          >
            {children}
          </div>
          {shouldShowLoading && (loadingComponent ?? <DefaultLoading />)}
        </div>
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
      return (
        <>
          {errorComponent ?? (
            <DefaultError error={error} showDetails={isAdmin} />
          )}
        </>
      )
    }

    // Show content when loading is complete and no errors
    return <>{children}</>
  }
)
