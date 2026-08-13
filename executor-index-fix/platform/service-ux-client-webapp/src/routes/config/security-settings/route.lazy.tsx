import { createLazyFileRoute } from '@tanstack/react-router'
import SecuritySettingsRoute from '@/src/components/routes/ConfigRoute/AuthRoute/SecuritySettingsRoute/SecuritySettingsRoute'

export const Route = createLazyFileRoute('/config/security-settings')({
  component: SecuritySettingsRoute
})
