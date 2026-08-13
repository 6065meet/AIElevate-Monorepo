import { createFileRoute, notFound, redirect } from '@tanstack/react-router'
import { resolveDefaultClaimFlowVersion } from '../../-guards'

export const Route = createFileRoute('/claim-flow/$claimId/files')({
  beforeLoad: ({ context, params }) => {
    const version = resolveDefaultClaimFlowVersion(context).defaultVersion

    if (version.version === 1) {
      throw redirect({
        to: '/claim-flow/1/$id/$tab',
        params: { id: params.claimId, tab: 'files' },
        search: prev => prev,
        replace: true
      })
    }

    if (version.version === 2) {
      throw redirect({
        to: '/claim-flow/2/claims/$claimId/files',
        params: { claimId: params.claimId },
        search: prev => prev,
        replace: true
      })
    }

    throw notFound()
  }
})
