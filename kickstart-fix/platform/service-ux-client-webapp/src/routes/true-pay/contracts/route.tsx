import { createFileRoute } from '@tanstack/react-router'
import { ensureValue } from '@/library-common-resources/utils/guards/ensureValue'
import { contractsSearchSchema } from '@/src/components/routes/TruePayRoute/ContractsRoute/schemas'
import type { RouteDisplayMetadata } from '@/src/types/routeDisplay'

export const Route = createFileRoute('/true-pay/contracts')({
  validateSearch: contractsSearchSchema,
  staticData: ensureValue<RouteDisplayMetadata>({
    displayType: 'tab'
  })
})
