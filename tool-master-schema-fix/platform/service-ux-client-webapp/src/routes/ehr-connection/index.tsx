import { createFileRoute, redirect } from '@tanstack/react-router'

export const Route = createFileRoute('/ehr-connection/')({
  beforeLoad: ({ search }) => {
    throw redirect({
      to: '/ehr-connection/2',
      search: (prev: Record<string, unknown>) => ({ ...prev, ...search }),
      replace: true
    })
  }
})
