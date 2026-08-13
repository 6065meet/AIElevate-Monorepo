import { createFileRoute, notFound, redirect } from '@tanstack/react-router'
import { ROUTES } from '@/src/config/routeConstants'
import { resolveDefaultVersionEntry } from '@/src/utils/routeVersionGuard'
import { claimFlowVersionConfig } from '../../-versionConfig'

export const Route = createFileRoute(ROUTES.CLAIM_FLOW_LEGACY_RECOMMENDATION)({
  beforeLoad: ({ context, params }) => {
    const version = resolveDefaultVersionEntry(claimFlowVersionConfig, context)

    if (version.version === 1) {
      throw redirect({
        to: ROUTES.CLAIM_FLOW_V1_TAB,
        params: { id: params.claimId, tab: 'recommendation' },
        search: prev => prev,
        replace: true
      })
    }

    // V2 has no dedicated recommendation tab — redirect to claim details.
    if (version.version === 2) {
      throw redirect({
        to: ROUTES.CLAIM_FLOW_V2_CLAIM_DETAILS,
        params: { claimId: params.claimId },
        search: prev => prev,
        replace: true
      })
    }

    throw notFound()
  }
})
