import { CheckCircle2 } from 'lucide-react'
import { observer } from 'mobx-react-lite'
import { Button, Heading, Paragraph } from '@/service-design-system'
import { ContainerFlex } from '@/src-onboarding/components/atoms/ContainerFlex'
import { OnboardingCard } from '@/src-onboarding/components/atoms/OnboardingCard'
import {
  OnboardingActionRow,
  OnboardingCardBody,
  OnboardingFactCard,
  OnboardingStatusPanel,
  OnboardingTextStack
} from '@/src-onboarding/components/atoms/OnboardingContent'
import { handleCompleteOnboardingClick } from '@/src-onboarding/components/pages/datastore-initialization/handlers'
import { useStores } from '@/src-onboarding/hooks/useStores'

/**
 * Shown when bootstrap completed successfully.
 * Displays fact cards with setup details and a button to navigate to the app.
 */
export const DatastoreInitializationSuccess = observer(() => {
  const { authStore, datastoreStore, productSetupStore } = useStores()
  const status = datastoreStore.productSetupStatus
  const onboardingEmail =
    productSetupStore.productSetupConfig?.admin_email ??
    authStore.profileResponse?.user.email

  return (
    <OnboardingCard>
      <OnboardingCardBody gap="lg">
        <OnboardingTextStack>
          <Heading level={2} variant="h4">
            Initialization
          </Heading>
        </OnboardingTextStack>

        <OnboardingStatusPanel>
          <CheckCircle2 className="h-12 w-12 text-green-600" />
          <OnboardingTextStack>
            <Heading level={3} variant="h5">
              Bootstrap complete
            </Heading>
            <Paragraph variant="body">
              Your product setup finished successfully.
            </Paragraph>
          </OnboardingTextStack>
        </OnboardingStatusPanel>

        <ContainerFlex direction="col" gap="md">
          <OnboardingFactCard>
            <Paragraph variant="caption" tone="muted">
              ElasticSearch connection
            </Paragraph>
            <Paragraph variant="body" weight="medium">
              {status?.elastic_connected ? 'Connected' : 'Not connected yet'}
            </Paragraph>
          </OnboardingFactCard>

          <OnboardingFactCard>
            <Paragraph variant="caption" tone="muted">
              Bootstrap status
            </Paragraph>
            <Paragraph variant="body" weight="medium">
              Complete
            </Paragraph>
          </OnboardingFactCard>

          {status?.egress_ip && (
            <OnboardingFactCard>
              <Paragraph variant="caption" tone="muted">
                IP of your platform
              </Paragraph>
              <Paragraph variant="body" weight="medium">
                {status.egress_ip}
              </Paragraph>
            </OnboardingFactCard>
          )}

          {!productSetupStore.isSaasManaged && status?.hosts.length ? (
            <OnboardingFactCard span="full">
              <Paragraph variant="caption" tone="muted">
                Configured hosts
              </Paragraph>
              <Paragraph variant="body" weight="medium">
                {status.hosts.join(', ')}
              </Paragraph>
            </OnboardingFactCard>
          ) : null}
        </ContainerFlex>

        <Paragraph variant="body">
          Onboarding is now complete. You will be logged out from onboarding,
          then you can sign in to Revenue Recovery with <b>{onboardingEmail}</b>
          .
        </Paragraph>

        <OnboardingActionRow>
          <Button onClick={handleCompleteOnboardingClick(authStore)}>
            Go to Revenue Recovery
          </Button>
        </OnboardingActionRow>
      </OnboardingCardBody>
    </OnboardingCard>
  )
})
