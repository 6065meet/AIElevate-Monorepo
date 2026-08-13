import { createLazyFileRoute } from '@tanstack/react-router'
import EmailDigestRoute from '@/src/components/routes/EmailDigestRoute/EmailDigestRoute'
import { ROUTES } from '@/src/routes/config/routeConstants'

export const Route = createLazyFileRoute(ROUTES.EMAIL_DIGEST)({
  component: EmailDigestRoute
})
