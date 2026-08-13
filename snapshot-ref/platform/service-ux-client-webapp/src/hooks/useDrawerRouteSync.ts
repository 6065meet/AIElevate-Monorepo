import type { NavigateOptions } from '@tanstack/react-router'
import { useMatches, useRouter } from '@tanstack/react-router'
import { useEffect, useMemo, useRef } from 'react'
import type { DrawerStore } from '@/src/stores/DrawerStore'
import type { ValidRoutePath } from '@/src/types/router'
import { useToast } from './useToast'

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
  }
): void {
  const router = useRouter()
  const matches = useMatches()
  const { dismiss } = useToast()

  const { dismissToastsOnOpen = true, includeRoutes } = options || {}

  // Track previous hasChildRoutes state to detect transitions
  const previousHasChildRoutes = useRef<boolean>(false)
  // Store savedSearch params while drawer is open so we can restore them on close
  const savedSearchParams = useRef<Record<string, unknown> | null>(null)
  // Track the base route's search params continuously so we have them when drawer opens
  const baseRouteSearchParams = useRef<Record<string, unknown> | null>(null)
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

  // Warn once if drawer is set up without a closeRoute (will cause navigation issues)
  useEffect(() => {
    if (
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
  }, [drawerStore, to])

  // Set up fallback close handler if drawer doesn't have a closeRoute configured
  // This ensures the drawer navigates back to the base route when closed
  useEffect(() => {
    if (drawerStore.type === 'drawer' && !drawerStore.closeRoute) {
      drawerStore.setOnRequestClose(() => {
        // Navigate to the base path (the route that was active when drawer opened)
        router.navigate({
          to: basePath,
          search: savedSearchParams.current || undefined,
          replace: false
        })
      })
    }

    // Cleanup: remove the callback when component unmounts or drawer changes
    return () => {
      if (drawerStore.type === 'drawer' && !drawerStore.closeRoute) {
        drawerStore.setOnRequestClose(undefined)
      }
    }
  }, [drawerStore, basePath, router])

  useEffect(() => {
    // Find the index of the base route in the matches array
    const baseRouteIndex = matches.findIndex(
      match => match.pathname === basePath
    )

    // If base route not found, drawer should be closed
    if (baseRouteIndex === -1) {
      drawerStore.setOpenFromRoute(false)
      previousHasChildRoutes.current = false
      return
    }

    // If there are more matches after the base route, we're on a child route
    // This works because TanStack Router provides hierarchical matches
    // If includeRoutes is specified (whitelist), only open drawer for those routes
    // If not specified, open drawer for any child route (default behavior)
    const childMatches = matches.slice(baseRouteIndex + 1)
    const hasChildRoutes = includeRoutes
      ? childMatches.some(match => includeRoutes.includes(match.routeId))
      : childMatches.length > 0

    // Continuously track base route's search params (when drawer is closed)
    if (!hasChildRoutes) {
      const baseRouteMatch = matches[baseRouteIndex]
      const baseRouteSearch = baseRouteMatch?.search as
        | Record<string, unknown>
        | undefined

      if (baseRouteSearch && typeof baseRouteSearch === 'object') {
        const searchParams = { ...baseRouteSearch }
        delete searchParams.savedSearch // Don't capture savedSearch itself

        if (Object.keys(searchParams).length > 0) {
          baseRouteSearchParams.current = searchParams
        }
      }
    }

    // When transitioning from closed to open (false -> true), capture and encode search params
    if (hasChildRoutes && !previousHasChildRoutes.current) {
      // Dismiss all toasts when drawer opens (unless suppressed)
      if (dismissToastsOnOpen) {
        dismiss()
      }

      // Use the base route search params we've been tracking
      const searchParams = baseRouteSearchParams.current

      if (searchParams && Object.keys(searchParams).length > 0) {
        // Store the params in ref for later restoration
        savedSearchParams.current = searchParams

        // Encode and add savedSearch parameter while preserving existing child route search params
        const encodedSearch = encodeURIComponent(JSON.stringify(searchParams))
        const currentLocation = router.state.location
        const currentSearch =
          (currentLocation.search as Record<string, unknown>) || {}
        router.navigate({
          to: currentLocation.pathname,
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
      const drawerMatch = matches[matches.length - 1]
      const drawerSearch = drawerMatch?.search as
        | Record<string, unknown>
        | undefined

      // Decode and store savedSearch if present and we don't already have it
      if (
        !savedSearchParams.current &&
        drawerSearch?.savedSearch &&
        typeof drawerSearch.savedSearch === 'string'
      ) {
        try {
          const decoded = decodeURIComponent(drawerSearch.savedSearch)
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
        !drawerSearch?.savedSearch
      ) {
        const encodedSearch = encodeURIComponent(
          JSON.stringify(savedSearchParams.current)
        )
        const currentLocation = router.state.location
        const currentSearch =
          (currentLocation.search as Record<string, unknown>) || {}

        router.navigate({
          to: currentLocation.pathname,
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
    drawerStore,
    router,
    dismiss,
    dismissToastsOnOpen,
    includeRoutes
  ])
}
