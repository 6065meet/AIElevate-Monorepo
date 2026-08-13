import { createLazyFileRoute } from '@tanstack/react-router'
import EntraTestResultPage from '@/src/components/routes/ConfigRoute/AuthRoute/EntraTestResultPage'

export const Route = createLazyFileRoute('/entra/test-result')({
  component: EntraTestResultPage
})
