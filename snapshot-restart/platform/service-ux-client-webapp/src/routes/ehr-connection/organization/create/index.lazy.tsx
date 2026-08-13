import { createLazyFileRoute } from '@tanstack/react-router'
import { observer } from 'mobx-react-lite'
import { UpsertOrganizationDetailsForm } from '@/src/components/routes/EhrConnectionRoute/OrganizationDrawer'
import { ROUTES } from '@/src/config/routeConstants'

const CreateOrganizationDetailsRoute = observer(
  function CreateOrganizationDetailsRoute() {
    return <UpsertOrganizationDetailsForm />
  }
)

export const Route = createLazyFileRoute(ROUTES.EHR_CONNECTION_CREATE)({
  component: CreateOrganizationDetailsRoute
})
