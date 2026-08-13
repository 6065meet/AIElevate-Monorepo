import { createFileRoute } from '@tanstack/react-router'
import { emailDigestReportsSearchSchema } from '@/src/components/routes/EmailDigestRoute/schemas'
import { ROUTES } from '@/src/config/routeConstants'

export const Route = createFileRoute(ROUTES.EMAIL_DIGEST_EDIT_REPORTS)({
  validateSearch: emailDigestReportsSearchSchema
})
