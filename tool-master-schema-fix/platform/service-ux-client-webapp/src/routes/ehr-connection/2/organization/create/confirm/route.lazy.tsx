import { createLazyFileRoute } from '@tanstack/react-router'
import { observer } from 'mobx-react-lite'
import { CreateOrganizationConfirm } from '@/src/components/routes/EhrConnectionRoute/CreateOrganizationDrawer'

const CreateConfirmRoute = observer(function CreateConfirmRoute() {
  return <CreateOrganizationConfirm />
})

export const Route = createLazyFileRoute(
  '/ehr-connection/2/organization/create/confirm'
)({
  component: CreateConfirmRoute
})
