import { createLazyFileRoute } from '@tanstack/react-router'
import { GeneralProvisionDrawerLayout } from '@/src/components/routes/TruePayRoute/shared/GeneralProvisionDrawer'
import { ROUTES } from '@/src/routes/config/routeConstants'

const GeneralProvisionDrawerEdit = () => {
  const { contractId, provisionId } = Route.useParams()

  return (
    <GeneralProvisionDrawerLayout
      contractId={contractId}
      provisionId={provisionId}
    />
  )
}

export const Route = createLazyFileRoute(
  ROUTES.TRUE_PAY_CONTRACT_PROVISIONS_EDIT
)({
  component: GeneralProvisionDrawerEdit
})
