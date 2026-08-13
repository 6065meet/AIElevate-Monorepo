import type { ValidRouteId } from './router'

/**
 * Defines how a route is displayed in the UI
 * - page: A standard page (breadcrumb shown)
 * - tab: A tab within a page (no breadcrumb)
 * - modal: A modal dialog (no breadcrumb)
 * - drawer: A slide-out drawer (no breadcrumb)
 * - panel: A panel or side content (no breadcrumb)
 */
export type RouteDisplayType = 'page' | 'tab' | 'modal' | 'drawer' | 'panel'

/**
 * Metadata for route display behavior, particularly for breadcrumb rendering
 *
 * Define this in your route file using staticData in the non-lazy route file:
 *
 * @example
 * ```ts
 * // route.tsx (non-lazy file)
 * import { createFileRoute } from '@tanstack/react-router'
 *
 * export const Route = createFileRoute('/my-route')({
 *   staticData: ensureValue<RouteDisplayMetadata>({
 *     displayType: 'tab'
 *   })
 * })
 * ```
 *
 * @example
 * ```ts
 * // Suppress breadcrumb explicitly
 * export const Route = createFileRoute('/my-route')({
 *   staticData: ensureValue<RouteDisplayMetadata>({
 *     suppressBreadcrumb: true
 *   })
 * })
 * ```
 *
 * @example
 * ```ts
 * // Modal with explicit parent route for breadcrumb context
 * export const Route = createFileRoute('/my-modal/$id')({
 *   staticData: ensureValue<RouteDisplayMetadata>({
 *     displayType: 'modal',
 *     parentRoute: '/my-list'
 *   })
 * })
 * ```
 */
export interface RouteDisplayMetadata {
  /**
   * The display type of the route, determines default breadcrumb behavior
   */
  displayType?: RouteDisplayType
  /**
   * Explicitly suppress breadcrumb display for this route
   * Overrides displayType behavior
   */
  suppressBreadcrumb?: boolean
  /**
   * Specify a parent route for breadcrumb context
   * Used when displayType is not 'page' and the route's parent is __root__
   * This allows modals, drawers, etc. to show breadcrumbs for their logical parent
   */
  parentRoute?: ValidRouteId
}

/**
 * Helper function to determine if a route should show a breadcrumb
 * Routes with displayType of tab, modal, drawer, or panel will not show breadcrumbs
 * Routes with suppressBreadcrumb: true will not show breadcrumbs
 *
 * @param metadata - Route display metadata from staticData
 * @returns true if breadcrumb should be shown, false otherwise
 */
export function shouldShowBreadcrumb(metadata?: RouteDisplayMetadata): boolean {
  if (!metadata) {
    return true // Default to showing breadcrumb
  }

  // Explicit suppression takes precedence
  if (metadata.suppressBreadcrumb === true) {
    return false
  }

  // Check displayType
  const nonBreadcrumbTypes: RouteDisplayType[] = [
    'tab',
    'modal',
    'drawer',
    'panel'
  ]

  if (
    metadata.displayType &&
    nonBreadcrumbTypes.includes(metadata.displayType)
  ) {
    return false
  }

  return true
}
