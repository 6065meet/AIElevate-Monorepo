import { createFileRoute } from '@tanstack/react-router'
import { ROUTES } from '@/src/config/routeConstants'

export const Route = createFileRoute(
  ROUTES.TRUE_PAY_ALL_STANDARD_CHARGE_SUMMARY
)({
  // No validation needed for now
})
