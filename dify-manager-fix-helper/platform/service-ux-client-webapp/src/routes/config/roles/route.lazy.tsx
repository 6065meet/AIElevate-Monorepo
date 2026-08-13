import { createLazyFileRoute } from '@tanstack/react-router'
import RolesRoute from '@/src/components/routes/ConfigRoute/RolesRoute/RolesRoute'

export const Route = createLazyFileRoute('/config/roles')({
  component: RolesRoute
})
