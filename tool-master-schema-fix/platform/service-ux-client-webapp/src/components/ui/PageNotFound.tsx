import { useRouterState } from '@tanstack/react-router'
import { observer } from 'mobx-react-lite'
import { useEffect, useState } from 'react'
import { ErrorPageTemplate } from '@/service-design-system'
import { LOTTIE_ASSETS } from '@/src/config/assets'
import { useDebugLog } from '@/src/hooks/useDebugLog'
import { useTypedI18n } from '@/src/hooks/useTypedI18n'
import ThemeHeadTemplate from '@/src/theme/default/ThemeHeadTemplate'
import ContactSupportLink from './ContactSupportLink'
import { ErrorPageAnimation } from './ErrorPageAnimation'

export interface PageNotFoundProps {
  title?: string
  subtitle?: string
  buttonText?: string
  buttonBehavior?: 'reload' | 'back' | (() => void)
  documentTitle?: string
  embedded?: boolean
  resetErrorBoundary?: () => void
}

export default observer(function PageNotFound({
  title,
  subtitle,
  buttonText,
  buttonBehavior,
  documentTitle,
  embedded = false,
  resetErrorBoundary
}: PageNotFoundProps) {
  const { t } = useTypedI18n()
  const debugLog = useDebugLog()
  const router = useRouterState()
  const [initialPathname] = useState(router.location.pathname)

  debugLog.warn('PAGE NOT FOUND')

  useEffect(() => {
    if (!resetErrorBoundary) return
    if (initialPathname === router.location.pathname) return

    debugLog.info('Resetting not-found error boundary due to route change')

    const timer = window.setTimeout(() => {
      resetErrorBoundary()
    }, 300)

    return () => window.clearTimeout(timer)
  }, [router.location.pathname, initialPathname])

  return (
    <ErrorPageTemplate
      title={title ?? t('routes.pageNotFound.title')}
      subtitle={subtitle ?? t('routes.pageNotFound.subtitle')}
      buttonText={buttonText ?? t('routes.pageNotFound.goBack')}
      buttonBehavior={buttonBehavior}
      embedded={embedded}
      animation={
        <ErrorPageAnimation animationUrl={LOTTIE_ASSETS.PAGE_NOT_FOUND} />
      }
      supportLink={<ContactSupportLink />}
      head={
        <ThemeHeadTemplate
          documentTitle={
            documentTitle ??
            t('document.title', {
              pageTitle: t('routes.pageNotFound.documentTitle')
            })
          }
        />
      }
    />
  )
})
