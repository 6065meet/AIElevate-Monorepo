import { useStores } from '@/src/hooks/useStores'
import { useTypedI18n } from '@/src/hooks/useTypedI18n'

// Custom No Rows Overlay component
export const EhrConnectionNoRowsOverlay = () => {
  const { t } = useTypedI18n()
  const { ehrConnectionStoreLegacy } = useStores()
  return (
    <div
      data-component-name="EhrConnectionNoRowsOverlayLegacy"
      data-file-path={ehrConnectionStoreLegacy.ui.debugFilePath(
        import.meta.url
      )}
      className="h-full flex flex-col items-center justify-center"
    >
      <h2 className="text-2xl font-bold mb-4">
        {t('routes.ehrConnection.noRows.title')}
      </h2>
      <p className="text-center mb-8">
        {t('routes.ehrConnection.noRows.description')}
      </p>
    </div>
  )
}
