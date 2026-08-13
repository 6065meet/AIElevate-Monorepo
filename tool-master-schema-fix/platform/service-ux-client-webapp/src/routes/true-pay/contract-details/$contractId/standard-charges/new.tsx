import { createFileRoute } from '@tanstack/react-router'

// Route for creating a new standard charge in the contract details drawer.
export const Route = createFileRoute(
  '/true-pay/contract-details/$contractId/standard-charges/new'
)({})
