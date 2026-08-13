import { useQueryClient } from '@tanstack/react-query'
import { useNavigate } from '@tanstack/react-router'
import { useEffect, useState } from 'react'
import {
  AnimatedMorphingGradients,
  BasicFooter,
  Button,
  Dialog,
  Heading,
  TextField
} from '@/service-design-system'
import { useStores } from '@/src/hooks/useStores'
import { type UseTypedI18n, useTypedI18n } from '@/src/hooks/useTypedI18n'
import { isValidEmail } from '@/src/libs/helpers/validateEmail'
import { usePostInternalLoginMutation } from '@/src/queries/usePostInternalLoginQuery'
import LoginHeader from '@/theme/LoginHeader'

const INTERNAL_ENDPOINTS_FEATURE_FLAG_KEY =
  'permanent-ux-ai-12497-enable-internal-endpoints' as const

const ACCESS_CONTROL_BACKEND_ERRORS = new Set([
  'Forbidden (email domain)',
  'Forbidden (IP Address)'
])

function getBackendErrorCode(error: unknown): null | string {
  if (!error || typeof error !== 'object' || !('response' in error)) {
    return null
  }

  const response = error.response
  if (!response || typeof response !== 'object' || !('data' in response)) {
    return null
  }

  const data = response.data
  if (!data || typeof data !== 'object' || !('error' in data)) {
    return null
  }

  const backendError = data.error
  return typeof backendError === 'string' ? backendError : null
}

function isAccessControlBackendError(errorCode: null | string): boolean {
  if (!errorCode) {
    return false
  }

  return ACCESS_CONTROL_BACKEND_ERRORS.has(errorCode)
}

function getErrorMessage(t: UseTypedI18n['t'], error: unknown): string {
  const backendError = getBackendErrorCode(error)
  if (!backendError) {
    return t('routes.login.errors.unknown.message')
  }

  if (backendError === 'access_denied') {
    return t('routes.login.errors.access_denied.message')
  }

  if (backendError === 'invalid_email_format') {
    return t('routes.login.errors.invalid_email_format.message')
  }

  return t('routes.login.errors.unknown.message')
}

export default function InternalLoginRoute() {
  const navigate = useNavigate()
  const queryClient = useQueryClient()
  const { rbacStore } = useStores()
  const { t } = useTypedI18n()
  const [email, setEmail] = useState('')
  const [errorMessage, setErrorMessage] = useState('')
  const internalLoginMutation = usePostInternalLoginMutation()
  const isInternalEndpointsEnabled = rbacStore.isFeatureFlagEnabled(
    INTERNAL_ENDPOINTS_FEATURE_FLAG_KEY
  )

  useEffect(() => {
    if (!isInternalEndpointsEnabled) {
      navigate({ to: '/login', replace: true })
    }
  }, [isInternalEndpointsEnabled, navigate])

  if (!isInternalEndpointsEnabled) {
    return null
  }

  const isSubmitting = internalLoginMutation.isPending

  const handleSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    setErrorMessage('')

    if (!isValidEmail(email)) {
      setErrorMessage(t('routes.login.errors.invalid_email_format.message'))
      return
    }

    try {
      await internalLoginMutation.mutateAsync({ email })

      // Invalidate the cached profile so ReturnRoute fetches a fresh
      // authenticated response rather than the stale unauthenticated one.
      await queryClient.invalidateQueries({ queryKey: ['getUserProfile'] })

      navigate({
        to: '/login/return',
        replace: true
      })
    } catch (error) {
      const backendError = getBackendErrorCode(error)
      if (backendError && isAccessControlBackendError(backendError)) {
        window.location.href = `${'/login'}?error=${encodeURIComponent(backendError)}`
        return
      }

      setErrorMessage(getErrorMessage(t, error))
    }
  }

  return (
    <div className="w-screen h-screen">
      <AnimatedMorphingGradients applyTextStyles={false}>
        <Dialog
          className="w-[440px] text-sm p-10 border-none"
          isOpen
          isDismissable={false}
          closeButton={false}
          modal={false}
          aria-label={t('routes.login.dialog.ariaLabel')}
        >
          <div className="flex flex-col gap-8">
            <LoginHeader />

            <Heading level={2} variant="h4" className="text-center">
              {t('routes.internalLogin.title')}
            </Heading>

            <form
              className="flex flex-col gap-4"
              onSubmit={handleSubmit}
              noValidate
            >
              <TextField
                type="email"
                value={email}
                onChange={setEmail}
                isRequired
                autoFocus
                isDisabled={isSubmitting}
                placeholder={t(
                  'routes.login.form.magicLinkEmail.emailInputForm.input'
                )}
                aria-label={t(
                  'routes.login.form.magicLinkEmail.emailInputForm.input'
                )}
                isInvalid={!!errorMessage}
                errorMessage={errorMessage}
              />

              <Button
                type="submit"
                className="w-full"
                isDisabled={!email || isSubmitting}
              >
                {t('routes.login.form.magicLinkEmail.emailInputForm.button')}
              </Button>
            </form>
          </div>
        </Dialog>

        <BasicFooter
          className="fixed bottom-0 left-0 right-0 dark"
          isBackgroundTransparent
          left={t('common.copyright', {
            year: new Date().getFullYear().toString()
          })}
        />
      </AnimatedMorphingGradients>
    </div>
  )
}
