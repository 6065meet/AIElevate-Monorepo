import { createFileRoute, redirect } from '@tanstack/react-router'

export const Route = createFileRoute('/ehr-connection/organization/create')({
  beforeLoad: ({ location, search }) => {
    if (location.pathname !== '/ehr-connection/organization/create') {
      return
    }

    throw redirect({
      to: '/ehr-connection/2/organization/create',
      search: (prev: Record<string, unknown>) => ({ ...prev, ...search }),
      replace: true
    })
  }
})
