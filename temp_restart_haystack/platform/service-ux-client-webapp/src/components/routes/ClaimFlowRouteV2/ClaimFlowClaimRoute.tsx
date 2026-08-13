import {
  Outlet,
  useMatches,
  useNavigate,
  useParams
} from '@tanstack/react-router'
import { useEffect } from 'react'
import { ROUTES } from '@/src/config/routeConstants'

/**
 * Redirect shell for claim routes so /claim-flow/claims/:claimId
 * lands on the details tab by default.
 */
export default function ClaimFlowClaimRoute() {
  const routeMatches = useMatches()
  const navigate = useNavigate()
  const { claimId } = useParams({ strict: false })

  const lastMatch = routeMatches[routeMatches.length - 1]
  const isParentRoute = lastMatch?.routeId === ROUTES.CLAIM_FLOW_V2_CLAIM

  useEffect(() => {
    if (!claimId || !isParentRoute) return

    navigate({
      to: ROUTES.CLAIM_FLOW_V2_CLAIM_DETAILS,
      params: { claimId },
      replace: true
    })
  }, [claimId, isParentRoute, navigate])

  return <Outlet />
}
