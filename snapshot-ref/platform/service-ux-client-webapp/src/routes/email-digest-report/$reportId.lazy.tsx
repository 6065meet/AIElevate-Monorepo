import { createLazyFileRoute } from '@tanstack/react-router'
import EmailDigestReportRoute from '@/src/components/routes/EmailDigestReportRoute/EmailDigestReportRoute'
import { ROUTES } from '@/src/config/routeConstants'

export const Route = createLazyFileRoute(ROUTES.EMAIL_DIGEST_REPORT)({
  component: EmailDigestReportRoute
})
