import { createFileRoute } from '@tanstack/react-router'
import { ROUTES } from '@/src/config/routeConstants'

export const Route = createFileRoute(ROUTES.TRUE_PAY_DUPLICATE_STANDARD_CHARGE)(
  {
    validateSearch: (
      search: Record<string, unknown>
    ): { returnTo?: string } => {
      const returnTo = search.returnTo
      return typeof returnTo === 'string' && returnTo ? { returnTo } : {}
    }
  }
)
