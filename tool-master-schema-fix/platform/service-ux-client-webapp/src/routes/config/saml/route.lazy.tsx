import { createLazyFileRoute } from '@tanstack/react-router'
import SamlRoute from '@/src/components/routes/ConfigRoute/AuthRoute/SamlRoute/SamlRoute'

export const Route = createLazyFileRoute('/config/saml')({
  component: SamlRoute
})
