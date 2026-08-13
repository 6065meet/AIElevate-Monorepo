import { createLazyFileRoute } from '@tanstack/react-router'
import { observer } from 'mobx-react-lite'
import { UpsertDatabaseConnectionForm } from '@/src/components/routes/EhrConnectionRoute/OrganizationDrawer'
import { ROUTES } from '@/src/config/routeConstants'

const CreateConnectionRoute = observer(function CreateConnectionRoute() {
  return <UpsertDatabaseConnectionForm />
})

export const Route = createLazyFileRoute(ROUTES.EHR_CONNECTION_CREATE_CONNECT)({
  component: CreateConnectionRoute
})
