import {
  Outlet,
  useMatches,
  useNavigate,
  useParams
} from '@tanstack/react-router'
import { useEffect } from 'react'
import { ROUTES } from '@/src/config/routeConstants'

/**
 * Redirect shell for encounter routes so /claim-flow/encounters/:encounterId
 * lands on the details tab by default.
 */
export default function ClaimFlowEncounterRoute() {
  const routeMatches = useMatches()
  const navigate = useNavigate()
  const { encounterId } = useParams({ strict: false })

  const lastMatch = routeMatches[routeMatches.length - 1]
  const isParentRoute = lastMatch?.routeId === ROUTES.CLAIM_FLOW_V2_ENCOUNTER

  useEffect(() => {
    if (!encounterId || !isParentRoute) return

    navigate({
      to: ROUTES.CLAIM_FLOW_V2_ENCOUNTER_DETAILS,
      params: { encounterId },
      replace: true
    })
  }, [encounterId, isParentRoute, navigate])

  return <Outlet />
}
