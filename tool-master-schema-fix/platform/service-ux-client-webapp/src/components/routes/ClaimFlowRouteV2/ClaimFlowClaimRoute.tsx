import {
  Outlet,
  useMatches,
  useNavigate,
  useParams
} from '@tanstack/react-router'
import { useEffect } from 'react'

/**
 * Redirect shell for claim routes so /claim-flow/claims/:claimId
 * lands on the details tab by default.
 */
export default function ClaimFlowClaimRoute() {
  const routeMatches = useMatches()
  const navigate = useNavigate()
  const { claimId } = useParams({ strict: false })

  const lastMatch = routeMatches[routeMatches.length - 1]
  const isParentRoute = lastMatch?.routeId === '/claim-flow/2/claims/$claimId'

  useEffect(() => {
    if (!claimId || !isParentRoute) return

    navigate({
      to: '/claim-flow/2/claims/$claimId/details',
      params: { claimId },
      replace: true
    })
  }, [claimId, isParentRoute, navigate])

  return <Outlet />
}
