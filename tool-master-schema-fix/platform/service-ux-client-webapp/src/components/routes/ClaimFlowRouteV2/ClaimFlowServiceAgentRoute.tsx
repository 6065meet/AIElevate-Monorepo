import {
  Outlet,
  useMatches,
  useNavigate,
  useParams
} from '@tanstack/react-router'
import { useEffect } from 'react'

/**
 * Redirect shell for service agent routes so /agents/:agentId lands on details.
 */
export default function ClaimFlowServiceAgentRoute() {
  const routeMatches = useMatches()
  const navigate = useNavigate()
  const { serviceId, agentId } = useParams({ strict: false })

  const lastMatch = routeMatches[routeMatches.length - 1]
  const isParentRoute =
    lastMatch?.routeId === '/claim-flow/2/services/$serviceId/agents/$agentId'

  useEffect(() => {
    if (!serviceId || !agentId || !isParentRoute) return

    navigate({
      to: '/claim-flow/2/services/$serviceId/agents/$agentId/details',
      params: { serviceId, agentId },
      replace: true
    })
  }, [agentId, isParentRoute, navigate, serviceId])

  return <Outlet />
}
