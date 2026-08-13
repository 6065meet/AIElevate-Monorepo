import axios from 'axios'
import { LOTTIE_ASSETS } from '@/src/config/assets'
import { useTypedI18n } from '@/src/hooks/useTypedI18n'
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

  return (
    <ErrorPageTemplate
      title={t('routes.serverError.title')}
      subtitle={t('routes.serverError.subtitle')}
      buttonText={t('routes.serverError.goBack')}
      animationUrl={LOTTIE_ASSETS.SERVER_ERROR}
      documentTitle={t('document.title', {
        pageTitle: t('routes.serverError.documentTitle')
      })}
    />
  )
}
