import { createFileRoute } from '@tanstack/react-router'
import { emailDigestReportsSearchSchema } from '@/src/components/routes/EmailDigestRoute/schemas'

export const Route = createFileRoute('/email-digest/$schedulerId/edit/reports')(
  {
    validateSearch: emailDigestReportsSearchSchema
  }
)
