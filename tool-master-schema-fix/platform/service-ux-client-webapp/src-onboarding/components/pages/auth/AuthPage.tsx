import { observer } from 'mobx-react-lite'
import { Section } from '@/src-onboarding/components/atoms/Section'
import { authPanelClass } from '@/src-onboarding/components/layout/OnboardingLayout.styles'
import { useStores } from '@/src-onboarding/hooks/useStores'
import { AuthPageAuthenticated } from './components/AuthPageAuthenticated'
import { AuthPageUnauthenticated } from './components/AuthPageUnauthenticated'

/**
 * Auth page entry point.
 * Delegates to the appropriate sub-page based on authentication state.
 */
export const AuthPage = observer(() => {
  const { authStore } = useStores()

  return (
    <Section className={authPanelClass()}>
      {authStore.isAuthenticated ? (
        <AuthPageAuthenticated />
      ) : (
        <AuthPageUnauthenticated />
      )}
    </Section>
  )
})
