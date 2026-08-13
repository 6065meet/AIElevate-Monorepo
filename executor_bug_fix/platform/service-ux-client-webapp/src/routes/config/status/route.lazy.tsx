import { createLazyFileRoute } from '@tanstack/react-router'
import AuthRoute from '@/src/components/routes/ConfigRoute/AuthRoute/AuthRoute'

export const Route = createLazyFileRoute('/config/status')({
  component: AuthRoute
})
