import { CheckCircle2 } from 'lucide-react'
import { observer } from 'mobx-react-lite'
import { Button, Heading, Paragraph } from '@/service-design-system'
import { OnboardingCard } from '@/src-onboarding/components/atoms/OnboardingCard'
import {
  OnboardingActionRow,
  OnboardingCardBody,
  OnboardingStatusPanel,
  OnboardingTextStack
} from '@/src-onboarding/components/atoms/OnboardingContent'
import { handleRetryInitializationClick } from '@/src-onboarding/components/pages/datastore-initialization/handlers'
import { useStores } from '@/src-onboarding/hooks/useStores'

/**
 * Shown when bootstrap has not been started yet.
 * Prompts the user to trigger initialization.
 */
export const DatastoreInitializationNotStarted = observer(() => {
  const { datastoreStore } = useStores()

  return (
    <OnboardingCard>
      <OnboardingCardBody gap="lg">
        <OnboardingTextStack>
          <Heading level={2} variant="h4">
            Initialization
          </Heading>
        </OnboardingTextStack>

        <OnboardingStatusPanel>
          <CheckCircle2 className="h-12 w-12 text-foreground" />

          <OnboardingTextStack>
            <Heading level={3} variant="h5">
              Ready to start
            </Heading>

            <Paragraph variant="body">
              Setup has not been started yet. Click the button below to begin.
            </Paragraph>
          </OnboardingTextStack>

          <OnboardingActionRow>
            <Button onClick={handleRetryInitializationClick(datastoreStore)}>
              Start initialization
            </Button>
          </OnboardingActionRow>
        </OnboardingStatusPanel>
      </OnboardingCardBody>
    </OnboardingCard>
  )
})
