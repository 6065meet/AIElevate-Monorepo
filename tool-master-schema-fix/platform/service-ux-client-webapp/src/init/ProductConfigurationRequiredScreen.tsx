import {
  AnimatedMorphingGradients,
  BasicFooter,
  Button,
  Dialog,
  Paragraph
} from '@/service-design-system'
import { useTypedI18n } from '@/src/hooks/useTypedI18n'
import LoginHeader from '@/src/theme/default/LoginHeader'
import ThemeHeadTemplate from '@/src/theme/default/ThemeHeadTemplate'

/**
 * Props for the product-configuration-required screen.
 */
interface ProductConfigurationRequiredScreenProps {
  onStartConfiguration: () => void
}

/**
 * Full-screen interstitial shown when the environment must complete onboarding
 * before the main application can be used.
 */
export function ProductConfigurationRequiredScreen(
  props: ProductConfigurationRequiredScreenProps
): React.ReactElement {
  const { t } = useTypedI18n()
  const documentTitle = t('document.title', {
    pageTitle: t('routes.productConfigurationRequired.title')
  })

  return (
    <div className="h-screen w-screen">
      <ThemeHeadTemplate documentTitle={documentTitle} />

      <AnimatedMorphingGradients applyTextStyles={false}>
        <Dialog
          className="w-[440px] text-sm p-10 border-none"
          isOpen
          isDismissable={false}
          closeButton={false}
          modal={false}
          aria-label={t('routes.productConfigurationRequired.title')}
        >
          <div className="flex flex-col gap-6">
            <LoginHeader />

            <div className="flex flex-col gap-4">
              <Paragraph variant="body">
                {t('routes.productConfigurationRequired.description')}
              </Paragraph>

              <Paragraph variant="body">
                {t('routes.productConfigurationRequired.instructions')}
              </Paragraph>
            </div>

            <Button className="w-full" onClick={props.onStartConfiguration}>
              {t('routes.productConfigurationRequired.button')}
            </Button>
          </div>
        </Dialog>

        <BasicFooter
          className="fixed bottom-0 left-0 right-0 dark"
          isBackgroundTransparent
          left={t('common.copyright', {
            year: new Date().getFullYear().toString()
          })}
        />
      </AnimatedMorphingGradients>
    </div>
  )
}
