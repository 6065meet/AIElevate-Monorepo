import { createLazyFileRoute } from '@tanstack/react-router'
import { observer } from 'mobx-react-lite'
import { CreateOrganizationDetailsForm } from '@/src/components/routes/EhrConnectionRoute/CreateOrganizationDrawer/CreateOrganizationDetailsForm'

const CreateOrganizationDetailsRoute = observer(
  function CreateOrganizationDetailsRoute() {
    return <CreateOrganizationDetailsForm />
  }
)

export const Route = createLazyFileRoute(
  '/ehr-connection/2/organization/create/'
)({
  component: CreateOrganizationDetailsRoute
})
