import { observer } from 'mobx-react-lite'
import { Button, TextField } from '@/service-design-system'
import { ContainerFlex } from '@/src-onboarding/components/atoms/ContainerFlex'
import { OnboardingActionRow } from '@/src-onboarding/components/atoms/OnboardingContent'
import { useStores } from '@/src-onboarding/hooks/useStores'
import { handleSaveEmailClick } from '../handlers'

/**
 * First-time onboarding step for configuring initial admin email.
 */
export const AuthInitialAdminUserStep = observer(() => {
  const { productSetupStore } = useStores()

  const email = productSetupStore.formStore.getValue('email')
  const confirmEmail = productSetupStore.formStore.getValue('confirmEmail')

  const emailError = productSetupStore.formStore.getError('email')
  const confirmEmailError = productSetupStore.formStore.getError('confirmEmail')

  return (
    <ContainerFlex direction="col" gap="md">
      <TextField
        label="Admin email"
        value={email || ''}
        onChange={value => {
          productSetupStore.formStore.setValue('email', value)
          productSetupStore.formStore.clearErrors()
        }}
        placeholder="admin@company.com"
        isInvalid={Boolean(emailError)}
        errorMessage={emailError ?? ''}
      />

      <TextField
        label="Confirm admin email"
        value={confirmEmail || ''}
        onChange={value => {
          productSetupStore.formStore.setValue('confirmEmail', value)
          productSetupStore.formStore.clearErrors()
        }}
        placeholder="admin@company.com"
        isInvalid={Boolean(confirmEmailError)}
        errorMessage={confirmEmailError ?? ''}
      />

      <OnboardingActionRow paddingTop="sm">
        <Button onClick={handleSaveEmailClick(productSetupStore)}>
          Save email and continue
        </Button>
      </OnboardingActionRow>
    </ContainerFlex>
  )
})
