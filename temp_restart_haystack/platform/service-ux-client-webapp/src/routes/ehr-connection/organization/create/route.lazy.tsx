import { createLazyFileRoute, useMatches } from '@tanstack/react-router'
import { observer } from 'mobx-react-lite'
import { CreateOrganizationDrawerLayout } from '@/src/components/routes/EhrConnectionRoute/CreateOrganizationDrawer'
import { ROUTES } from '@/src/config/routeConstants'

const CreateOrganizationRouteWrapper = observer(
  function CreateOrganizationRouteWrapper() {
    const matches = useMatches()

    // Determine mode based on active route
    const currentRoute = matches[matches.length - 1]?.routeId
    let mode: 'create' | 'connect' | 'file-share' | 'confirm' = 'create'

    if (currentRoute === ROUTES.EHR_CONNECTION_CREATE_CONNECT) {
      mode = 'connect'
    } else if (currentRoute === ROUTES.EHR_CONNECTION_CREATE_FILE_SHARE) {
      mode = 'file-share'
    } else if (currentRoute === ROUTES.EHR_CONNECTION_CREATE_CONFIRM) {
      mode = 'confirm'
    }

    // Render layout with Outlet for child routes to render into
    return <CreateOrganizationDrawerLayout mode={mode} />
  }
)

export const Route = createLazyFileRoute(ROUTES.EHR_CONNECTION_CREATE)({
  component: CreateOrganizationRouteWrapper
})
