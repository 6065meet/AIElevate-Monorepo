import { createLazyFileRoute } from '@tanstack/react-router'
import { observer } from 'mobx-react-lite'
import { OrganizationDrawerLayout } from '@/src/components/routes/EhrConnectionRoute/OrganizationDrawer'
import { OrganizationSummary } from '@/src/components/routes/EhrConnectionRoute/OrganizationDrawer/OrganizationSummary/OrganizationSummary'
import { ROUTES } from '@/src/config/routeConstants'

const EditOrganizationRoute = observer(function EditOrganizationRoute() {
  const search = Route.useSearch()

  // Convert boolean flags to array for backwards compatibility with component
  const editingSections: ('details' | 'database')[] = []
  if (search.details) editingSections.push('details')
  if (search.database) editingSections.push('database')

  return (
    <div className="py-6">
      <OrganizationSummary editingSections={editingSections} />
    </div>
  )
})

const EditOrganizationRouteWrapper = observer(
  function EditOrganizationRouteWrapper() {
    return (
      <OrganizationDrawerLayout>
        <EditOrganizationRoute />
      </OrganizationDrawerLayout>
    )
  }
)

export const Route = createLazyFileRoute(ROUTES.EHR_CONNECTION_EDIT)({
  component: EditOrganizationRouteWrapper
})
