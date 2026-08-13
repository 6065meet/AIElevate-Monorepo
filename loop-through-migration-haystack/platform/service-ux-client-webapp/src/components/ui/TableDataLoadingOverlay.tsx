import { LoadingAnimation } from '@/service-design-system'
import { useTypedI18n } from '@/src/hooks/useTypedI18n'

const TableDataLoadingOverlay = () => {
  const { t } = useTypedI18n()
  return (
    <div className="relative" role="alert" aria-label={t('common.loading')}>
      <LoadingAnimation block="parent" />
    </div>
  )
}
export default TableDataLoadingOverlay
