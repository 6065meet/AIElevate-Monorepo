import { createFileRoute, notFound, redirect } from '@tanstack/react-router'
import { ROUTES } from '@/src/config/routeConstants'
import { resolveDefaultVersionEntry } from '@/src/utils/routeVersionGuard'
import { claimFlowVersionConfig } from '../-versionConfig'

export const Route = createFileRoute(ROUTES.CLAIM_FLOW_LEGACY_DETAIL)({
  beforeLoad: ({ context, params, location }) => {
    // Only redirect when navigating to the exact /claim-flow/$claimId path.
    // Sub-routes (services, recommendation, etc.) handle their own redirects
    // in their own beforeLoad — we must not intercept those navigations here.
    const exactPath = `/claim-flow/${params.claimId}`
    const pathname = location.pathname
    if (pathname !== exactPath && pathname !== `${exactPath}/`) return

    const version = resolveDefaultVersionEntry(claimFlowVersionConfig, context)

    if (version.version === 1) {
      throw redirect({
        to: ROUTES.CLAIM_FLOW_V1_DETAIL,
        params: { id: params.claimId },
        search: prev => prev,
        replace: true
      })
    }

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
