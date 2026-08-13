import { RouterContextProvider } from '@tanstack/react-router'
import { render, screen } from '@testing-library/react'
import { beforeEach, describe, expect, it } from 'vitest'
import { TestSelectors } from '@/library-common-resources/testing'
import ContextStores from '@/src/contexts/ContextStores'
import type { TestEnvironment } from '@/src/environment/createTestEnvironment'
import type { Stores } from '@/src/stores/types'
import { createTestContext } from '@/src/test/createTestContext'
import MainNavigation from './MainNavigation'

describe('MainNavigation', () => {
  const testContext = createTestContext()
  let stores: Stores<TestEnvironment>

  beforeEach(() => {
    testContext.restoreAll()
    stores = testContext.createStores()
    stores.userStore.setUser({
      name: 'DH',
      email: 'dh@example.com',
      active: true,
      roles: []
    })
    setRouterPathname('/dashboard')
  })

  function setRouterPathname(pathname: string) {
    stores.rootStore.environment.router.state.location.pathname = pathname
  }

  function renderMainNavigation() {
    return render(
      <ContextStores.Provider value={stores.rootStore}>
        <RouterContextProvider router={stores.rootStore.environment.router}>
          <MainNavigation />
        </RouterContextProvider>
      </ContextStores.Provider>
    )
  }

  it('renders the organization picker on regular authenticated pages', () => {
    renderMainNavigation()

    expect(
      screen.getByTestId(
        TestSelectors.webapp.OrganizationPickerSelectors.wrapper
      )
    ).toBeInTheDocument()
  })

  it('does not render the navigation header on the Entra test result popup page', () => {
    setRouterPathname('/entra/test-result')

    renderMainNavigation()

    expect(screen.queryByTestId('header--container')).not.toBeInTheDocument()
    expect(
      screen.queryByTestId(
        TestSelectors.webapp.OrganizationPickerSelectors.wrapper
      )
    ).not.toBeInTheDocument()
    expect(
      screen.queryByRole('button', { name: 'Menu' })
    ).not.toBeInTheDocument()
  })
})
