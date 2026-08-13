import { createLazyFileRoute } from '@tanstack/react-router'
import { observer } from 'mobx-react-lite'
import { CreateOrganizationDetailsForm } from '@/src/components/routes/EhrConnectionRoute/CreateOrganizationDrawer/CreateOrganizationDetailsForm'
import { ROUTES } from '@/src/config/routeConstants'

const CreateOrganizationDetailsRoute = observer(
  function CreateOrganizationDetailsRoute() {
    return <CreateOrganizationDetailsForm />
  }
)

export const Route = createLazyFileRoute(ROUTES.EHR_CONNECTION_CREATE)({
  component: CreateOrganizationDetailsRoute
})
