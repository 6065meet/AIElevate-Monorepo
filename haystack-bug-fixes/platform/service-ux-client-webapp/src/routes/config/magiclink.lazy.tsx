import { createLazyFileRoute } from '@tanstack/react-router'
import { ROUTES } from '@/src/config/routeConstants'
import MagicLink from '../../components/routes/ConfigRoute/AuthRoute/MagicLinkRoute/MagicLinkRoute'

export const Route = createLazyFileRoute(ROUTES.MAGICLINK)({
  component: MagicLink
})
