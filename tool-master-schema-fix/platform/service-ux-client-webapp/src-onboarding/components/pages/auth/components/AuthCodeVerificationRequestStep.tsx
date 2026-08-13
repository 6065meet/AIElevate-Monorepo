import { observer } from 'mobx-react-lite'
import { Button, Paragraph } from '@/service-design-system'
import { ContainerFlex } from '@/src-onboarding/components/atoms/ContainerFlex'
import { useStores } from '@/src-onboarding/hooks/useStores'
import { handleSendMagicLinkClick } from '../handlers'

/**
 * Authentication step for requesting a verification code.
 */
export const AuthCodeVerificationRequestStep = observer(() => {
  const { productSetupStore, authStore } = useStores()

  return (
    <ContainerFlex direction="col" gap="md">
      <Paragraph variant="body" weight="medium">
        {productSetupStore.maskedProductSetupAdminEmail}
      </Paragraph>

      <ContainerFlex>
        <Button
          onClick={handleSendMagicLinkClick(authStore)}
          isDisabled={authStore.sendMagicLinkFlags.isLoading}
        >
          {authStore.sendMagicLinkFlags.isLoading
            ? 'Sending code...'
            : 'Continue'}
        </Button>
      </ContainerFlex>
    </ContainerFlex>
  )
})
