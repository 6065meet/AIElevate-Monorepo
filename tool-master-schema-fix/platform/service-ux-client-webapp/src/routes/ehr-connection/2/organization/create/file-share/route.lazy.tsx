import { createLazyFileRoute } from '@tanstack/react-router'
import { observer } from 'mobx-react-lite'
import { CreateFileShareForm } from '@/src/components/routes/EhrConnectionRoute/CreateOrganizationDrawer/CreateFileShareForm'

const CreateFileShareRoute = observer(function CreateFileShareRoute() {
  return <CreateFileShareForm />
})

export const Route = createLazyFileRoute(
  '/ehr-connection/2/organization/create/file-share'
)({
  component: CreateFileShareRoute
})
