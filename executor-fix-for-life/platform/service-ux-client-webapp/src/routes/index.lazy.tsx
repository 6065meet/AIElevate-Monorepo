import { createLazyFileRoute } from '@tanstack/react-router'
import { ROUTES } from '@/src/config/routeConstants'
import IndexRoute from '../components/routes/IndexRoute'

export const Route = createLazyFileRoute(ROUTES.ROOT)({
  component: IndexRoute
})
