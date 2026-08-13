import { createLazyFileRoute } from '@tanstack/react-router'
import InternalLoginRoute from '@/src/components/routes/InternalLoginRoute/InternalLoginRoute'

export const Route = createLazyFileRoute('/internal-login')({
  component: InternalLoginRoute
})
