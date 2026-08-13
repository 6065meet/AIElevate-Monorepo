import { createLazyFileRoute } from '@tanstack/react-router'
import MagicLink from '../../components/routes/ConfigRoute/AuthRoute/MagicLinkRoute/MagicLinkRoute'

export const Route = createLazyFileRoute('/config/magiclink')({
  component: MagicLink
})
