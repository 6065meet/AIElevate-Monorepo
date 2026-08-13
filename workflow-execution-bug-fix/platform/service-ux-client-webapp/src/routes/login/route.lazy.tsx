import { createLazyFileRoute } from '@tanstack/react-router'
import LoginRoute from '@/src/components/routes/LoginRoute/LoginRoute'

export const Route = createLazyFileRoute('/login')({
  component: LoginRoute
})
