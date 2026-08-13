import { createLazyFileRoute } from '@tanstack/react-router'
import EmailDigestRoute from '@/src/components/routes/EmailDigestRoute/EmailDigestRoute'

export const Route = createLazyFileRoute('/email-digest')({
  component: EmailDigestRoute
})
