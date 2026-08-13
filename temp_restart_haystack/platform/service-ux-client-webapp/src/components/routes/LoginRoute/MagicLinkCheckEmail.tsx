import { MailIcon } from 'lucide-react'
import { useEffect, useState } from 'react'
import { TestSelectors } from '@/library-common-resources/testing'
import { Button } from '@/service-design-system'
import { useTypedI18n } from '@/src/hooks/useTypedI18n'
import MagicLinkCodeInputForm from './MagicLinkCodeInputForm'
import type { InputFormProps } from './MagicLinkEmailInputForm'

/**
 * Shows the "check your email" step for magic-link login,
 * and optionally switches to manual code entry.
 */
export default function MagicLinkCheckEmail({
  onBack,
  email,
  onLoadingChange,
  onExpiredToken,
  isDisabled
}: InputFormProps) {
  const { t } = useTypedI18n()
  const [showCodeInputForm, setShowCodeInputForm] = useState(false)

  // handle middleware login error
  useEffect(() => {
    const errorParam = new URLSearchParams(window.location.search).get('error')
    if (errorParam === 'email_invalid_code') {
      setShowCodeInputForm(true)
    }
  }, [])

  return (
    <div
      className="flex flex-col gap-1"
      data-testid={TestSelectors.webapp.MagicLinkCheckEmailSelectors.container}
    >
      <div
        className="flex justify-center"
        data-testid={TestSelectors.webapp.MagicLinkCheckEmailSelectors.icon}
      >
        <MailIcon size="40" />
      </div>
      <h1
        className="text-3xl font-bold text-center mt-2 mb-10"
        data-testid={TestSelectors.webapp.MagicLinkCheckEmailSelectors.title}
      >
        {t('routes.login.form.magicLinkEmail.checkEmail.title')}
      </h1>
      {showCodeInputForm ? (
        <MagicLinkCodeInputForm
          onBack={onBack}
          email={email}
          onLoadingChange={onLoadingChange}
          onExpiredToken={onExpiredToken}
          isDisabled={isDisabled}
        />
      ) : (
        <>
          <p
            className="text-center"
            data-testid={
              TestSelectors.webapp.MagicLinkCheckEmailSelectors.descriptionAbove
            }
          >
            {t('routes.login.form.magicLinkEmail.checkEmail.descriptionAbove')}
          </p>
          <p
            className="text-center font-bold"
            data-testid={
              TestSelectors.webapp.MagicLinkCheckEmailSelectors.emailDisplay
            }
          >
            {email}
          </p>
          <p
            className="text-center"
            data-testid={
              TestSelectors.webapp.MagicLinkCheckEmailSelectors.descriptionBelow
            }
          >
            {t('routes.login.form.magicLinkEmail.checkEmail.descriptionBelow')}
          </p>
          <hr
            className="mt-10 dark:border-[#7E7E7E] border-[#B0B0B0]"
            data-testid={
              TestSelectors.webapp.MagicLinkCheckEmailSelectors.divider
            }
          />
          <div className="mt-6 flex flex-col gap-2">
            <Button
              variant="ghost"
              onClick={() => setShowCodeInputForm(true)}
              isDisabled={isDisabled}
              testIdKey={
                TestSelectors.webapp.MagicLinkCheckEmailSelectors
                  .manualEntryButtonKey
              }
            >
              {t('routes.login.form.magicLinkEmail.checkEmail.manual')}
            </Button>
            <Button
              variant="ghost"
              onClick={onBack}
              testIdKey={
                TestSelectors.webapp.MagicLinkCheckEmailSelectors.backButtonKey
              }
            >
              {t('routes.login.form.magicLinkEmail.return')}
            </Button>
          </div>
        </>
      )}
    </div>
  )
}
