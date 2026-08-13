import { CircleAlert } from 'lucide-react'
import { action } from 'mobx'
import { observer } from 'mobx-react-lite'
import { Button, Heading, Paragraph } from '@/service-design-system'
import { ContactSupportButton } from '@/src-onboarding/components/atoms/ContactSupportButton'
import { OnboardingCard } from '@/src-onboarding/components/atoms/OnboardingCard'
import {
  OnboardingActionRow,
  OnboardingCardBody,
  OnboardingStatusPanel,
  OnboardingTextStack
} from '@/src-onboarding/components/atoms/OnboardingContent'
import { StoreErrorMessage } from '@/src-onboarding/components/atoms/StoreErrorMessage'
import { handleRetryInitializationClick } from '@/src-onboarding/components/pages/datastore-initialization/handlers'
import { useStores } from '@/src-onboarding/hooks/useStores'

/**
 * Shown when initialization failed — either the /apply request errored or
 * the bootstrap process ended with an error.
 * Guides the user to retry, fix ES credentials, or contact support.
 */
export const DatastoreInitializationApplyError = observer(() => {
  const { datastoreStore, productSetupStore } = useStores()

  const handleBackToEsClick = action(() => {
    datastoreStore.rootStore.navigate('/configure-elastic-search')
  })

  return (
    <OnboardingCard>
      <OnboardingCardBody gap="lg">
        <OnboardingTextStack>
          <Heading level={2} variant="h4">
            Initialization
          </Heading>
        </OnboardingTextStack>

        <OnboardingStatusPanel>
          <CircleAlert className="h-12 w-12 text-destructive" />
          <OnboardingTextStack>
            <Heading level={3} variant="h5">
              Initialization failed
            </Heading>
            <Paragraph variant="body">
              {productSetupStore.isSaasManaged
                ? 'An unexpected error occurred. Please try again or contact Ailevate support for assistance.'
                : 'Initialization could not complete. Verify your ElasticSearch credentials and try again.'}
            </Paragraph>
          </OnboardingTextStack>
        </OnboardingStatusPanel>

        <StoreErrorMessage flag={datastoreStore.applyBootstrapFlags} />

        <OnboardingActionRow>
          <Button onClick={handleRetryInitializationClick(datastoreStore)}>
            Retry initialization
          </Button>
          {productSetupStore.isSaasManaged ? (
            <ContactSupportButton />
          ) : (
            <Button variant="outline" onClick={handleBackToEsClick}>
              Back to ElasticSearch credentials
            </Button>
          )}
        </OnboardingActionRow>
      </OnboardingCardBody>
    </OnboardingCard>
  )
})
