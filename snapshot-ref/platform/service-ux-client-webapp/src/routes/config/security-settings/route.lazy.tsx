import { createLazyFileRoute } from '@tanstack/react-router'
import SecuritySettingsRoute from '@/src/components/routes/ConfigRoute/AuthRoute/SecuritySettingsRoute/SecuritySettingsRoute'
import { ROUTES } from '@/src/config/routeConstants'

export const Route = createLazyFileRoute(ROUTES.SECURITY_SETTINGS)({
  component: SecuritySettingsRoute
})
