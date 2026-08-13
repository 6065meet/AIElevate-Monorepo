import { createFileRoute, notFound, redirect } from '@tanstack/react-router'
import { resolveDefaultClaimFlowVersion } from '../../-guards'

export const Route = createFileRoute('/claim-flow/$claimId/log')({
  beforeLoad: ({ context, params }) => {
    const version = resolveDefaultClaimFlowVersion(context).defaultVersion

    if (version.version === 1) {
      throw redirect({
        to: '/claim-flow/1/$id/$tab',
        params: { id: params.claimId, tab: 'log' },
        search: prev => prev,
        replace: true
      })
    }

    // V2 has no dedicated log tab — redirect to claim details.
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
