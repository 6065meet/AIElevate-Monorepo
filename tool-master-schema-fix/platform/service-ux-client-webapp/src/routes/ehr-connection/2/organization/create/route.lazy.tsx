import { createLazyFileRoute, useMatches } from '@tanstack/react-router'
import { observer } from 'mobx-react-lite'
import { CreateOrganizationDrawerLayout } from '@/src/components/routes/EhrConnectionRoute/CreateOrganizationDrawer'

const CreateOrganizationRouteWrapper = observer(
  function CreateOrganizationRouteWrapper() {
    const matches = useMatches()

    const currentRoute = matches[matches.length - 1]?.routeId
    let mode: 'create' | 'connect' | 'file-share' | 'confirm' = 'create'

    if (currentRoute === '/ehr-connection/2/organization/create/connect') {
      mode = 'connect'
    } else if (
      currentRoute === '/ehr-connection/2/organization/create/file-share'
    ) {
      mode = 'file-share'
    } else if (
      currentRoute === '/ehr-connection/2/organization/create/confirm'
    ) {
      mode = 'confirm'
    }

    return <CreateOrganizationDrawerLayout mode={mode} />
  }
)

export const Route = createLazyFileRoute(
  '/ehr-connection/2/organization/create'
)({
  component: CreateOrganizationRouteWrapper
})
