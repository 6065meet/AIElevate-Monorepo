import {
  Outlet,
  useMatches,
  useNavigate,
  useParams
} from '@tanstack/react-router'
import { useEffect } from 'react'
import { ROUTES } from '@/src/config/routeConstants'

/**
 * Redirect shell for service agent routes so /agents/:agentId lands on details.
 */
export default function ClaimFlowServiceAgentRoute() {
  const routeMatches = useMatches()
  const navigate = useNavigate()
  const { serviceId, agentId } = useParams({ strict: false })

  const lastMatch = routeMatches[routeMatches.length - 1]
  const isParentRoute =
    lastMatch?.routeId === ROUTES.CLAIM_FLOW_V2_SERVICE_AGENT

  useEffect(() => {
    if (!serviceId || !agentId || !isParentRoute) return

    navigate({
      to: ROUTES.CLAIM_FLOW_V2_SERVICE_AGENT_DETAILS,
      params: { serviceId, agentId },
      replace: true
    })
  }, [agentId, isParentRoute, navigate, serviceId])

  return <Outlet />
}
