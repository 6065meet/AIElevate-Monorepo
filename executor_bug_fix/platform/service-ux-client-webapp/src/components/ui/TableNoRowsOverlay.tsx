import { useTypedI18n } from '@/src/hooks/useTypedI18n'

const TableNoRowsOverlay = () => {
  const { t } = useTypedI18n()
  return (
    <output
      className="flex items-center justify-center h-full text-neutral-500 dark:text-neutral-400"
      aria-label={t('common.noData')}
    >
      <div className="text-center">
        <p className="text-base font-medium font-2xl text-center">
          {t('common.noData')}
        </p>
      </div>
    </output>
  )
}

export default TableNoRowsOverlay
