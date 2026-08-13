import type { NavigateOptions } from '@tanstack/react-router'
import { useMatches, useRouter } from '@tanstack/react-router'
import { useEffect, useMemo, useRef } from 'react'
import type { DrawerStore } from '@/src/stores/DrawerStore'
import type { ValidRoutePath } from '@/src/types/router'
import { useToast } from './useToast'

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function getSearchParamsSnapshot(
  search: unknown
): Record<string, unknown> | null {
  if (!isRecord(search)) {
    return null
  }

  const searchParams = { ...search }
  delete searchParams.savedSearch

  return Object.keys(searchParams).length > 0 ? searchParams : null
}

function getSavedSearchValue(search: unknown): string | null {
  if (!isRecord(search)) {
    return null
  }

  return typeof search.savedSearch === 'string' ? search.savedSearch : null
}

/**
 * Hook to synchronize a drawer's open/closed state with the current route.
 * Uses TanStack Router's route matching to determine if we're on a child route.
 *
 * Opens the drawer when there are additional route matches beyond the base route,
 * indicating we're on a nested child route (like edit, new, summary, etc.).
 *
 * Automatically captures search parameters when navigating to drawer routes and
 * restores them when closing the drawer, ensuring filter/sort state persists
 * across browser reloads.
 *
 * By default, dismisses all toast notifications when the drawer opens to prevent
 * visual clutter and improve user focus.
 *
 * @param drawerStore - The drawer store to sync
 * @param to - The route path from TanStack Router's generated route tree
 * @param params - Object containing route parameters (type-safe based on the route)
 * @param options - Optional configuration
 * @param options.dismissToastsOnOpen - Whether to dismiss toasts when drawer opens (default: true)
 * @param options.includeRoutes - Array of route IDs that should open the drawer (whitelist for safety)
 * @param options.excludeRoutes - Array of route IDs that should NOT open the drawer even if they match; useful when a second drawer at the same base path handles those routes
 * @param options.getBaseSearchSnapshot - Optional callback consulted when the drawer first opens. Returning a snapshot uses that value for `savedSearch`; returning `null` falls back to the latest tracked base-route search params.
 * @param options.warnOnMissingCloseRoute - Whether to warn once when a drawer lacks a configured `closeRoute` and must fall back to the base route (default: true)
 *
 * @example
 * ```tsx
 * // Route structure:
 * // /true-pay/contract-details/$contractId/contract-provisions - base route (drawer closed)
 * // /true-pay/contract-details/$contractId/contract-provisions/$provisionId/edit - child route (drawer open)
 * // /true-pay/contract-details/$contractId/contract-provisions/new - child route (drawer open)
 *
 * useDrawerRouteSync(
 *   contractProvisionsStore.drawerStore,
 *   '/true-pay/contract-details/$contractId/contract-provisions',
 *   { contractId }
 * )
 *
 * // Suppress toast dismissal if needed:
 * useDrawerRouteSync(
 *   contractProvisionsStore.drawerStore,
 *   '/true-pay/contract-details/$contractId/contract-provisions',
 *   { contractId },
 *   { dismissToastsOnOpen: false }
 * )
 *
 * // Only allow edit routes to open the drawer (whitelist approach):
 * useDrawerRouteSync(
 *   ehrConnectionStore.drawerStore,
 *   '/ehr-connection',
 *   undefined,
 *   { includeRoutes: ['/ehr-connection/organization/$organizationId/edit', '/ehr-connection/organization/$organizationId/edit/details'] }
 * )
 *
 * // Then just navigate normally - search params are automatically preserved:
 * router.navigate({
 *   to: '/true-pay/contract-details/$contractId/contract-provisions/$provisionId/edit',
 *   params: { contractId, provisionId }
 * })
 * ```
 */
