import { CheckCircle2 } from 'lucide-react'
import { observer } from 'mobx-react-lite'
import { useEffect, useState } from 'react'
import { Button, Paragraph, TextField } from '@/service-design-system'
import {
  OnboardingActionRow,
  OnboardingFormStack
} from '@/src-onboarding/components/atoms/OnboardingContent'
import { useStores } from '@/src-onboarding/hooks/useStores'
import {
  handleAuthCodeSubmit,
  handleCodeChange,
  handleSendMagicLinkClick
} from '../handlers'

/**
 * Second authentication step: enter and verify magic-link code.
 */
export const AuthCodeStep = observer(() => {
  const { authStore, productSetupStore } = useStores()
  const [isResendMessageVisible, setIsResendMessageVisible] = useState(false)
  const [resendMessageCycle, setResendMessageCycle] = useState(0)

  // Auto-hide the "code sent" message after 15 seconds
  useEffect(() => {
    if (!isResendMessageVisible) {
      return
    }

    const timeoutId = window.setTimeout(() => {
      setIsResendMessageVisible(false)
    }, 15000)

    return () => {
      window.clearTimeout(timeoutId)
    }
  }, [resendMessageCycle])

  const onSendNewCodeClick = (): void => {
    handleSendMagicLinkClick(authStore)()
    setIsResendMessageVisible(true)
    setResendMessageCycle(current => current + 1)
  }

  return (
    <OnboardingFormStack
      onSubmit={handleAuthCodeSubmit(authStore, productSetupStore)}
      noValidate
    >
      <Paragraph variant="body">
        Enter the 6-digit code sent to{' '}
        {productSetupStore.maskedProductSetupAdminEmail}.
      </Paragraph>

      <TextField
        label="Verification code"
        value={authStore.formStore.getValue('code')}
        onChange={handleCodeChange(authStore)}
        placeholder="6-digit code"
        isDisabled={authStore.verifyCodeVerificationFlags.isLoading}
      />

      {authStore.verifyCodeVerificationFlags.isError && (
        <Paragraph variant="body" tone="error">
          {authStore.verifyCodeVerificationFlags.errorMessage}
        </Paragraph>
      )}

      <OnboardingActionRow>
        <Button
          type="button"
          variant="outline"
          onClick={onSendNewCodeClick}
          isDisabled={authStore.sendMagicLinkFlags.isLoading}
        >
          Send a new code
        </Button>

        <Button
          type="submit"
          isDisabled={authStore.verifyCodeVerificationFlags.isLoading}
        >
          {authStore.verifyCodeVerificationFlags.isLoading
            ? 'Verifying...'
            : 'Verify code'}
        </Button>
      </OnboardingActionRow>

      {isResendMessageVisible && (
        <div className="flex items-center gap-2">
          <CheckCircle2 className="h-4 w-4 text-green-600" />
          <Paragraph variant="caption" tone="subtle">
            A new code has been sent to your email.
          </Paragraph>
        </div>
      )}
    </OnboardingFormStack>
  )
})
