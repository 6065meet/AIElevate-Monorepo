import { createLazyFileRoute, useNavigate } from '@tanstack/react-router'
import { observer } from 'mobx-react-lite'
import { GeneralProvisionDrawerLayout } from '@/src/components/routes/TruePayRoute/shared/GeneralProvisionDrawer'
import { ROUTES } from '@/src/routes/config/routeConstants'

const GeneralProvisionDrawerEdit = observer(
  function GeneralProvisionDrawerEdit() {
    const { contractId, provisionId } = Route.useParams()
    const navigate = useNavigate()

    const handleClose = () => {
      navigate({
        to: ROUTES.TRUE_PAY_CONTRACT_PROVISIONS,
        params: { contractId }
      })
    }

    return (
      <GeneralProvisionDrawerLayout
        contractId={contractId}
        provisionId={provisionId}
        onClose={handleClose}
      />
    )
  }
)

export const Route = createLazyFileRoute(
  ROUTES.TRUE_PAY_CONTRACT_PROVISIONS_EDIT
)({
  component: GeneralProvisionDrawerEdit
})
