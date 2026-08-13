import { createFileRoute } from '@tanstack/react-router'

export const Route = createFileRoute(
  '/true-pay/standard-charges/$standardChargeId/summary'
)({
  // No validation needed for now
})
