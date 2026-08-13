import { createLazyFileRoute } from '@tanstack/react-router'
import EmailDigestReportRoute from '@/src/components/routes/EmailDigestReportRoute/EmailDigestReportRoute'

export const Route = createLazyFileRoute(
  '/public/email-digest-report/$reportId'
)({
  component: EmailDigestReportRoute
})
