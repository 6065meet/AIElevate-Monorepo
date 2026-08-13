import { useStores } from '@/src/hooks/useStores'
import { useTypedI18n } from '@/src/hooks/useTypedI18n'

const TRANS_BASE = 'routes.ehrConnection.noRows' as const

// Custom No Rows Overlay component
export const EhrConnectionNoRowsOverlay = () => {
  const { t } = useTypedI18n()
  const { ehrConnectionStore } = useStores()
  return (
    <div
      data-component-name="EhrConnectionNoRowsOverlay"
      data-file-path={ehrConnectionStore.ui.debugFilePath(import.meta.url)}
      className="h-full flex flex-col items-center justify-center"
    >
      <h2 className="text-2xl font-bold mb-4">{t(`${TRANS_BASE}.title`)}</h2>
      <p className="text-center mb-8">{t(`${TRANS_BASE}.description`)}</p>
    </div>
  )
}
