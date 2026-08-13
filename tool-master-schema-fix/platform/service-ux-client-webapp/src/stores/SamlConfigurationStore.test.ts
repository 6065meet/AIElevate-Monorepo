import { beforeEach, describe, expect, it } from 'vitest'
import { Schemas } from '@/library-common-resources/schemas'
import { createFixture } from '@/library-common-resources/testing/utils'
import { handleDeleteProvider } from '@/src/components/routes/ConfigRoute/AuthRoute/SamlRoute/handlers'
import { createTestContext } from '@/src/test/createTestContext'

describe('SAML configuration stores', () => {
  const testContext = createTestContext()

  beforeEach(() => {
    testContext.restoreAll()
  })

  it('leaves configuration loading after an initial request failure', async () => {
    const environment = testContext.createEnvironment()
    const { samlConfigurationStore } = testContext.createStores()

    environment.spies.samlRestService
      .spyFor('getSamlConfiguration')
      .mockRejectedValue(new Error('SAML configuration is unavailable'))

    await samlConfigurationStore.loadConfiguration()

    expect(samlConfigurationStore.isLoading).toBe(false)
    expect(samlConfigurationStore.isLoaded).toBe(false)
    expect(samlConfigurationStore.errorMessage).toBe(
      'Unable to load SAML configuration. Please try again.'
    )
  })

  it('opens a delete confirmation instead of deleting a provider immediately', () => {
    const { deleteConfirmationStore, samlIdentityProviderStore } =
      testContext.createStores()
    const provider = createFixture(Schemas.validators.samlIdentityProvider)

    handleDeleteProvider(samlIdentityProviderStore, provider)()

    expect(deleteConfirmationStore.isOpen).toBe(true)
    expect(deleteConfirmationStore.config?.itemName).toBe(provider.name)
  })

  it('saves transformed SP configuration values', async () => {
    const stores = testContext.createStores()
    const environment = stores.rootStore.environment
    const updateConfigurationSpy = environment.spies.samlRestService
      .spyFor('updateSpConfiguration')
      .mockResolvedValue(undefined)

    stores.samlConfigurationStore.spConfigFormStore.setValue(
      'spEntityId',
      '  https://revenue-recovery.example/saml  '
    )
    stores.samlConfigurationStore.spConfigFormStore.setValue(
      'defaultRole',
      '  role_viewer  '
    )

    await stores.samlConfigurationStore.saveSpConfiguration()

    expect(updateConfigurationSpy).toHaveBeenCalledWith(
      expect.objectContaining({
        sp_entity_id: 'https://revenue-recovery.example/saml',
        default_role_id: 'role_viewer'
      })
    )
    expect(stores.samlConfigurationStore.isSaving).toBe(false)
  })

  it('maps server profiles without retaining transport field names', () => {
    const { samlConfigurationStore } = testContext.createStores()
    const serverProfile = createFixture(Schemas.validators.profile)

    samlConfigurationStore.setProfiles([serverProfile])

    expect(samlConfigurationStore.profiles[0]).toMatchObject({
      roleId: serverProfile.role_id,
      groupName: serverProfile.group_name
    })
    expect(samlConfigurationStore.profiles[0]).not.toHaveProperty('role_id')
    expect(samlConfigurationStore.profiles[0]).not.toHaveProperty('group_name')
  })
})
