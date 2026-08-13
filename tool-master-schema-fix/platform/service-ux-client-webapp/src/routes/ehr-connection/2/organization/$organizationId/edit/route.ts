import { createFileRoute } from '@tanstack/react-router'
import { z } from 'zod'

const editSearchSchema = z.object({
  details: z.boolean().optional(),
  database: z.boolean().optional(),
  fileShare: z.boolean().optional(),
  apiConnection: z.boolean().optional()
})

export const Route = createFileRoute(
  '/ehr-connection/2/organization/$organizationId/edit'
)({
  validateSearch: editSearchSchema
})
