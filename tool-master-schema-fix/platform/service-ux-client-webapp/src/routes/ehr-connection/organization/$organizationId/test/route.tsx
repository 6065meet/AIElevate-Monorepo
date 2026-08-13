import { createFileRoute, redirect } from '@tanstack/react-router'

export const Route = createFileRoute(
  '/ehr-connection/organization/$organizationId/test'
)({
  beforeLoad: ({ params, search }) => {
    throw redirect({
      to: '/ehr-connection/2/organization/$organizationId/test',
      params: {
        organizationId: params.organizationId
      },
      search: (prev: Record<string, unknown>) => ({ ...prev, ...search }),
      replace: true
    })
  }
})
