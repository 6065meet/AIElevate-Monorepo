import { useEffect, useRef, useState } from 'react'
import AuthCode, { type AuthCodeRef } from 'react-auth-code-input'
import { TestSelectors } from '@/library-common-resources/testing'
import { Button, ErrorMessage } from '@/service-design-system'
import { useTypedI18n } from '@/src/hooks/useTypedI18n'
import { Endpoint, getApiUrl } from '@/src/types/endpoints'
import { focusOnFirstInvalidControl } from '@/src/utils/focusFieldValidation'
import type { InputFormProps } from './MagicLinkEmailInputForm'

const codeRegex = /^\d{6}$/

/**
 * Collects the 6-digit magic-link code and triggers verification.
 */
export default function MagicLinkCodeInputForm({
  onBack,
  onLoadingChange,
  onExpiredToken,
  email,
  isDisabled
}: InputFormProps) {
  const { t } = useTypedI18n()
  const AuthInputRef = useRef<AuthCodeRef>(null)
  const [code, setCode] = useState('')
  const [validationError, setValidationError] = useState('')
  const [serverError, setServerError] = useState('')
  const [shouldVerify, setShouldVerify] = useState(false)
  const [isLoading, setIsLoading] = useState(false)
  const displayError = serverError || validationError

  // Handle middleware login error
  useEffect(() => {
    const errorParam = new URLSearchParams(window.location.search).get('error')
    if (errorParam === 'email_invalid_code') {
      setValidationError(
        t('routes.login.form.magicLinkEmail.codeInputForm.validationError')
      )
    }
  }, [])

  const handleOnChange = (value: string) => {
    setCode(value)
    // Clear error only when starting to type new code (not when clearing)
    if (value.length === 1) {
      setValidationError('')
      setServerError('')
    }
    if (value.length === 6 && codeRegex.test(value)) {
      setShouldVerify(true)
      setIsLoading(true)
      onLoadingChange?.(true)
      window.location.href = getApiUrl(Endpoint.MAGIC_LINK_VERIFY, {
        token: value
      })
    }
  }

  // Reset verification state when code changes
  useEffect(() => {
    if (code.length !== 6) {
      setShouldVerify(false)
    }
  }, [code])

  const clearValidationErrors = () => {
    setValidationError('')
  }
  const validate = (): boolean => {
    clearValidationErrors()
    const isValid = Boolean(code && codeRegex.test(code))
    if (!isValid) {
      setValidationError(
        t('routes.login.form.magicLinkEmail.codeInputForm.validationError')
      )
      AuthInputRef.current?.clear()
      setCode('')
      setTimeout(focusOnFirstInvalidControl, 100)
      return false
    }
    return isValid
  }

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    const isValid = validate()
    if (isValid) {
      setShouldVerify(true)
    }
  }

  return (
    <div
      className="flex flex-col gap-1"
      data-testid={
        TestSelectors.webapp.MagicLinkCodeInputFormSelectors.container
      }
    >
      <p
        className="text-center"
        data-testid={
          TestSelectors.webapp.MagicLinkCodeInputFormSelectors.descriptionAbove
        }
      >
        {t('routes.login.form.magicLinkEmail.codeInputForm.descriptionAbove')}
      </p>
      <p
        className="text-center font-bold"
        data-testid={
          TestSelectors.webapp.MagicLinkCodeInputFormSelectors.emailDisplay
        }
      >
        {email}
      </p>
      <p
        className="text-center"
        data-testid={
          TestSelectors.webapp.MagicLinkCodeInputFormSelectors.descriptionBelow
        }
      >
        {t('routes.login.form.magicLinkEmail.codeInputForm.descriptionBelow')}
      </p>
      <form
        onSubmit={handleSubmit}
        className="flex flex-col gap-4"
        noValidate
        data-testid={TestSelectors.webapp.MagicLinkCodeInputFormSelectors.form}
      >
        <div
          className="flex flex-col gap-2 mt-8"
          data-testid={
            TestSelectors.webapp.MagicLinkCodeInputFormSelectors
              .codeInputContainer
          }
        >
          <div
            className="flex justify-between w-full max-w-md mx-auto"
            data-testid={
              TestSelectors.webapp.MagicLinkCodeInputFormSelectors
                .codeInputWrapper
            }
          >
            <AuthCode
              autoFocus
              length={6}
              allowedCharacters="numeric"
              containerClassName="flex w-full justify-between"
              inputClassName="w-[52px] h-14 border-2 rounded-md text-center text-3xl font-bold border-gray-300 dark:border-gray-500 focus:border-primary focus:outline-none bg-transparent"
              disabled={isDisabled || isLoading}
              onChange={handleOnChange}
              ref={AuthInputRef}
            />
          </div>
          <ErrorMessage
            isInvalid={!!displayError}
            data-testid={
              TestSelectors.webapp.MagicLinkCodeInputFormSelectors.errorMessage
            }
          >
            {displayError}
          </ErrorMessage>
        </div>

        <Button
          type="submit"
          isDisabled={isDisabled || !code || isLoading}
          aria-label={t(
            'routes.login.form.magicLinkEmail.codeInputForm.button'
          )}
          testIdKey={
            TestSelectors.webapp.MagicLinkCodeInputFormSelectors.submitButtonKey
          }
        >
          {t('routes.login.form.magicLinkEmail.codeInputForm.button')}
        </Button>

        <Button
          type="button"
          variant="ghost"
          className="mt-5"
          onClick={onBack}
          aria-label={t('routes.login.form.magicLinkEmail.return')}
          isDisabled={isLoading}
          testIdKey={
            TestSelectors.webapp.MagicLinkCodeInputFormSelectors.backButtonKey
          }
        >
          {t('routes.login.form.magicLinkEmail.return')}
        </Button>
      </form>
    </div>
  )
}
