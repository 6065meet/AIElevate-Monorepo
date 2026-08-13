import { createLazyFileRoute } from '@tanstack/react-router'
import MicrosoftRoute from '@/src/components/routes/ConfigRoute/AuthRoute/MicrosoftRoute/MicrosoftRoute'
import { ROUTES } from '@/src/routes/config/routeConstants'
export const Route = createLazyFileRoute(
  ROUTES.MICROSOFT_GRANT_ACCESS_AND_VALIDATE
)({
  component: MicrosoftRoute
})
