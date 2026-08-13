import { observer } from 'mobx-react-lite'
import { LOTTIE_ASSETS } from '@/src/config/assets'
import { useDebugLog } from '@/src/hooks/useDebugLog'
import { useTypedI18n } from '@/src/hooks/useTypedI18n'
import ErrorPageTemplate from './ErrorPageTemplate'

export default observer(() => {
  const { t } = useTypedI18n()
  const { warn } = useDebugLog()
  warn('PAGE NOT FOUND')
  return (
    <ErrorPageTemplate
      title={t('routes.pageNotFound.title')}
      subtitle={t('routes.pageNotFound.subtitle')}
      buttonText={t('routes.pageNotFound.goBack')}
      animationUrl={LOTTIE_ASSETS.PAGE_NOT_FOUND}
      fallbackAnimationText="404"
      documentTitle={t('document.title', {
        pageTitle: t('routes.pageNotFound.documentTitle')
      })}
    />
  )
})
