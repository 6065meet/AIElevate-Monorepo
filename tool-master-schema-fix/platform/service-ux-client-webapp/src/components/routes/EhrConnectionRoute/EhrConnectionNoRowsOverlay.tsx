import { GridEmptyState } from '@/service-design-system'
import { useStores } from '@/src/hooks/useStores'
import { useTypedI18n } from '@/src/hooks/useTypedI18n'

export const EhrConnectionNoRowsOverlay = () => {
  const { t } = useTypedI18n()
  const { ehrConnectionStore } = useStores()
  const isFiltered =
    ehrConnectionStore.hasActiveFilters || ehrConnectionStore.hasActiveSearch
  return (
    <GridEmptyState
      message={t('routes.ehrConnection.2.noRows.title')}
      subtitle={
        isFiltered
          ? t('components.dataGrid.noResults.tryRemovingFilters')
          : undefined
      }
      data-component-name="EhrConnectionNoRowsOverlay"
      data-file-path={ehrConnectionStore.ui.debugFilePath(import.meta.url)}
    />
  )
}
