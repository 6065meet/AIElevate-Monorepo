import { LoadingAnimation } from '@/service-design-system'
import { useTypedI18n } from '@/src/hooks/useTypedI18n'

/**
 * Default loading component used by Loader and QueryLoader
 * Displays a centered loading animation with internationalized text
 */
export function DefaultLoading() {
  const { t } = useTypedI18n()

  return (
    <div
      data-attr-name="DefaultLoading"
      className="flex items-center justify-center p-8 h-full"
    >
      <div className="flex flex-col items-center gap-3">
        <LoadingAnimation width="40px" />
        <div className="text-muted-foreground">{t('common.loading')}</div>
      </div>
    </div>
  )
}
