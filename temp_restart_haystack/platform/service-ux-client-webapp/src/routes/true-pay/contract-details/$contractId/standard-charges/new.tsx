import { createFileRoute } from '@tanstack/react-router'
import { ROUTES } from '@/src/config/routeConstants'

// Route for creating a new standard charge in the contract details drawer.
export const Route = createFileRoute(ROUTES.TRUE_PAY_NEW_STANDARD_CHARGE)({})
