import { createLazyFileRoute } from '@tanstack/react-router'
import { EditOrganizationRouteWrapper } from '@/src/components/routes/EhrConnectionRoute/OrganizationDrawer/EditOrganizationRouteWrapper'
import { ROUTES } from '@/src/config/routeConstants'

export const Route = createLazyFileRoute(ROUTES.EHR_CONNECTION_EDIT)({
  component: EditOrganizationRouteWrapper
})
