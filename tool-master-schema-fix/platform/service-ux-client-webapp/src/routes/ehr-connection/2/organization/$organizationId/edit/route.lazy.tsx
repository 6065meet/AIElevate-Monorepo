import { createLazyFileRoute } from '@tanstack/react-router'
import { EditOrganizationRouteWrapper } from '@/src/components/routes/EhrConnectionRoute/OrganizationDrawer/EditOrganizationRouteWrapper'

export const Route = createLazyFileRoute(
  '/ehr-connection/2/organization/$organizationId/edit'
)({
  component: EditOrganizationRouteWrapper
})
