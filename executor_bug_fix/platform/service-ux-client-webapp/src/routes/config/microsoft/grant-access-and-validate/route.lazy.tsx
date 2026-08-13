import { createLazyFileRoute } from '@tanstack/react-router'
import MicrosoftRoute from '@/src/components/routes/ConfigRoute/AuthRoute/MicrosoftRoute/MicrosoftRoute'

export const Route = createLazyFileRoute(
  '/config/microsoft/grant-access-and-validate'
)({
  component: MicrosoftRoute
})
