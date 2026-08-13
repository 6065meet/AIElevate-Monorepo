import { createLazyFileRoute } from '@tanstack/react-router'
import SamlTestResultPage from '@/src/components/routes/ConfigRoute/AuthRoute/SamlTestResultPage'

export const Route = createLazyFileRoute('/saml/test-result')({
  component: SamlTestResultPage
})