export function useDrawerRouteSync<TTo extends ValidRoutePath>(
  drawerStore: DrawerStore,
  to: TTo,
  // biome-ignore lint/suspicious/noExplicitAny: Generic type parameter for route params requires any for flexibility across all route types
  params?: NavigateOptions<any, '/', '/', TTo>['params'],
  options?: {
    dismissToastsOnOpen?: boolean
    includeRoutes?: string[]
    excludeRoutes?: string[]
    getBaseSearchSnapshot?: () => Record<string, unknown> | null
    warnOnMissingCloseRoute?: boolean
  }
): void {
  const router = useRouter()
  const matches = useMatches()
  const { dismiss } = useToast()

  const {
    dismissToastsOnOpen = true,
    includeRoutes,
    excludeRoutes,
    getBaseSearchSnapshot,
    warnOnMissingCloseRoute = true
  } = options || {}

  // Track previous hasChildRoutes state to detect transitions
  const previousHasChildRoutes = useRef<boolean>(false)
  // Store savedSearch params while drawer is open so we can restore them on close
  const savedSearchParams = useRef<Record<string, unknown> | null>(null)
  // Track the base route's search params continuously so we have them when drawer opens
  const baseRouteSearchParams = useRef<Record<string, unknown> | null>(null)
  // Keep the latest getter in a ref so inline callbacks do not retrigger the main sync effect.
  const getBaseSearchSnapshotRef = useRef(getBaseSearchSnapshot)
  // Track if we've already warned about missing closeRoute
  const hasWarnedAboutCloseRoute = useRef<boolean>(false)

  // Build the base path using TanStack Router's type-safe buildLocation method
  const basePath = useMemo(() => {
    const location = router.buildLocation({
      to,
      params
    })
    return location.pathname
  }, [router, to, params])

  const baseRouteIndex = matches.findIndex(match => match.pathname === basePath)
  const childMatches =
    baseRouteIndex === -1 ? [] : matches.slice(baseRouteIndex + 1)
  const hasChildRoutes =
    baseRouteIndex !== -1 &&
    (includeRoutes
      ? childMatches.some(match => includeRoutes.includes(match.routeId))
      : excludeRoutes
        ? childMatches.some(match => !excludeRoutes.includes(match.routeId))
        : childMatches.length > 0)
  const baseRouteSearchSnapshot =
    baseRouteIndex === -1
      ? null
      : getSearchParamsSnapshot(matches[baseRouteIndex]?.search)

  useEffect(() => {
    getBaseSearchSnapshotRef.current = getBaseSearchSnapshot
  }, [getBaseSearchSnapshot])

  // Warn once if drawer is set up without a closeRoute (will cause navigation issues)
  useEffect(() => {
    if (
      warnOnMissingCloseRoute &&
      !hasWarnedAboutCloseRoute.current &&
      drawerStore.type === 'drawer' &&
      !drawerStore.closeRoute
    ) {
      console.warn(
        '[useDrawerRouteSync] Drawer is missing a closeRoute configuration. ' +
          'Using fallback behavior: will navigate to the route active when drawer opened. ' +
          'For better control, set closeRoute in the DrawerStore constructor options.',
        { drawerStore, basePath: to }
      )
      hasWarnedAboutCloseRoute.current = true
    }
  }, [drawerStore, to, warnOnMissingCloseRoute])

  // Set up fallback close handler if drawer doesn't have a closeRoute configured
  // This ensures the drawer navigates back to the base route when closed
  useEffect(() => {
    if (drawerStore.type !== 'drawer' || drawerStore.closeRoute) {
      return
    }
    // Track our own callback so cleanup can distinguish it from a callback
    // installed by another useDrawerRouteSync instance sharing this drawer.
    // Without this check, if `closeRoute` gets set (e.g. by another
    // component's render) between setup and cleanup, our cleanup would skip
    // and leak a stale callback that navigates to a stale basePath.
    const ourCallback = () => {
      router.navigate({
        to: basePath,
        search: savedSearchParams.current || undefined,
        replace: false
      })
    }
    drawerStore.setOnRequestClose(ourCallback)

    return () => {
      drawerStore.clearOnRequestCloseIfEquals(ourCallback)
    }
  }, [drawerStore, basePath, router])

  useEffect(() => {
    // If base route not found, drawer should be closed
    if (baseRouteIndex === -1) {
      baseRouteSearchParams.current = null
      drawerStore.setOpenFromRoute(false)
      previousHasChildRoutes.current = false
      return
    }

    if (!hasChildRoutes) {
      baseRouteSearchParams.current = baseRouteSearchSnapshot
    }

    // When transitioning from closed to open (false -> true), capture and encode search params
    if (hasChildRoutes && !previousHasChildRoutes.current) {
      // Dismiss all toasts when drawer opens (unless suppressed)
      if (dismissToastsOnOpen) {
        dismiss()
      }

      // Use the base route search params we've been tracking
      const searchParams =
        getBaseSearchSnapshotRef.current?.() ?? baseRouteSearchParams.current

      if (searchParams && Object.keys(searchParams).length > 0) {
        // Store the params in ref for later restoration
        savedSearchParams.current = searchParams

        // Encode and add savedSearch parameter while preserving existing child route search params
        const encodedSearch = encodeURIComponent(JSON.stringify(searchParams))
        const currentLocation = router.state.location
        const currentSearch = isRecord(currentLocation.search)
          ? currentLocation.search
          : {}
        router.navigate({
          to: currentLocation.pathname,
          // Assertion required: TanStack Router's generated search-param union
          // does not include the transient savedSearch key this hook smuggles
          // through the URL; widening to a string record is the supported
          // escape hatch for untyped search params.
          search: { ...currentSearch, savedSearch: encodedSearch } as Record<
            string,
            unknown
          >,
          replace: true
        })
      }
    }

    // When hasChildRoutes stays true (navigating between drawer routes),
    // only update the drawer state if it actually changed to avoid unnecessary animations
    // The guard in setOpenFromRoute handles this, but we optimize by only calling it
    // when transitioning or when the drawer state doesn't match the route state

    // Handle drawer navigation (both page reload and route-to-route navigation)
    if (hasChildRoutes) {
      // Read savedSearch off the location.search (the full URL) rather than a
      // specific route's `match.search`, because child drawer routes rarely
      // declare `savedSearch` in their own `validateSearch` — leaving it out
      // of that match's typed search and making this branch fire on every
      // render (which navigates repeatedly and loops the tree).
      const drawerSavedSearch = getSavedSearchValue(
        router.state.location.search
      )

      // Decode and store savedSearch if present and we don't already have it
      if (!savedSearchParams.current && drawerSavedSearch) {
        try {
          const decoded = decodeURIComponent(drawerSavedSearch)
          savedSearchParams.current = JSON.parse(decoded)
        } catch (error) {
          console.warn('Failed to decode savedSearch parameter:', error)
          savedSearchParams.current = null
        }
      }

      // When navigating between drawer routes, preserve savedSearch parameter
      // if the current route doesn't have it but we have saved params
      if (
        previousHasChildRoutes.current &&
        savedSearchParams.current &&
        !drawerSavedSearch
      ) {
        const encodedSearch = encodeURIComponent(
          JSON.stringify(savedSearchParams.current)
        )
        const currentLocation = router.state.location
        const currentSearch = isRecord(currentLocation.search)
          ? currentLocation.search
          : {}

        router.navigate({
          to: currentLocation.pathname,
          // Assertion required: TanStack Router's generated search-param union
          // does not include the transient savedSearch key this hook smuggles
          // through the URL; widening to a string record is the supported
          // escape hatch for untyped search params.
          search: { ...currentSearch, savedSearch: encodedSearch } as Record<
            string,
            unknown
          >,
          replace: true
        })
      }
    }

    // Restore search params when transitioning from open to closed (true -> false)
    if (
      !hasChildRoutes &&
      previousHasChildRoutes.current &&
      savedSearchParams.current
    ) {
      router.navigate({
        to: basePath,
        search: savedSearchParams.current,
        replace: true
      })

      // Clear saved params after restoring
      savedSearchParams.current = null
    }

    // Only call setOpenFromRoute when there's an actual state transition
    // or when the drawer state doesn't match what it should be
    // This prevents unnecessary calls when navigating between drawer routes (e.g., summary -> edit)
    if (
      previousHasChildRoutes.current !== hasChildRoutes ||
      drawerStore.isOpen !== hasChildRoutes
    ) {
      drawerStore.setOpenFromRoute(hasChildRoutes)
    }

    // Update tracking refs
    previousHasChildRoutes.current = hasChildRoutes
  }, [
    matches,
    basePath,
    baseRouteIndex,
    drawerStore,
    router,
    dismiss,
    dismissToastsOnOpen,
    hasChildRoutes,
    baseRouteSearchSnapshot
  ])
}
