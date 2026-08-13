import { createFileRoute } from '@tanstack/react-router'

export const Route = createFileRoute(
  '/true-pay/standard-charges/$standardChargeId/top-claims'
)({
  // No validation needed for now
})
