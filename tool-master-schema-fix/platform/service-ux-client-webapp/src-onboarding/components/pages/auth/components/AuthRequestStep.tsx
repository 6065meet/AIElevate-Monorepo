import { observer } from 'mobx-react-lite'
import { useStores } from '@/src-onboarding/hooks/useStores'
import { AuthCodeStep } from './AuthCodeStep'
import { AuthCodeVerificationRequestStep } from './AuthCodeVerificationRequestStep'
import { AuthInitialAdminUserStep } from './AuthInitialAdminUserStep'

/**
 * First authentication step: request code to preconfigured admin email.
 */
export const AuthRequestStep = observer(() => {
  const { authStore, productSetupStore } = useStores()

  if (!productSetupStore.isProductSetupAdminUserDefined) {
    return <AuthInitialAdminUserStep />
  }

  if (authStore.isMagicLinkSent) {
    return <AuthCodeStep />
  }

  return <AuthCodeVerificationRequestStep />
})
