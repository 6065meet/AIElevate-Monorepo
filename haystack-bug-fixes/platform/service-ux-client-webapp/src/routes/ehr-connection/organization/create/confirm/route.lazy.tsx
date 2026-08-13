import { createLazyFileRoute } from '@tanstack/react-router'
import { observer } from 'mobx-react-lite'
import { CreateOrganizationConfirm } from '@/src/components/routes/EhrConnectionRoute/CreateOrganizationDrawer'
import { ROUTES } from '@/src/config/routeConstants'

const CreateConfirmRoute = observer(function CreateConfirmRoute() {
  return <CreateOrganizationConfirm />
})

export const Route = createLazyFileRoute(ROUTES.EHR_CONNECTION_CREATE_CONFIRM)({
  component: CreateConfirmRoute
})
