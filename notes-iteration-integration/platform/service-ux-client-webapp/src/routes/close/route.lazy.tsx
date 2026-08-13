import { createLazyFileRoute } from '@tanstack/react-router'
import CloseRoute from '@/src/components/routes/CloseRoute'
import { ROUTES } from '@/src/routes/config/routeConstants'

export const Route = createLazyFileRoute(ROUTES.CLOSE)({
  component: CloseRoute
})
