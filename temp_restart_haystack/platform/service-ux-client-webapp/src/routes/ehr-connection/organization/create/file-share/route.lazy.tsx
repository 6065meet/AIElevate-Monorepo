import { createLazyFileRoute } from '@tanstack/react-router'
import { observer } from 'mobx-react-lite'
import { CreateFileShareForm } from '@/src/components/routes/EhrConnectionRoute/CreateOrganizationDrawer/CreateFileShareForm'
import { ROUTES } from '@/src/config/routeConstants'

const CreateFileShareRoute = observer(function CreateFileShareRoute() {
  return <CreateFileShareForm />
})

export const Route = createLazyFileRoute(
  ROUTES.EHR_CONNECTION_CREATE_FILE_SHARE
)({
  component: CreateFileShareRoute
})
