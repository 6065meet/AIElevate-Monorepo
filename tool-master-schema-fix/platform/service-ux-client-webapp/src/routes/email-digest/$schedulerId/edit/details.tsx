import { createFileRoute } from '@tanstack/react-router'
import { emailDigestDetailsSearchSchema } from '@/src/components/routes/EmailDigestRoute/schemas'

export const Route = createFileRoute('/email-digest/$schedulerId/edit/details')(
  {
    validateSearch: emailDigestDetailsSearchSchema
  }
)
