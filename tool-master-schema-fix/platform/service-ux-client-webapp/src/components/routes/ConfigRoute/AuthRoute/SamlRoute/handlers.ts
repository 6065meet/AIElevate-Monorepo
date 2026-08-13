import { action } from 'mobx'
import type { Schemas } from '@/library-common-resources/schemas'
import type { SamlTestConnectionPayload } from '@/src/libs/RestService/SamlRestService'
import type { SamlConfigurationStore } from '@/src/stores/SamlConfigurationStore'
import type { SamlIdentityProviderStore } from '@/src/stores/SamlIdentityProviderStore'

/**
 * Loads the full SAML configuration into the store.
 * Returns a promise so the caller can chain loading state.
 */
export const handleLoadConfiguration = (store: SamlConfigurationStore) =>
  action(() => store.loadConfiguration())

/**
 * Loads the identity provider list.
 */
export const handleLoadProviders = (store: SamlIdentityProviderStore) =>
  action(() => store.loadProviders())

/**
 * Deletes an identity provider and reloads the list.
 */
export const handleDeleteProvider = (
  store: SamlIdentityProviderStore,
  provider: Schemas.SamlIdentityProvider
) =>
  action(() => {
    store.stores.deleteConfirmationStore.open({
      itemName: provider.name,
      suppressConfirmationInput: true,
      onConfirm: async () => {
        await store.deleteProvider(provider.id)
      }
    })
  })

/**
 * Validates the IdP drawer form, builds the payload, and creates or
 * updates the provider. Returns early if validation fails.
 */
export const handleSaveProvider = (
  samlStore: SamlConfigurationStore,
  idpStore: SamlIdentityProviderStore,
  isEditing: boolean,
  providerId: string | undefined
) =>
  action(() => {
    const formStore = samlStore.idpFormStore
    if (!formStore.validateAll()) return

    const {
      name,
      entityId,
      ssoUrl,
      sloUrl,
      certificate,
      caCertificate,
      enabled
    } = formStore.getSnapshot()

    const payload = {
      name,
      enabled,
      entity_id: entityId,
      sso_url: ssoUrl,
      slo_url: sloUrl || null,
      certificate,
      ca_certificate: caCertificate || null
    }

    if (isEditing && providerId) {
      idpStore.updateProvider(providerId, payload)
    } else {
      idpStore.createProvider(payload)
    }
  })

/**
 * Reads the metadata URL from the form store, triggers an import,
 * and populates the form fields from the parsed result on success.
 */
export const handleImportMetadata = (
  samlStore: SamlConfigurationStore,
  idpStore: SamlIdentityProviderStore
) =>
  action(() => {
    const url = samlStore.idpFormStore.getValue('metadataUrl')
    if (url?.trim()) {
      idpStore.importFromUrl(url).then(() => {
        const result = idpStore.importResult
        if (!result) return
        const formStore = samlStore.idpFormStore
        formStore.setValue('entityId', result.entity_id)
        formStore.setValue('ssoUrl', result.sso_url)
        if (result.slo_url) formStore.setValue('sloUrl', result.slo_url)
        formStore.setValue('certificate', result.certificate)
      })
    }
  })

/**
 * Validates the form and starts a SAML connection test with the unsaved config.
 */
export const handleTestConnection = (
  samlStore: SamlConfigurationStore,
  idpStore: SamlIdentityProviderStore
) =>
  action(() => {
    const formStore = samlStore.idpFormStore
    if (!formStore.validateAll()) return

    const snapshot = formStore.getSnapshot()
    const payload: SamlTestConnectionPayload = {
      entity_id: snapshot.entityId,
      sso_url: snapshot.ssoUrl,
      certificate: snapshot.certificate,
      slo_url: snapshot.sloUrl || null
    }

    idpStore.startConnectionTest(payload)
  })

/**
 * Resets the test state and persists the provider after a successful test.
 */
export const handleTestSuccess = (
  samlStore: SamlConfigurationStore,
  idpStore: SamlIdentityProviderStore,
  isEditing: boolean,
  providerId: string | undefined
) =>
  action(() => {
    idpStore.resetTestState()
    handleSaveProvider(samlStore, idpStore, isEditing, providerId)()
  })
