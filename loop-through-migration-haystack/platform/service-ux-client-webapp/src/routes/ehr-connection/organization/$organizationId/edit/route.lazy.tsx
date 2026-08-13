import { createLazyFileRoute } from '@tanstack/react-router'
import { ROUTES } from '@/src/routes/config/routeConstants'
import EhrConnectionRoute from '../../../../../components/routes/EhrConnectionRoute/EhrConnectionRoute'
export const Route = createLazyFileRoute(ROUTES.EHR_CONNECTION_EDIT)({
  component: EhrConnectionRoute
})
