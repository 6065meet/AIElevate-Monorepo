import { createFileRoute } from '@tanstack/react-router'
import { z } from 'zod'
import { ROUTES } from '@/src/config/routeConstants'

const editSearchSchema = z.object({
  details: z.boolean().optional(),
  database: z.boolean().optional(),
  fileShare: z.boolean().optional()
})

export const Route = createFileRoute(ROUTES.EHR_CONNECTION_EDIT)({
  validateSearch: editSearchSchema
})
