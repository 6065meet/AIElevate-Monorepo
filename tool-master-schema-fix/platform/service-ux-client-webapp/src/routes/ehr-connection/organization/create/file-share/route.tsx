import { createFileRoute, redirect } from '@tanstack/react-router'

export const Route = createFileRoute(
  '/ehr-connection/organization/create/file-share'
)({
  beforeLoad: ({ search }) => {
    throw redirect({
      to: '/ehr-connection/2/organization/create/file-share',
      search: (prev: Record<string, unknown>) => ({ ...prev, ...search }),
      replace: true
    })
  }
})
