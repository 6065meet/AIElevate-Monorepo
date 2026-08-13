import { observer } from 'mobx-react-lite'
import { DatastoreInitializationApplyError } from '@/src-onboarding/components/pages/datastore-initialization/components/DatastoreInitializationApplyError'
import { DatastoreInitializationLoading } from '@/src-onboarding/components/pages/datastore-initialization/components/DatastoreInitializationLoading'
import { DatastoreInitializationNotStarted } from '@/src-onboarding/components/pages/datastore-initialization/components/DatastoreInitializationNotStarted'
import { DatastoreInitializationSuccess } from '@/src-onboarding/components/pages/datastore-initialization/components/DatastoreInitializationSuccess'
import { useStores } from '@/src-onboarding/hooks/useStores'

/**
 * Initialization status block shown after applying datastore configuration.
 *
 * Delegates to a focused sub-component based on bootstrap status and request flags:
 * - applyBootstrapFlags error → DatastoreInitializationApplyError
 * - bootstrapStatus error     → DatastoreInitializationApplyError
 * - in_progress               → DatastoreInitializationLoading
 * - complete                  → DatastoreInitializationSuccess
 * - not_started / null        → DatastoreInitializationNotStarted
 */
export const DatastoreInitializationStatus = observer(() => {
  const { datastoreStore } = useStores()
  const bootstrapStatus = datastoreStore.bootstrapStatus

  if (
    datastoreStore.applyBootstrapFlags.isError ||
    bootstrapStatus === 'error'
  ) {
    return <DatastoreInitializationApplyError />
  }

  if (
    datastoreStore.applyBootstrapFlags.isLoading ||
    bootstrapStatus === 'in_progress'
  ) {
    return <DatastoreInitializationLoading />
  }

  if (bootstrapStatus === 'complete') {
    return <DatastoreInitializationSuccess />
  }

  return <DatastoreInitializationNotStarted />
})
