import type { RegisteredRouter, ToPathOption } from '@tanstack/react-router'
import type { RootStore } from '@/src/stores/RootStore'

/**
 * Type for all valid route paths from TanStack Router
 * This type ensures type safety when working with route paths throughout the application
 */
export type ValidRoutePath = ToPathOption<RegisteredRouter, '/', '/'>

/**
 * Type for all valid route IDs from TanStack Router
 * Route IDs are the unique identifiers for routes in the route tree (e.g., '/dashboard', '/claim-flow/$id')
 * This type ensures type safety when working with route IDs throughout the application
 */
export type ValidRouteId = keyof RegisteredRouter['routesById']

/**
 * TanStack Router context type — provides access to rootStore in beforeLoad hooks
 */
export interface RouterContext {
  rootStore: RootStore
}
