import { createLazyFileRoute } from '@tanstack/react-router'
import { ROUTES } from '@/src/config/routeConstants'
import EhrConnectionRouteWrapper from '../../../../../components/routes/EhrConnectionRoute/EhrConnectionRouteWrapper'
export const Route = createLazyFileRoute(ROUTES.EHR_CONNECTION_EDIT)({
  component: EhrConnectionRouteWrapper
})
