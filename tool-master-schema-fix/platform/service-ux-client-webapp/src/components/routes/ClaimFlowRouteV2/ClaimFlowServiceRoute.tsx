import {
  useMatches,
  useNavigate,
  useParams,
  useSearch
} from '@tanstack/react-router'
import { useEffect } from 'react'
import Drawer from '@/src/components/common/Drawer'
import { useDrawerRouteSync } from '@/src/hooks/useDrawerRouteSync'
import { useStores } from '@/src/hooks/useStores'
import ClaimFlowServiceDetailsRoute from './ClaimFlowServiceDetailsRoute'

/**
 * Hosts the service details page and route-driven agent drawer.
 */
export default function ClaimFlowServiceRoute() {
  const routeMatches = useMatches()
  const navigate = useNavigate()
  const { serviceId } = useParams({ strict: false })
  const { drawerStore } = useStores()
  // Carry the disambiguation `orgId` and the global org filter explicitly across
  // the redirect so the details tab resolves to the same record and org scope.
  const { orgId, organizationIds } = useSearch({ strict: false })

  const lastMatch = routeMatches[routeMatches.length - 1]
  const isParentRoute =
    lastMatch?.routeId === '/claim-flow/2/services/$serviceId'

  useDrawerRouteSync(
    drawerStore,
    '/claim-flow/2/services/$serviceId',
    serviceId ? { serviceId } : undefined,
    {
      includeRoutes: [
        '/claim-flow/2/services/$serviceId/agents/$agentId',
        '/claim-flow/2/services/$serviceId/agents/$agentId/details',
        '/claim-flow/2/services/$serviceId/agents/$agentId/logs'
      ],
      warnOnMissingCloseRoute: false
    }
  )

  useEffect(() => {
    if (!serviceId || !isParentRoute) return

    navigate({
      to: '/claim-flow/2/services/$serviceId/details',
      params: { serviceId },
      search: { orgId, organizationIds },
      replace: true
    })
  }, [isParentRoute, navigate, serviceId, orgId, organizationIds])

  return (
    <>
      <ClaimFlowServiceDetailsRoute />
      <Drawer drawerStore={drawerStore} showHeader={false} />
    </>
  )
}
