import { createLazyFileRoute } from '@tanstack/react-router'
import { observer } from 'mobx-react-lite'
import { CreateDatabaseConnectionForm } from '@/src/components/routes/EhrConnectionRoute/CreateOrganizationDrawer'
import { ROUTES } from '@/src/config/routeConstants'

const CreateConnectionRoute = observer(function CreateConnectionRoute() {
  return <CreateDatabaseConnectionForm />
})

export const Route = createLazyFileRoute(ROUTES.EHR_CONNECTION_CREATE_CONNECT)({
  component: CreateConnectionRoute
})
