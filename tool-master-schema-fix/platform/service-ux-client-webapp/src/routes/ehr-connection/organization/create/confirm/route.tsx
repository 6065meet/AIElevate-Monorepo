import { createFileRoute, redirect } from '@tanstack/react-router'

export const Route = createFileRoute(
  '/ehr-connection/organization/create/confirm'
)({
  beforeLoad: ({ search }) => {
    throw redirect({
      to: '/ehr-connection/2/organization/create/confirm',
      search: (prev: Record<string, unknown>) => ({ ...prev, ...search }),
      replace: true
    })
  }
})
