import { act, fireEvent, render, screen } from '@testing-library/react'
import { beforeEach, describe, expect, it } from 'vitest'
import ContextStores from '@/src/contexts/ContextStores'
import { createTestContext } from '@/src/test/createTestContext'
import { SpConfigurationCard } from './SpConfigurationCard'

describe('SpConfigurationCard', () => {
  const testContext = createTestContext()

  beforeEach(() => {
    testContext.restoreAll()
  })

  it('saves SAML signup and account activation settings', async () => {
    const stores = testContext.createStores()
    const environment = stores.rootStore.environment
    const { samlConfigurationStore } = stores
    const updateConfigurationSpy = environment.spies.samlRestService
      .spyFor('updateSpConfiguration')
      .mockResolvedValue(undefined)

    render(
      <ContextStores.Provider value={stores.rootStore}>
        <SpConfigurationCard />
      </ContextStores.Provider>
    )

    fireEvent.click(
      screen.getByRole('switch', { name: 'Allow SAML User Signup' })
    )
    fireEvent.click(
      screen.getByRole('switch', { name: 'Activate New Accounts' })
    )

    await act(() => samlConfigurationStore.saveSpConfiguration())

    expect(updateConfigurationSpy).toHaveBeenCalledWith(
      expect.objectContaining({
        signup_enabled: true,
        activate_new_account: true
      })
    )
  })

  it('names SP configuration fields for assistive technology', () => {
    const stores = testContext.createStores()

    render(
      <ContextStores.Provider value={stores.rootStore}>
        <SpConfigurationCard />
      </ContextStores.Provider>
    )

    expect(screen.getByRole('textbox', { name: 'SP Entity ID' })).toBeVisible()
    expect(
      screen.getByRole('textbox', { name: 'SAML Server URL' })
    ).toBeVisible()
    expect(screen.getByRole('textbox', { name: 'ACS URL' })).toBeVisible()
    expect(screen.getByRole('textbox', { name: 'Metadata URL' })).toBeVisible()
  })
})
