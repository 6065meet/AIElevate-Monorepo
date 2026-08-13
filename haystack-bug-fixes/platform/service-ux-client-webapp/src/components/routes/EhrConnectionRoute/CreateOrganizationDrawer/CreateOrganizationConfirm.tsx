import { observer } from 'mobx-react-lite'
import { useStores } from '@/src/hooks/useStores'
import { OrganizationSummary } from '../OrganizationDrawer/OrganizationSummary/OrganizationSummary'
import { handleEditSection } from './CreateOrganizationConfirm.handlers'

/**
 * Summary/confirmation view (step 3)
 */
export const CreateOrganizationConfirm = observer(
  function CreateOrganizationConfirm() {
    const { ehrConnectionStore } = useStores()

    return (
      <OrganizationSummary
        editingSections={[]}
        onEditSection={handleEditSection(ehrConnectionStore)}
      />
    )
  }
)
