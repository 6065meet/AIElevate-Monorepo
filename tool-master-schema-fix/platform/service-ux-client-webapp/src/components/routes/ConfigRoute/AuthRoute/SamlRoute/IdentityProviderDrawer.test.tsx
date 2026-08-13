import { render, screen } from '@testing-library/react'
import { beforeEach, describe, expect, it } from 'vitest'
import { Schemas } from '@/library-common-resources/schemas'
import { createFixture } from '@/library-common-resources/testing/utils'
import ContextStores from '@/src/contexts/ContextStores'
import { createTestContext } from '@/src/test/createTestContext'
import { IdentityProviderDrawer } from './IdentityProviderDrawer'

describe('IdentityProviderDrawer', () => {
  const testContext = createTestContext()

  beforeEach(() => {
    testContext.restoreAll()
  })

  it('opens an existing provider in manual-entry mode', () => {
    const stores = testContext.createStores()
    const provider = createFixture(Schemas.validators.samlIdentityProvider)

    stores.samlConfigurationStore.openEditProviderDrawer(provider)

    render(
      <ContextStores.Provider value={stores.rootStore}>
        <IdentityProviderDrawer />
      </ContextStores.Provider>
    )

    const entityIdField = screen.getByRole('textbox', { name: 'Entity ID' })

    expect(entityIdField).toHaveValue(provider.entity_id)
    expect(entityIdField).not.toHaveAttribute('readonly')
    expect(
      screen.queryByRole('textbox', { name: 'Metadata URL' })
    ).not.toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Import XML' })).toHaveAttribute(
      'aria-pressed',
      'false'
    )
    expect(
      screen.getByRole('button', { name: 'Manual entry' })
    ).toHaveAttribute('aria-pressed', 'true')
  })
})
