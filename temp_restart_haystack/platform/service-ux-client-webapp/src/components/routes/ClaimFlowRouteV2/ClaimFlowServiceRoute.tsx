import { useMatches, useNavigate, useParams } from '@tanstack/react-router'
import { useEffect } from 'react'
import Drawer from '@/src/components/common/Drawer'
import { ROUTES } from '@/src/config/routeConstants'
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

  const lastMatch = routeMatches[routeMatches.length - 1]
  const isParentRoute = lastMatch?.routeId === ROUTES.CLAIM_FLOW_V2_SERVICE

  useDrawerRouteSync(
    drawerStore,
    ROUTES.CLAIM_FLOW_V2_SERVICE,
    serviceId ? { serviceId } : undefined,
    {
      includeRoutes: [
        ROUTES.CLAIM_FLOW_V2_SERVICE_AGENT,
        ROUTES.CLAIM_FLOW_V2_SERVICE_AGENT_DETAILS,
        ROUTES.CLAIM_FLOW_V2_SERVICE_AGENT_LOGS
      ]
    }
  )

  useEffect(() => {
    if (!serviceId || !isParentRoute) return

    navigate({
      to: ROUTES.CLAIM_FLOW_V2_SERVICE_DETAILS,
      params: { serviceId },
      replace: true
    })
  }, [isParentRoute, navigate, serviceId])

  return (
    <>
      <ClaimFlowServiceDetailsRoute />
      <Drawer drawerStore={drawerStore} showHeader={false} />
    </>
  )
}
