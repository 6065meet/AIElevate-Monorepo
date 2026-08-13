import { createLazyFileRoute } from '@tanstack/react-router'
import { EmailDigestDrawerLayout } from '@/src/components/routes/EmailDigestRoute/EmailDigestDrawer'
import { ROUTES } from '@/src/config/routeConstants'

export const Route = createLazyFileRoute(ROUTES.EMAIL_DIGEST_EDIT)({
  component: EditSchedulerRoute
})

function EditSchedulerRoute() {
  const { schedulerId } = Route.useParams()
  return <EmailDigestDrawerLayout schedulerId={schedulerId} />
}
