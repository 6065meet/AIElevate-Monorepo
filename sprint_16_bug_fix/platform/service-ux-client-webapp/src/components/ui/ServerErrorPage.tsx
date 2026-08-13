import { LOTTIE_ASSETS } from '@/src/config/assets'
import { useTypedI18n } from '@/src/hooks/useTypedI18n'
import ErrorPageTemplate from './ErrorPageTemplate'

export interface IServerErrorPageProps {}

export default function ServerErrorPage(props: IServerErrorPageProps) {
  const { t } = useTypedI18n()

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
