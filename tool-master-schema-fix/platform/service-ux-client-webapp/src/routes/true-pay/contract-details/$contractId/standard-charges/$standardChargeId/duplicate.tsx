import { createFileRoute } from '@tanstack/react-router'

export const Route = createFileRoute(
  '/true-pay/contract-details/$contractId/standard-charges/$standardChargeId/duplicate'
)({
  validateSearch: (search: Record<string, unknown>): { returnTo?: string } => {
    const returnTo = search.returnTo
    return typeof returnTo === 'string' && returnTo ? { returnTo } : {}
  }
})
