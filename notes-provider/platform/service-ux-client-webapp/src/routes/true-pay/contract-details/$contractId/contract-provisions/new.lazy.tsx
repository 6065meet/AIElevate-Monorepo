import { createLazyFileRoute, useNavigate } from '@tanstack/react-router'
import { observer } from 'mobx-react-lite'
import { GeneralProvisionDrawerLayout } from '@/src/components/routes/TruePayRoute/shared/GeneralProvisionDrawer'
import { ROUTES } from '@/src/routes/config/routeConstants'

const GeneralProvisionDrawer = observer(function GeneralProvisionDrawer() {
  const { contractId } = Route.useParams()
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
      onClose={handleClose}
    />
  )
})

export const Route = createLazyFileRoute(
  ROUTES.TRUE_PAY_CONTRACT_PROVISIONS_NEW
)({
  component: GeneralProvisionDrawer
})
