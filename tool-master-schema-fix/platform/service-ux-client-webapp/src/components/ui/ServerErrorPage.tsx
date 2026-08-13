import { PackageCheck } from 'lucide-react'
import { isFetchClientError } from '@/library-common-resources/http'
import { ErrorPageTemplate } from '@/service-design-system'
import { LOTTIE_ASSETS } from '@/src/config/assets'
import { OrganizationsLoadFailedError } from '@/src/errors/OrganizationsLoadFailedError'
import { useTypedI18n } from '@/src/hooks/useTypedI18n'
import { isLazyRouteLoadError } from '@/src/libs/helpers/isLazyRouteLoadError'
import ThemeHeadTemplate from '@/src/theme/default/ThemeHeadTemplate'
import ConnectionLostError from './ConnectionLostError'
import ContactSupportLink from './ContactSupportLink'
import { isConnectionLostError } from './ErrorPage'
import { ErrorPageAnimation } from './ErrorPageAnimation'

export interface IServerErrorPageProps {
  error?: Error
  resetErrorBoundary?: () => void
}

export default function ServerErrorPage({
  error,
  resetErrorBoundary
}: IServerErrorPageProps) {
  const { t } = useTypedI18n()

  // Handle 503 Service Unavailable errors
  if (isConnectionLostError(error)) {
    console.error(
      'Service unavailable - connection lost',
      isFetchClientError(error) ? error.response?.data : error
    )
    return <ConnectionLostError />
  }

  // Use specific messaging for lazy route load errors
  const isLazyError = isLazyRouteLoadError(error)
  const isOrganizationsLoadFailedError =
    error instanceof OrganizationsLoadFailedError

  const title = isLazyError
    ? t('routes.serverError.applicationUpdated.title')
    : isOrganizationsLoadFailedError
      ? t('routes.serverError.organizationsLoadFailed.title')
      : t('routes.serverError.title')

  const subtitle = isLazyError
    ? t('routes.serverError.applicationUpdated.subtitle')
    : isOrganizationsLoadFailedError
      ? t('routes.serverError.organizationsLoadFailed.subtitle')
      : t('routes.serverError.subtitle')

  const buttonText =
    isLazyError || isOrganizationsLoadFailedError
      ? t('common.labels.reloadPage')
      : t('routes.serverError.goBack')

  const buttonBehavior =
    isLazyError || isOrganizationsLoadFailedError ? 'reload' : 'back'

  return (
    <ErrorPageTemplate
      title={title}
      subtitle={subtitle}
      buttonText={buttonText}
      buttonBehavior={buttonBehavior}
      animation={
        <ErrorPageAnimation
          animationUrl={isLazyError ? undefined : LOTTIE_ASSETS.SERVER_ERROR}
          customAnimation={
            isLazyError ? (
              <div className="flex items-center justify-center w-full h-64">
                <PackageCheck className="w-32 h-32" />
              </div>
            ) : undefined
          }
        />
      }
      supportLink={<ContactSupportLink />}
      head={
        <ThemeHeadTemplate
          documentTitle={t('document.title', {
            pageTitle: t('routes.serverError.documentTitle')
          })}
        />
      }
    />
  )
}
