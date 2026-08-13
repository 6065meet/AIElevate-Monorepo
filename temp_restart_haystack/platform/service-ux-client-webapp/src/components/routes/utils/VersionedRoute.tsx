import { observer } from 'mobx-react-lite'
import type { ComponentType } from 'react'
import type { FeatureFlagDomain } from '@/library-common-resources/validators/domains/FeatureFlag'
import { ROUTE_VERSION_FLAGS } from '@/src/config/routeVersionRegistry'
import { useStores } from '@/src/hooks/useStores'

/**
 * Creates a stable versioned route component for use with TanStack Router.
 *
 * Version order is determined solely by routeVersionRegistry — the first flag
 * in the registry whose flag is enabled wins. The components record only maps
 * flag keys to components; no ordering is implied by it.
 *
 * Returns null if no version is enabled — RbacStore blocks navigation before
 * this point.
 *
 * Usage in a .lazy.tsx route file:
 *
 *   const MyRouteVersioned = createVersionedRoute(ROUTES.MY_ROUTE_BASE, {
 *     'release-ux-ai-1111-my-route-v2': MyRouteV2,
 *     'release-ux-ai-0000-my-route':    MyRoute,
 *   })
 *
 *   export const Route = createLazyFileRoute(ROUTES.MY_ROUTE)({
 *     component: MyRouteVersioned,
 *   })
 */
export function createVersionedRoute(
  routeKey: keyof typeof ROUTE_VERSION_FLAGS,
  components: Partial<Record<FeatureFlagDomain.FeatureFlagKey, ComponentType>>
) {
  return observer(function VersionedRoute() {
    const { rbacStore } = useStores()

    const orderedFlags = ROUTE_VERSION_FLAGS[routeKey] ?? []

    for (const flagKey of orderedFlags) {
      const ActiveComponent = components[flagKey]
      if (ActiveComponent && rbacStore.isFeatureFlagEnabled(flagKey)) {
        return <ActiveComponent />
      }
    }

    return null
  })
}
