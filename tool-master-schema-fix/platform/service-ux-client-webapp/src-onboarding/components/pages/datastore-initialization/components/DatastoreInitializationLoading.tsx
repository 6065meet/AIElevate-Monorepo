import { observer } from 'mobx-react-lite'
import { Heading, Paragraph } from '@/service-design-system'
import { LoaderContainer } from '@/src-onboarding/components/atoms/LoaderContainer'
import {
  OnboardingCardBody,
  OnboardingStatusPanel,
  OnboardingTextStack
} from '@/src-onboarding/components/atoms/OnboardingContent'

/**
 * Shown while the bootstrap request is being applied to the backend.
 * Displays a spinning indicator with status text.
 */
export const DatastoreInitializationLoading = observer(() => {
  return (
    <OnboardingCardBody gap="lg">
      <OnboardingTextStack>
        <Heading level={2} variant="h4">
          Initialization
        </Heading>
      </OnboardingTextStack>

      <OnboardingStatusPanel>
        <OnboardingTextStack>
          <Heading level={3} variant="h5">
            Applying configuration
          </Heading>
          <Paragraph variant="body">
            Setting up your datastore. This may take a few minutes.
          </Paragraph>
        </OnboardingTextStack>
        <LoaderContainer
          name="DatastoreInit-indefinite"
          isLoading
          loadingMinHeightClassName="min-h-[180px]"
        />
      </OnboardingStatusPanel>
    </OnboardingCardBody>
  )
})
