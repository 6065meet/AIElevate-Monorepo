import { createLazyFileRoute } from '@tanstack/react-router'
import { ROUTES } from '@/src/routes/config/routeConstants'
import MagicLink from '../../components/routes/ConfigRoute/AuthRoute/MagicLinkRoute/MagicLinkRoute'

export const Route = createLazyFileRoute(ROUTES.MAGICLINK)({
  component: MagicLink
})
