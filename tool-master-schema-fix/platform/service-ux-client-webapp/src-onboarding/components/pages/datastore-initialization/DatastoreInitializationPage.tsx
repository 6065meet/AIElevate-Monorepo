import { observer } from 'mobx-react-lite'
import { OnboardingCard } from '@/src-onboarding/components/atoms/OnboardingCard'
import { DatastoreInitializationStatus } from '@/src-onboarding/components/pages/datastore-initialization/components/DatastoreInitializationStatus'
import {
  handleDatastoreInitializationPageLoad,
  handleDatastoreInitializationPageUnload
} from '@/src-onboarding/components/pages/datastore-initialization/handlers'
import { useLoader } from '@/src-onboarding/hooks/useLoader'
import { useStores } from '@/src-onboarding/hooks/useStores'

/**
 * Initialization page for datastore bootstrap tracking.
 */
export const DatastoreInitializationPage = observer(() => {
  const { datastoreStore } = useStores()

  useLoader({
    onLoad: handleDatastoreInitializationPageLoad(datastoreStore),
    onUnload: handleDatastoreInitializationPageUnload(datastoreStore)
  })

  return (
    <OnboardingCard>
      <DatastoreInitializationStatus />
    </OnboardingCard>
  )
})
