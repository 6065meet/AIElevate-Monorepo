import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { beforeEach, describe, expect, it } from 'vitest'
import { createFixture } from '@/library-common-resources/testing/utils'
import { LoginDomain } from '@/library-common-resources/validators/domains/Login'
import ContextStores from '@/src/contexts/ContextStores'
import { createTestContext } from '@/src/test/createTestContext'
import LoginRouteDialogContent from './LoginRouteDialogContent'

describe('LoginRouteDialogContent', () => {
  const testContext = createTestContext()

  beforeEach(() => {
    testContext.restoreAll()
    localStorage.clear()
  })

  it('selects the SAML method ID from the SAML login button', async () => {
    const stores = testContext.createStores()
    const samlMethod = {
      ...createFixture(LoginDomain.validators.LoginMethodSchema),
      id: 'saml',
      name: 'SAML',
      active: true
    } satisfies LoginDomain.LoginMethod
    let selectedMethod: LoginDomain.AuthenticationMethodId | undefined

    async function selectMethod(
      methodId: LoginDomain.AuthenticationMethodId
    ): Promise<void> {
      selectedMethod = methodId
    }

    render(
      <ContextStores.Provider value={stores.rootStore}>
        <LoginRouteDialogContent
          showCodeExpired={false}
          showCheckEmail={false}
          showEmailForm={false}
          submittedEmail=""
          isLoadingSomething={false}
          isLoadingLoginMethods={false}
          showLoginRouteAlert={false}
          enabledMethods={[samlMethod]}
          alertContent={null}
          onBackToMethods={() => {}}
          onExpiredToken={() => {}}
          onEmailSubmit={() => {}}
          onShowEmailFormChange={() => {}}
          onLoadingChange={() => {}}
          onLoginMethodClick={selectMethod}
        />
      </ContextStores.Provider>
    )

    fireEvent.click(screen.getByRole('button', { name: 'Login with SAML' }))

    await waitFor(() => {
      expect(selectedMethod).toBe('saml')
    })
  })
})
