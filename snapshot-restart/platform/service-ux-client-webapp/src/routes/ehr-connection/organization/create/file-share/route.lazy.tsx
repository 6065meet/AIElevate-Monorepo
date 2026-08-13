import { createLazyFileRoute } from '@tanstack/react-router'
import { observer } from 'mobx-react-lite'
import { UpsertFileShareForm } from '@/src/components/routes/EhrConnectionRoute/OrganizationDrawer'
import { ROUTES } from '@/src/config/routeConstants'

const CreateFileShareRoute = observer(function CreateFileShareRoute() {
  return <UpsertFileShareForm />
})

export const Route = createLazyFileRoute(
  ROUTES.EHR_CONNECTION_CREATE_FILE_SHARE
)({
  component: CreateFileShareRoute
})
