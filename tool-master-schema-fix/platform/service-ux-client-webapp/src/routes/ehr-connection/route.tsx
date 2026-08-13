import { createFileRoute, redirect } from '@tanstack/react-router'
import { ehrConnectionSearchSchema } from '@/src/components/routes/EhrConnectionRoute/schemas'

export const Route = createFileRoute('/ehr-connection')({
  validateSearch: ehrConnectionSearchSchema,
  beforeLoad: ({ location, search }) => {
    if (
      location.pathname !== '/ehr-connection' &&
      location.pathname !== '/ehr-connection/'
    ) {
      return
    }

    throw redirect({
      to: '/ehr-connection/2',
      search: (prev: Record<string, unknown>) => ({ ...prev, ...search }),
      replace: true
    })
  }
})
