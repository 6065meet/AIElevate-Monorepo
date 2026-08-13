import { observer } from 'mobx-react-lite'
import { ROUTES } from '@/src/config/routeConstants'
import { useStores } from '@/src/hooks/useStores'
import { OrganizationSummary } from '../OrganizationDrawer/OrganizationSummary'

/**
 * Summary/confirmation view (step 3)
 */
export const CreateOrganizationConfirm = observer(
  function CreateOrganizationConfirm() {
    const { ehrConnectionStore } = useStores()

    const handleEditSection = (section: 'details' | 'database') => {
      ehrConnectionStore.ui.navigate({
        to:
          section === 'database'
            ? ROUTES.EHR_CONNECTION_CREATE_CONNECT
            : ROUTES.EHR_CONNECTION_CREATE,
        replace: false
      })
    }

    return (
      <OrganizationSummary
        editingSections={[]}
        onEditSection={handleEditSection}
      />
    )
  }
)
