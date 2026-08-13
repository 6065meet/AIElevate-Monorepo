import { observer } from 'mobx-react-lite'
import { EditOrganizationDrawerFooter } from '@/src/components/routes/EhrConnectionRoute/OrganizationDrawer/EditOrganizationDrawerFooter'
import { EditOrganizationRoute } from '@/src/components/routes/EhrConnectionRoute/OrganizationDrawer/EditOrganizationRoute'
import { OrganizationDrawerLayout } from '@/src/components/routes/EhrConnectionRoute/OrganizationDrawer/OrganizationDrawerLayout'

export const EditOrganizationRouteWrapper = observer(
  function EditOrganizationRouteWrapper() {
    return (
      <OrganizationDrawerLayout footer={<EditOrganizationDrawerFooter />}>
        <EditOrganizationRoute />
      </OrganizationDrawerLayout>
    )
  }
)
