import { createFileRoute } from '@tanstack/react-router'
import { ehrConnectionSearchSchema } from '@/src/components/routes/EhrConnectionRoute/schemas'

export const Route = createFileRoute('/ehr-connection')({
  validateSearch: ehrConnectionSearchSchema
})
