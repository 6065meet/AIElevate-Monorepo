import { createFileRoute, notFound, redirect } from '@tanstack/react-router'
import { ROUTES } from '@/src/config/routeConstants'
import { resolveDefaultVersionEntry } from '@/src/utils/routeVersionGuard'
import { claimFlowVersionConfig } from '../../-versionConfig'

export const Route = createFileRoute(ROUTES.CLAIM_FLOW_LEGACY_SERVICES)({
  beforeLoad: ({ context, params }) => {
    const version = resolveDefaultVersionEntry(claimFlowVersionConfig, context)

    if (version.version === 1) {
      throw redirect({
        to: ROUTES.CLAIM_FLOW_V1_TAB,
        params: { id: params.claimId, tab: 'services' },
        search: prev => prev,
        replace: true
      })
    }

    if (version.version === 2) {
      throw redirect({
        to: ROUTES.CLAIM_FLOW_V2_CLAIM_SERVICES,
        params: { claimId: params.claimId },
        search: prev => prev,
        replace: true
      })
    }

    throw notFound()
  }
})
