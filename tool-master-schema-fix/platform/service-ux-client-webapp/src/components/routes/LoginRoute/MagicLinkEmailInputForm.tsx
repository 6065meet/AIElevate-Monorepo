import { useState } from 'react'
import { TestSelectors } from '@/library-common-resources/testing'
import { Button, TextField } from '@/service-design-system'
import { useTypedI18n } from '@/src/hooks/useTypedI18n'
import { convertErrorToTranslationKey } from '@/src/libs/helpers/strings'
import { isValidEmail } from '@/src/libs/helpers/validateEmail'
import { usePostMagicLinkEmailMutation } from '@/src/queries/usePostMagicLinkEmailQuery'
import { focusOnFirstInvalidControl } from '@/src/utils/focusFieldValidation'

export interface InputFormProps {
  onBack: () => void
  onSubmit?: (payload: string) => void
  onLoadingChange?: (isLoading: boolean) => void
  onExpiredToken?: () => void
  email?: string
  isDisabled?: boolean
}

/**
 * Captures user email for magic-link authentication and handles
 * client/server validation before moving to the next step.
 */
export default function MagicLinkEmailInputForm({
  onBack,
  onSubmit,
  onLoadingChange,
  onExpiredToken,
  isDisabled
}: InputFormProps) {
  const { t, tUnsafe, i18n } = useTypedI18n()
  const [email, setEmail] = useState('')
  const [validationError, setValidationError] = useState('')
  const [serverError, setServerError] = useState('')
  const magicLinkMutation = usePostMagicLinkEmailMutation()

  const displayError = serverError || validationError

  const clearValidationErrors = () => {
    setValidationError('')
  }
  const validate = (): boolean => {
    clearValidationErrors()
    if (!isValidEmail(email)) {
      setValidationError(
        t('routes.login.form.magicLinkEmail.emailInputForm.validationError')
      )
      setTimeout(focusOnFirstInvalidControl, 100)
      return false
    }
    return true
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setServerError('')

    if (!validate()) {
      return
    }
    const serverErrorKey =
      'routes.login.form.magicLinkEmail.emailInputForm.serverError' as const
    const serverErrorGenericKey = `${serverErrorKey}.unknown` as const

    onLoadingChange?.(true)

    try {
      const result = await magicLinkMutation.mutateAsync({ email })

      if (!result?.success) {
        const errorOrMessage = result?.error || result?.message
        const sanitizedErrorOrMessage =
          convertErrorToTranslationKey(errorOrMessage)
        const errorMessage =
          errorOrMessage &&
          i18n.exists(`${serverErrorKey}.${sanitizedErrorOrMessage}`)
            ? tUnsafe(`${serverErrorKey}.${sanitizedErrorOrMessage}`)
            : t(serverErrorGenericKey)
        setServerError(errorMessage)
        setTimeout(() => {
          focusOnFirstInvalidControl()
        }, 100)
        return
      }

      sessionStorage.setItem('loginEmail', email) // persist email in case there are login errors after redirect
      onSubmit?.(email)
    } catch (error: unknown) {
      console.error('Form submission failed:', error)
      // Check for status field first (for specific error statuses like onboarding_in_progress)
      // Kept assertion: the caught error is untyped (axios-style API error);
      // the cast is a structural probe whose fields are all optional and only
      // read through optional chaining, so an unexpected shape degrades to
      // undefined instead of throwing. A zod parse here would add runtime
      // behavior for no benefit.
      const errorResponse =
        error && typeof error === 'object' && 'response' in error
          ? (error.response as {
              data?: {
                status?: string
                meta?: Record<string, string | number>
                error?: string
                message?: string
              }
            })
          : undefined
      const errorStatus = errorResponse?.data?.status
      const errorMeta = errorResponse?.data?.meta || {}
      const errorOrMessage =
        errorStatus ||
        errorResponse?.data?.error ||
        errorResponse?.data?.message

      const sanitizedErrorOrMessage = errorOrMessage
        ? convertErrorToTranslationKey(errorOrMessage)
        : undefined
      const errorMessage =
        errorOrMessage &&
        sanitizedErrorOrMessage &&
        i18n.exists(`${serverErrorKey}.${sanitizedErrorOrMessage}`)
          ? tUnsafe(`${serverErrorKey}.${sanitizedErrorOrMessage}`, errorMeta)
          : t(serverErrorGenericKey)
      setServerError(errorMessage)
      setTimeout(() => {
        focusOnFirstInvalidControl()
      }, 100)
    } finally {
      onLoadingChange?.(false)
    }
  }

  const handleEmailChange = (value: string) => {
    setEmail(value)
    setServerError('') // Clear server error when user types
    if (validationError && isValidEmail(value)) {
      setValidationError('')
    }
  }

  return (
    <div
      className="flex flex-col gap-6"
      data-testid={
        TestSelectors.webapp.MagicLinkEmailInputFormSelectors.container
      }
    >
      <p
        className="text-center"
        data-testid={
          TestSelectors.webapp.MagicLinkEmailInputFormSelectors.description
        }
      >
        {t('routes.login.form.magicLinkEmail.emailInputForm.description')}
      </p>

      <form
        onSubmit={handleSubmit}
        className="flex flex-col gap-4 -mt-2"
        noValidate
        data-testid={TestSelectors.webapp.MagicLinkEmailInputFormSelectors.form}
      >
        <TextField
          type="text"
          value={email}
          onChange={handleEmailChange}
          placeholder={t(
            'routes.login.form.magicLinkEmail.emailInputForm.input'
          )}
          isRequired
          isInvalid={!!displayError}
          aria-label={t(
            'routes.login.form.magicLinkEmail.emailInputForm.input'
          )}
          autoFocus
          isDisabled={isDisabled}
          errorMessage={displayError}
          testIdKey={
            TestSelectors.webapp.MagicLinkEmailInputFormSelectors.emailFieldKey
          }
        />

        <Button
          type="submit"
          isDisabled={!email || isDisabled}
          aria-label={t('routes.login.form.submit.email.ariaLabel')}
          testIdKey={
            TestSelectors.webapp.MagicLinkEmailInputFormSelectors
              .submitButtonKey
          }
        >
          {t('routes.login.form.magicLinkEmail.emailInputForm.button')}
        </Button>

        <Button
          type="button"
          variant="ghost"
          className="mt-5"
          onClick={onBack}
          aria-label={t(
            'routes.login.form.magicLinkEmail.emailInputForm.return'
          )}
          testIdKey={
            TestSelectors.webapp.MagicLinkEmailInputFormSelectors.backButtonKey
          }
        >
          {t('routes.login.form.magicLinkEmail.emailInputForm.return')}
        </Button>
      </form>
    </div>
  )
}
