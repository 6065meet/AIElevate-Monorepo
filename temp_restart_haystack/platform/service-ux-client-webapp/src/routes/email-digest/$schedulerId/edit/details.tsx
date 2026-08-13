import { createFileRoute } from '@tanstack/react-router'
import { emailDigestDetailsSearchSchema } from '@/src/components/routes/EmailDigestRoute/schemas'
import { ROUTES } from '@/src/config/routeConstants'

export const Route = createFileRoute(ROUTES.EMAIL_DIGEST_EDIT_DETAILS)({
  validateSearch: emailDigestDetailsSearchSchema
})
