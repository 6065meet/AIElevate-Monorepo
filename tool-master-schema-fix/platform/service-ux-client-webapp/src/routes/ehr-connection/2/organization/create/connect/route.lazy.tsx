import { createLazyFileRoute } from '@tanstack/react-router'
import { observer } from 'mobx-react-lite'
import { getExceptionMessage } from '@/library-common-resources/errors/exceptions'
import { DefaultError } from '@/service-design-system'
import { CreateConnectionFormDispatch } from '@/src/components/routes/EhrConnectionRoute/CreateOrganizationDrawer'
import { useIsAdmin } from '@/src/hooks/useIsAdmin'

const CreateConnectionRoute = observer(function CreateConnectionRoute() {
  return <CreateConnectionFormDispatch />
})

const CreateConnectionRouteError = ({ error }: { error: unknown }) => {
  // Technical error details are only shown to admins
  const isAdmin = useIsAdmin()
  return (
    <DefaultError
      error={new Error(getExceptionMessage(error))}
      showDetails={isAdmin}
    />
  )
}

export const Route = createLazyFileRoute(
  '/ehr-connection/2/organization/create/connect'
)({
  component: CreateConnectionRoute,
  errorComponent: CreateConnectionRouteError
})
