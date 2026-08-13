import { createFileRoute, redirect } from '@tanstack/react-router'

export const Route = createFileRoute(
  '/ehr-connection/organization/create/connect'
)({
  beforeLoad: ({ search }) => {
    throw redirect({
      to: '/ehr-connection/2/organization/create/connect',
      search: (prev: Record<string, unknown>) => ({ ...prev, ...search }),
      replace: true
    })
  }
})
