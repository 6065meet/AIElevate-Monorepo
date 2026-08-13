import { useStores } from '@/src/hooks/useStores'
import { useTypedI18n } from '@/src/hooks/useTypedI18n'

const TRANS_BASE = 'routes.ehrConnection.noRows' as const
const TRANS_BASE_FILTERED = 'routes.ehrConnection.noRowsFiltered' as const

// Custom No Rows Overlay component
export const EhrConnectionNoRowsOverlay = () => {
  const { t } = useTypedI18n()
  const { ehrConnectionStore } = useStores()
  const isFiltered = ehrConnectionStore.hasActiveFilters
  const base = isFiltered ? TRANS_BASE_FILTERED : TRANS_BASE
  return (
    <div
      data-component-name="EhrConnectionNoRowsOverlay"
      data-file-path={ehrConnectionStore.ui.debugFilePath(import.meta.url)}
      className="h-full flex flex-col items-center justify-center"
    >
      <h2 className="text-2xl font-bold mb-4">{t(`${base}.title`)}</h2>
      <p className="text-center mb-8">{t(`${base}.description`)}</p>
    </div>
  )
}
