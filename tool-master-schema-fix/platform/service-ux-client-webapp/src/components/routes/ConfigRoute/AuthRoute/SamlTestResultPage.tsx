import { useEffect, useState } from 'react'
import { PopupWindow } from '@/service-design-system'
import { useTypedI18n } from '@/src/hooks/useTypedI18n'

/**
 * Page shown in the popup tab after a SAML connection test completes.
 */
export default function SamlTestResultPage() {
  const { t } = useTypedI18n()
  const [status, setStatus] = useState<'success' | 'error'>()
  const [errorCode, setErrorCode] = useState<string | null>(null)

  useEffect(() => {
    const params = new URLSearchParams(window.location.search)
    const statusParam = params.get('status')

    if (statusParam === 'success') {
      setStatus('success')
    } else {
      setStatus('error')
      setErrorCode(params.get('code') || 'invalid_response')
    }
  }, [])

  if (!status) return null

  return (
    <PopupWindow
      variant={status}
      title={
        status === 'success'
          ? t('routes.config.saml.testResult.successTitle')
          : t('routes.config.saml.testResult.errorTitle')
      }
      description={
        status === 'success'
          ? t('routes.config.saml.testResult.successDescription')
          : t('routes.config.saml.testResult.errorDescription')
      }
      errorCode={errorCode}
    />
  )
}
