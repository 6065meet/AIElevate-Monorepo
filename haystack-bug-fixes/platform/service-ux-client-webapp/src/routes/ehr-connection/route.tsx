import { createFileRoute } from '@tanstack/react-router'
import { ehrConnectionSearchSchema } from '@/src/components/routes/EhrConnectionRoute/schemas'
import { ROUTES } from '@/src/config/routeConstants'

export const Route = createFileRoute(ROUTES.EHR_CONNECTION)({
  validateSearch: ehrConnectionSearchSchema
})
