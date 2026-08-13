import { action, when } from 'mobx'
import { isDefined } from '@/library-common-resources/utils/predicates'
import type { DatastoreStore } from '@/src-onboarding/stores/DatastoreStore'
import type { ProductSetupStore } from '@/src-onboarding/stores/ProductSetupStore'

/**
 * Rehydrate datastore credentials form from product setup config if available.
 */
export const handleDatastoreCredentialsPageLoad = (
  datastoreStore: DatastoreStore,
  productSetupStore: ProductSetupStore
) =>
  action(() => {
    productSetupStore.fetchProductSetupConfig()

    when(
      () => isDefined(productSetupStore.productSetupConfig),
      () => {
        datastoreStore.hydrateFormFromProductSetupConfig(
          productSetupStore.productSetupConfig
        )
      }
    )
  })

/**
 * Test datastore connection.
 */
export const handleTestConnectionClick = (datastoreStore: DatastoreStore) =>
  action(() => datastoreStore.testConnection())

/**
 * Apply datastore configuration.
 */
export const handleContinueInitializationClick = (
  datastoreStore: DatastoreStore
) =>
  action(() => {
    datastoreStore.startBootstrap(datastoreStore.getApplyPayload())
    datastoreStore.rootStore.navigate('/initialization')
  })
