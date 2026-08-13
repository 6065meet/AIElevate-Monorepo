import { action } from 'mobx'
import { observer } from 'mobx-react-lite'
import { Button, Heading, Paragraph } from '@/service-design-system'

import { OnboardingCard } from '@/src-onboarding/components/atoms/OnboardingCard'
import { OnboardingCardContent } from '@/src-onboarding/components/atoms/OnboardingCardContent'
import { useStores } from '@/src-onboarding/hooks/useStores'

/**
 * Shown on the auth page when the user is already authenticated.
 * Offers a shortcut to skip authentication and go directly to the next step.
 */
export const AuthPageAuthenticated = observer(() => {
  const { authStore, productSetupStore } = useStores()

  const handleClick = action(() => {
    authStore.rootStore.navigate(productSetupStore.getNextStepAfterAuth())
  })

  return (
    <OnboardingCard>
      <OnboardingCardContent
        title={
          <Heading level={2} variant="h4">
            Welcome to Revenue Recovery onboarding
          </Heading>
        }
      >
        <Paragraph variant="body">You are already authenticated.</Paragraph>

        <div className="self-start">
          <Button onClick={handleClick}>
            {productSetupStore.isSaasManaged
              ? 'Continue to initialization'
              : 'Continue to ElasticSearch configuration'}
          </Button>
        </div>
      </OnboardingCardContent>
    </OnboardingCard>
  )
})
