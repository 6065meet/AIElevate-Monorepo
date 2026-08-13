import { createLazyFileRoute } from '@tanstack/react-router'
import RolesRoute from '../../../../components/routes/ConfigRoute/RolesRoute/RolesRoute'

export const Route = createLazyFileRoute('/config/roles/assign')({
  component: RolesRoute
})
