import { observer } from 'mobx-react-lite'
import { Heading, Paragraph } from '@/service-design-system'
import { ContactSupportLink } from '@/src-onboarding/components/atoms/ContactSupportLink'
import { LoaderContainer } from '@/src-onboarding/components/atoms/LoaderContainer'
import { OnboardingCard } from '@/src-onboarding/components/atoms/OnboardingCard'
import { OnboardingCardContent } from '@/src-onboarding/components/atoms/OnboardingCardContent'
import { useStores } from '@/src-onboarding/hooks/useStores'
import { AuthRequestStep } from './AuthRequestStep'

/**
 * Auth page shown to unauthenticated users.
 * Presents onboarding context and the authentication form.
 */
export const AuthPageUnauthenticated = observer(() => {
  const { authStore, productSetupStore } = useStores()

  return (
    <OnboardingCard>
      <LoaderContainer
        name="AuthPage"
        flags={[authStore.fetchUserProfileFlags]}
      >
        <OnboardingCardContent
          title={
            <Heading level={2} variant="h4">
              Welcome to Revenue Recovery onboarding
            </Heading>
          }
          footer={
            <Paragraph variant="caption">
              If you cannot access the configured admin mailbox,{' '}
              <ContactSupportLink />.
            </Paragraph>
          }
        >
          <Paragraph variant="body">
            This onboarding flow connects Revenue Recovery to your ElasticSearch
            cluster.
          </Paragraph>

          <Paragraph variant="body">
            If this is your first setup, you will configure the connection,
            initialize the product, and continue to Revenue Recovery.
          </Paragraph>

          <Paragraph variant="body">
            If you are returning to onboarding, Revenue Recovery may have lost
            access to ElasticSearch. This can happen after a change to your
            cluster settings, credentials, or network configuration. You will be
            guided through the steps needed to restore the connection before
            continuing to Revenue Recovery.
          </Paragraph>

          {productSetupStore.productSetupConfig?.admin_email ? (
            <Paragraph variant="body">
              To continue, we will verify your identity by sending a one-time
              code to the administrator email configured for this environment.
            </Paragraph>
          ) : (
            <Paragraph variant="body">
              To continue, provide the administrator email that will be used to
              complete onboarding for this environment.{' '}
              <strong>
                This email must be able to receive messages and cannot be
                changed later.
              </strong>
            </Paragraph>
          )}

          <AuthRequestStep />
        </OnboardingCardContent>
      </LoaderContainer>
    </OnboardingCard>
  )
})
