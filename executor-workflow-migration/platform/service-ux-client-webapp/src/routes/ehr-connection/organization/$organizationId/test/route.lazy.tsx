import { createLazyFileRoute } from '@tanstack/react-router'
import EhrConnectionRoute from '../../../../../components/routes/EhrConnectionRoute/EhrConnectionRoute'

export const Route = createLazyFileRoute(
  '/ehr-connection/organization/$organizationId/test'
)({
  component: EhrConnectionRoute
})
