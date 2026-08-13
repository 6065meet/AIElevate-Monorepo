import { createFileRoute } from '@tanstack/react-router'
import { accountsSearchSchema } from '@/src/components/routes/ConfigRoute/AccountsRoute/schemas'

export const Route = createFileRoute('/config/accounts')({
  validateSearch: accountsSearchSchema
})
