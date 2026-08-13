import { createLazyFileRoute } from '@tanstack/react-router'
import { ProvisionDrawerLayout } from '@/src/components/routes/TruePayRoute/shared/ProvisionDrawer'

const ProvisionDrawerEdit = () => {
  const { contractId, provisionId } = Route.useParams()

  return (
    <ProvisionDrawerLayout contractId={contractId} provisionId={provisionId} />
  )
}

export const Route = createLazyFileRoute(
  '/true-pay/contract-details/$contractId/provisions/$provisionId/edit'
)({
  component: ProvisionDrawerEdit
})
