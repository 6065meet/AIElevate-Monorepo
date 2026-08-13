import { AlertCircleIcon } from 'lucide-react'
import { observer } from 'mobx-react-lite'
import { useEffect, useState } from 'react'
import { TestSelectors } from '@/library-common-resources/testing'
import { Button } from '@/service-design-system'
import { useTypedI18n } from '@/src/hooks/useTypedI18n'
import type { InputFormProps } from './MagicLinkEmailInputForm'

export enum expiredType {
  link = 'link',
  code = 'code'
}

/**
 * Displays the expired/invalid state for magic-link login
 * and guides the user back to restart the flow.
 */
export default observer(function MagicLinkCodeExpired({
  onBack
}: InputFormProps) {
  const { t } = useTypedI18n()
  const [type, setType] = useState<expiredType>(expiredType.code)

  useEffect(() => {
    const errorParam = new URLSearchParams(window.location.search).get('error')
    if (errorParam === 'email_expired_code') {
      setType(expiredType.code)
    } else if (errorParam === 'email_invalid_token') {
      setType(expiredType.link)
    }
  }, [])

  return (
    <div
      className="flex flex-col items-center gap-4"
      data-testid={TestSelectors.webapp.MagicLinkCodeExpiredSelectors.container}
    >
      <AlertCircleIcon
        size={40}
        data-testid={TestSelectors.webapp.MagicLinkCodeExpiredSelectors.icon}
      />

      <h1
        className="text-3xl font-bold text-center mt-2"
        data-testid={TestSelectors.webapp.MagicLinkCodeExpiredSelectors.title}
      >
        {t('routes.login.form.magicLinkEmail.codeExpired.title', {
          type: type.charAt(0).toUpperCase() + type.slice(1)
        })}
      </h1>

      <p
        className="my-4"
        data-testid={
          TestSelectors.webapp.MagicLinkCodeExpiredSelectors.description
        }
      >
        <span
          data-testid={
            TestSelectors.webapp.MagicLinkCodeExpiredSelectors.descriptionAbove
          }
        >
          {t('routes.login.form.magicLinkEmail.codeExpired.descriptionAbove', {
            type
          })}
        </span>
        <br />
        <span
          data-testid={
            TestSelectors.webapp.MagicLinkCodeExpiredSelectors.descriptionBelow
          }
        >
          {t('routes.login.form.magicLinkEmail.codeExpired.descriptionBelow', {
            type
          })}
        </span>
      </p>

      <Button
        variant="outline"
        onClick={onBack}
        testIdKey={
          TestSelectors.webapp.MagicLinkCodeExpiredSelectors.backButtonKey
        }
      >
        {t('routes.login.form.magicLinkEmail.return')}
      </Button>
    </div>
  )
})
