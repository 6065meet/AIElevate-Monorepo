import { createLazyFileRoute } from '@tanstack/react-router'
import { ProvisionDrawerLayout } from '@/src/components/routes/TruePayRoute/shared/ProvisionDrawer'
import { ROUTES } from '@/src/config/routeConstants'

const ProvisionDrawerEdit = () => {
  const { contractId, provisionId } = Route.useParams()

  return (
    <ProvisionDrawerLayout contractId={contractId} provisionId={provisionId} />
  )
}

export const Route = createLazyFileRoute(
  ROUTES.TRUE_PAY_CONTRACT_PROVISIONS_EDIT
)({
  component: ProvisionDrawerEdit
})
