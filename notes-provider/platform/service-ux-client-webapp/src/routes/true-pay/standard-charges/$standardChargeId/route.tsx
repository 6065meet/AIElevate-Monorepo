import { createFileRoute } from '@tanstack/react-router'

export const Route = createFileRoute(
  '/true-pay/standard-charges/$standardChargeId'
)({
  // No validation needed for now
})
