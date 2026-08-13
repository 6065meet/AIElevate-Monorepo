import { createLazyFileRoute } from '@tanstack/react-router'
import ReturnRoute from '@/src/components/routes/LoginRoute/ReturnRoute/ReturnRoute'

export const Route = createLazyFileRoute('/login/return')({
  component: ReturnRoute
})
