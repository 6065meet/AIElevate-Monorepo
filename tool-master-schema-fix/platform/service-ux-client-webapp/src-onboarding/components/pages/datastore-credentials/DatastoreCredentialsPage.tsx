import { observer } from 'mobx-react-lite'
import { useStores } from '@/src-onboarding/hooks/useStores'
import { useLoader } from '../../../hooks/useLoader'
import { DatastoreCredentialsForm } from './components/DatastoreCredentialsForm'
import { handleDatastoreCredentialsPageLoad } from './handlers'

/**
 * Datastore credentials page for onboarding wizard.
 */
export const DatastoreCredentialsPage = observer(() => {
  const { datastoreStore, productSetupStore } = useStores()

  useLoader({
    onLoad: handleDatastoreCredentialsPageLoad(
      datastoreStore,
      productSetupStore
    )
  })

  return (
    <DatastoreCredentialsForm subtitle="Provide credentials and apply your Elastic Search configuration." />
  )
})
