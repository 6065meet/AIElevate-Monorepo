import { action } from 'mobx'
import type { AuthStore } from '@/src-onboarding/stores/AuthStore'
import type { ProductSetupStore } from '@/src-onboarding/stores/ProductSetupStore'

/**
 * Save the initial admin email configuration into the Keyvault.
 */
export const handleSaveEmailClick = (productSetupStore: ProductSetupStore) =>
  action(() => {
    const isValid = productSetupStore.validateAdminEmailForm()

    if (!isValid) {
      return
    }

    const email = productSetupStore.formStore.getValue('email')

    productSetupStore.saveAdminEmail(email).then(() => {
      // Refetch the admin email to verify it was persisted
      productSetupStore.fetchProductSetupAdminEmail()
    })
  })

/**
 * Request a magic-link verification code.
 */
export const handleSendMagicLinkClick = (authStore: AuthStore) =>
  action(() => {
    authStore.sendMagicLinkCode()
  })

/**
 * Submit the auth code form.
 */
export const handleAuthCodeSubmit = (
  authStore: AuthStore,
  productSetupStore: ProductSetupStore
) =>
  action((event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault()

    authStore.verifyCode().then(isVerified => {
      if (!isVerified) {
        return
      }

      authStore.clearVerificationCode()

      // Refresh profile so AuthGuard sees the authenticated state
      authStore.fetchUserProfile().then(() => {
        authStore.rootStore.navigate(productSetupStore.getNextStepAfterAuth())
      })
    })
  })

/**
 * Update the auth code input.
 */
export const handleCodeChange = (authStore: AuthStore) =>
  action((value: string) => {
    authStore.formStore.setValue('code', value)
  })
