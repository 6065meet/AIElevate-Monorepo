import { createFileRoute, redirect } from '@tanstack/react-router'
import { z } from 'zod'

const editSearchSchema = z.object({
  details: z.boolean().optional(),
  database: z.boolean().optional(),
  fileShare: z.boolean().optional()
})

export const Route = createFileRoute(
  '/ehr-connection/organization/$organizationId/edit'
)({
  validateSearch: editSearchSchema,
  beforeLoad: ({ params, search }) => {
    throw redirect({
      to: '/ehr-connection/2/organization/$organizationId/edit',
      params: {
        organizationId: params.organizationId
      },
      search: (prev: Record<string, unknown>) => ({ ...prev, ...search }),
      replace: true
    })
  }
})
