import { createFileRoute, redirect } from '@tanstack/react-router'
import { pickGlobalSearchParams } from '@/src/utils/organizationIdsSearchParam'

export const Route = createFileRoute('/claim-flow/2/')({
  beforeLoad: ({ search }) => {
    throw redirect({
      to: '/claim-flow/2/claims',
      // Only the global organization filter crosses into the default tab; a
      // previous view's filters/sort must not carry over (AI-14339).
      search: pickGlobalSearchParams(search),
      replace: true
    })
  }
})
