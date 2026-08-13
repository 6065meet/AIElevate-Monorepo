import { createLazyFileRoute } from '@tanstack/react-router'

export const Route = createLazyFileRoute(
  '/claim-flow/2/services/$serviceId/details'
)({
  component: () => null
})
