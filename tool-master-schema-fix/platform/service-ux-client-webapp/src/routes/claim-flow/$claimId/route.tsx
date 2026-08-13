import { createFileRoute, notFound, redirect } from '@tanstack/react-router'
import { resolveDefaultClaimFlowVersion } from '../-guards'

export const Route = createFileRoute('/claim-flow/$claimId')({
  beforeLoad: ({ context, params, location }) => {
    // Only redirect when navigating to the exact /claim-flow/$claimId path.
    // Sub-routes (services, recommendation, etc.) handle their own redirects
    // in their own beforeLoad — we must not intercept those navigations here.
    const exactPath = `/claim-flow/${params.claimId}`
    const pathname = location.pathname
    if (pathname !== exactPath && pathname !== `${exactPath}/`) return

    const version = resolveDefaultClaimFlowVersion(context).defaultVersion

    if (version.version === 1) {
      throw redirect({
        to: '/claim-flow/1/$id',
        params: { id: params.claimId },
        search: prev => prev,
        replace: true
      })
    }

    if (version.version === 2) {
      throw redirect({
        to: '/claim-flow/2/claims/$claimId/details',
        params: { claimId: params.claimId },
        search: prev => prev,
        replace: true
      })
    }

    throw notFound()
  }
})
