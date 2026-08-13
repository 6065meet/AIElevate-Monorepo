import axios from 'axios'
import { PackageCheck } from 'lucide-react'
import { LOTTIE_ASSETS } from '@/src/config/assets'
import { useTypedI18n } from '@/src/hooks/useTypedI18n'
import { isLazyRouteLoadError } from '@/src/libs/helpers/isLazyRouteLoadError'
import ConnectionLostError from './ConnectionLostError'
import { isConnectionLostError } from './ErrorPage'
import ErrorPageTemplate from './ErrorPageTemplate'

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
      axios.isAxiosError(error) ? error.response?.data : error
    )
    return <ConnectionLostError />
  }

  // Use specific messaging for lazy route load errors
  const isLazyError = isLazyRouteLoadError(error)

  return (
    <ErrorPageTemplate
      title={
        isLazyError
          ? t('routes.serverError.applicationUpdated.title')
          : t('routes.serverError.title')
      }
      subtitle={
        isLazyError
          ? t('routes.serverError.applicationUpdated.subtitle')
          : t('routes.serverError.subtitle')
      }
      buttonText={
        isLazyError
          ? t('common.labels.reloadPage')
          : t('routes.serverError.goBack')
      }
      buttonBehavior={isLazyError ? 'reload' : 'back'}
      animationUrl={isLazyError ? undefined : LOTTIE_ASSETS.SERVER_ERROR}
      customAnimation={
        isLazyError ? (
          <div className="flex items-center justify-center w-full h-64">
            <PackageCheck className="w-32 h-32" />
          </div>
        ) : undefined
      }
      documentTitle={t('document.title', {
        pageTitle: t('routes.serverError.documentTitle')
      })}
    />
  )
}
