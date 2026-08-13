import {
  Outlet,
  useMatches,
  useNavigate,
  useParams,
  useSearch
} from '@tanstack/react-router'
import { useEffect } from 'react'

/**
 * Redirect shell for encounter routes so /claim-flow/encounters/:encounterId
 * lands on the details tab by default.
 */
export default function ClaimFlowEncounterRoute() {
  const routeMatches = useMatches()
  const navigate = useNavigate()
  const { encounterId } = useParams({ strict: false })
  // Carry the disambiguation `orgId` and the global org filter explicitly across
  // the redirect so the details tab resolves to the same record and org scope.
  const { orgId, organizationIds } = useSearch({ strict: false })

  const lastMatch = routeMatches[routeMatches.length - 1]
  const isParentRoute =
    lastMatch?.routeId === '/claim-flow/2/encounters/$encounterId'

  useEffect(() => {
    if (!encounterId || !isParentRoute) return

    navigate({
      to: '/claim-flow/2/encounters/$encounterId/details',
      params: { encounterId },
      search: { orgId, organizationIds },
      replace: true
    })
  }, [encounterId, isParentRoute, navigate, orgId, organizationIds])

  return <Outlet />
}
