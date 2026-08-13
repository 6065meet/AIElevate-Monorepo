import { observer } from 'mobx-react-lite'
import { CreateAthenaApiConnectionForm } from './CreateAthenaApiConnectionForm'
import { CreateNextGenConnectionForm } from './CreateNextGenConnectionForm'
import { useCreateOrganizationDrawerContext } from './CreateOrganizationDrawerLayout'

/**
 * Dispatches to the vendor-specific connection form for Step 2 of the create wizard.
 *
 * Reads the selected vendor from the wizard store and renders either:
 *   - CreateAthenaApiConnectionForm — for api-based vendors (Athena)
 *   - CreateNextGenConnectionForm   — for SQL-based vendors (NextGen, default)
 */
export const CreateConnectionFormDispatch = observer(
  function CreateConnectionFormDispatch() {
    const context = useCreateOrganizationDrawerContext()
    const createStore = context?.createOrganizationStore

    if (!createStore) {
      return null
    }

    if (createStore.requiresApiConnectionStep) {
      return <CreateAthenaApiConnectionForm />
    }

    return <CreateNextGenConnectionForm />
  }
)
