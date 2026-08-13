import { observer } from 'mobx-react-lite'
import {
  CardContent,
  Heading,
  LoadingSpinner,
  Paragraph
} from '@/service-design-system'
import { OnboardingCard } from '@/src-onboarding/components/atoms/OnboardingCard'
import { Section } from '@/src-onboarding/components/atoms/Section'
import {
  statusCardContentRowClass,
  statusMessageBlockClass,
  statusPanelClass
} from '@/src-onboarding/components/layout/OnboardingLayout.styles'
import { OnboardingPage } from '@/src-onboarding/components/layout/OnboardingPage'
import { useStores } from '@/src-onboarding/hooks/useStores'
import { useLoader } from '../../../hooks/useLoader'
import { handleLoginReturnPageLoad } from './handlers'

/**
 * Route callback that validates onboarding session before entering the wizard.
 */
export const LoginReturnPage = observer(() => {
  const { authStore, productSetupStore } = useStores()
  const subtitle =
    'Validating your session and routing you to the correct step.'

  useLoader({
    onLoad: handleLoginReturnPageLoad(authStore, productSetupStore)
  })

  return (
    <OnboardingPage title="Returning to onboarding">
      <Section className={statusPanelClass()}>
        <OnboardingCard>
          <CardContent className={statusCardContentRowClass()}>
            <LoadingSpinner width="2rem" />
            <div className={statusMessageBlockClass()}>
              <Heading level={2} variant="h5">
                Verifying your session
              </Heading>
              <Paragraph variant="body">{subtitle}</Paragraph>
              <Paragraph variant="body">
                Redirecting you to onboarding...
              </Paragraph>
            </div>
          </CardContent>
        </OnboardingCard>
      </Section>
    </OnboardingPage>
  )
})
